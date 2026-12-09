import { SuspensionSystem } from './SuspensionSystem.js';
import { TireModel } from './TireModel.js';
import { VehicleCollision } from './VehicleCollision.js';
import { getVehicleDriveMode } from '../vehicles/land-cruiser-200/VehicleModes.js';
import { gameEventBus } from '../../core/EventBus.js';

/**
 * 60Hz Newtonian Rigid-Body + 4-Wheel Dynamics Simulation for Land Cruiser 200.
 * Registered into LC ENGINE's PhysicsWorld as a controller.
 */
export class VehiclePhysics {
  constructor(vehicle, options = {}) {
    this.vehicle = vehicle;
    this.spec = vehicle.spec;

    const massSpec = this.spec.massAndInertia;
    this.mass = massSpec.curbMassKg + (options.hasDriver ? massSpec.driverMassKg : 0);
    this.inertiaY = massSpec.inertiaDiagonal[1]; // 5650 kg*m^2
    this.inertiaPitch = massSpec.inertiaDiagonal[0];
    this.inertiaRoll = massSpec.inertiaDiagonal[2];
    this._baseAeroAreaCd = massSpec.dragCoefficient * massSpec.frontalArea * 0.5 * 1.225;
    const aeroScale = this.spec.performanceProfile?.aeroDragScale ?? 1.0;
    this.dragCoeff = this._baseAeroAreaCd * aeroScale;
    this.locked = Boolean(options.locked ?? false);
    this.authorized = options.authorized !== undefined ? Boolean(options.authorized) : true;
    this.drivingMode = options.drivingMode ?? 'Comfort';

    this.suspension = new SuspensionSystem(this.spec);
    this.tireModel = new TireModel(this.spec);

    const spawnPos = options.spawnPosition ?? [-287.2, 0.0, -205.0];
    const spawnYaw = options.spawnYaw ?? Math.PI;

    this.state = {
      position: new Float32Array([spawnPos[0], spawnPos[1], spawnPos[2]]),
      prevPosition: new Float32Array([spawnPos[0], spawnPos[1], spawnPos[2]]),
      velocity: new Float32Array([0, 0, 0]),
      yaw: spawnYaw,
      prevYaw: spawnYaw,
      yawRate: 0,
      pitch: 0,
      pitchRate: 0,
      roll: 0,
      rollRate: 0,
      chassisHeave: 0,
      heaveVel: 0,
      speedMps: 0,
      forwardSpeedMps: 0,
      lateralSpeedMps: 0,
      wheelAngularVel: { FL: 0, FR: 0, RL: 0, RR: 0 },
      wheelAngles: { FL: 0, FR: 0, RL: 0, RR: 0 },
      wheelSlips: { FL: 0, FR: 0, RL: 0, RR: 0 },
      wheelLongSlips: { FL: 0, FR: 0, RL: 0, RR: 0 },
      wheelTravels: this.suspension.wheelTravels,
      collisionHits: 0
    };

    this.controls = {
      throttle: 0,
      brake: 0,
      clutch: 0,
      steer: 0,
      handbrake: false,
      active: false // true when player seated & driving
    };

    this._tireOut = { forceLong: 0, forceLat: 0, angularVel: 0, slipRatio: 0, slipAngle: 0, totalSlip: 0 };
    this._playerController = null;
    this._playerExclusionChecker = null;
    this._stepDt = 1 / 60;
    this._lastAccelBody = { ax: 0, az: 0 };
    this._terrainPitch = 0;
    this._terrainRoll = 0;
    this._impactCooldown = 0;
    this._trcFactors = { FL: 1, FR: 1, RL: 1, RR: 1 };
    const bodyDim = this.spec.visualDimensions ?? this.spec.dimensions;
    this._bodyHalfExtents = [
      bodyDim.width * 0.49,
      bodyDim.height * 0.48,
      bodyDim.length * 0.49
    ];

    if (options.drivingMode) {
      this.setDrivingMode(options.drivingMode);
    }
  }

  setDrivingMode(modeId) {
    const profile = getVehicleDriveMode(modeId);
    this.drivingMode = profile.id;
    const pt = this.vehicle?.powertrain;
    if (pt?.engine?.setPerformanceProfile) {
      pt.engine.setPerformanceProfile({
        powerMultiplier: profile.powerMultiplier,
        accelMultiplier: profile.accelMultiplier,
        topSpeedTargetKmh: profile.topSpeedCapKmh,
        fuelBurnScale: profile.fuelBurnScale
      });
    }
    pt?.transmission?.setShiftBiasRpm?.(profile.shiftBiasRpm);
    pt?.brakes?.setBrakeForceScale?.(profile.brakeForceScale);
    pt?.steering?.setModeSensitivityScale?.(profile.steeringSensitivityScale);
    this.suspension.setModeTuning({
      stiffnessScale: profile.suspensionStiffnessScale,
      rideHeightOffset: profile.rideHeightOffsetM
    });
    this.dragCoeff = this._baseAeroAreaCd * (profile.aeroDragScale ?? 0.36);
    return profile;
  }

  setTopSpeedKmh(kmh) {
    this.vehicle?.powertrain?.engine?.setPerformanceProfile?.({ topSpeedTargetKmh: kmh });
  }

  setPlayerExclusion(playerController, isExcludedFn) {
    this._playerController = playerController;
    this._playerExclusionChecker = isExcludedFn;
  }

  setDriverOccupied(occupied) {
    this.mass = this.spec.massAndInertia.curbMassKg + (occupied ? this.spec.massAndInertia.driverMassKg : 0);
  }

  setSecurityState({ locked, authorized } = {}) {
    if (typeof locked === 'boolean') this.locked = locked;
    if (typeof authorized === 'boolean') this.authorized = authorized;
    if (!this.authorized || this.locked) {
      if (this.vehicle?.powertrain?.engine?.state !== 'off' && !this.controls.active) {
        this.vehicle.powertrain.engine.stopIgnition();
      }
    }
  }

  setControls(controls) {
    this.controls.throttle = controls.throttle ?? 0;
    this.controls.brake = controls.brake ?? 0;
    this.controls.clutch = controls.clutch ?? 0;
    this.controls.steer = controls.steer ?? 0;
    this.controls.handbrake = Boolean(controls.handbrake);
    this.controls.active = Boolean(controls.active);
  }

  teleport(pos, yaw) {
    this.state.position.set(pos);
    this.state.prevPosition.set(pos);
    this.state.velocity.fill(0);
    this.state.yaw = yaw;
    this.state.prevYaw = yaw;
    this.state.yawRate = 0;
    this.state.pitch = 0;
    this.state.pitchRate = 0;
    this.state.roll = 0;
    this.state.rollRate = 0;
    this.state.chassisHeave = 0;
    this.state.heaveVel = 0;
    this.state.speedMps = 0;
    this.state.forwardSpeedMps = 0;
    this.state.lateralSpeedMps = 0;
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      this.state.wheelAngularVel[id] = 0;
      this.state.wheelSlips[id] = 0;
      this.state.wheelLongSlips[id] = 0;
    }
    this._lastAccelBody.ax = 0;
    this._lastAccelBody.az = 0;
    const steering = this.vehicle?.powertrain?.steering;
    if (steering) {
      steering.steerInput = 0;
      steering.currentSteerRad = 0;
      steering.leftWheelAngle = 0;
      steering.rightWheelAngle = 0;
      steering.steeringWheelAngle = 0;
    }
    if (this.vehicle?.root) {
      this.vehicle.root.setPosition(pos[0], pos[1], pos[2]);
      this.vehicle.root.setRotation(0, yaw, 0);
      this.vehicle.syncWorldTransforms?.();
    }
  }

  fixedPreStep(dt, gravity) {
    this._stepDt = dt;
    if (this._impactCooldown > 0) this._impactCooldown = Math.max(0, this._impactCooldown - dt);

    const s = this.state;
    s.prevPosition.set(s.position);
    s.prevYaw = s.yaw;

    const pt = this.vehicle.powertrain;
    const r = this.spec.wheels.visualOuterRadius ?? this.spec.wheels.outerRadius;
    const gMag = Math.abs(gravity?.[1] ?? 9.81);

    // Transform horizontal velocity into vehicle-local coordinates (+Z forward, +X left)
    const cy = Math.cos(s.yaw);
    const sy = Math.sin(s.yaw);
    const vxW = s.velocity[0];
    const vzW = s.velocity[2];
    const fwdV = vxW * sy + vzW * cy;
    const latV = vxW * cy - vzW * sy;
    s.forwardSpeedMps = fwdV;
    s.lateralSpeedMps = latV;
    s.speedMps = Math.hypot(vxW, vzW);

    // Steering Ackermann calculation
    const steerOut = pt.steering.step(dt, this.controls.active ? this.controls.steer : 0, fwdV);

    // Transmission & V8 engine RPM / torque calculation (RWD driven rear axle)
    const rearWheelAvgW = (s.wheelAngularVel.RL + s.wheelAngularVel.RR) * 0.5;
    const canOperate = this.controls.active && this.authorized && !this.locked;
    const throttleIn = canOperate ? this.controls.throttle : 0;
    const brakeIn = this.controls.active ? this.controls.brake : 0;
    const clutchIn = canOperate ? (this.controls.clutch ?? 0) : 0;

    // Pure manual pedal mapping: Throttle = gas pedal (drives engaged gear, incl. R), Brake = service brakes
    const driveThrottle = throttleIn;
    const serviceBrake = brakeIn;

    const totalRatio = pt.transmission.getTotalRatio();
    const clutchEngagement = Math.max(0, Math.min(1, 1 - clutchIn * 1.35));
    const rearWheelRpm = (rearWheelAvgW * 60) / (Math.PI * 2);
    const coupledEngineRpm = pt.transmission.slot === 'N' ? 0 : Math.abs(rearWheelRpm * totalRatio) * clutchEngagement;

    const engineTorque = pt.engine.step(dt, driveThrottle, coupledEngineRpm, pt.transmission.lockupRatio ?? 0, fwdV, {
      clutchInput: clutchIn,
      freeRev: clutchIn > 0.60 || pt.transmission.slot === 'N' || pt.transmission.mode === 'N' || pt.transmission.mode === 'P'
    });

    const txOut = pt.transmission.step(dt, {
      engineRpm: pt.engine.rpm,
      engineTorqueNm: engineTorque,
      throttle: driveThrottle,
      wheelAvgAngularVel: rearWheelAvgW,
      vehicleSpeedMps: Math.abs(fwdV),
      clutchInput: clutchIn
    });

    // Distribute RWD torque (rear axle only) & compute brake torques across 4 wheels
    const driveTorques = pt.drivetrain.distributeTorque(txOut.outputTorqueNm, s.wheelAngularVel);
    if (this.controls.handbrake && this.controls.active) {
      pt.brakes.setParkingBrake(true);
    } else if (this.controls.active && driveThrottle > 0.08 && pt.transmission.slot !== 'N') {
      pt.brakes.setParkingBrake(false);
    }
    const brakeTorques = pt.brakes.computeBrakeTorques(dt, serviceBrake, s.wheelSlips, r);

    // Strict rest equilibrium: stationary wheels MUST remain at 0 angular velocity
    const isNeutralOrClutchOpen = pt.transmission.slot === 'N' || clutchIn >= 0.65 || pt.engine.state !== 'running';
    const noActiveDrive = isNeutralOrClutchOpen || driveThrottle < 0.02;
    const holdingStill =
      s.speedMps < 0.25 &&
      Math.abs(s.yawRate) < 0.08 &&
      (
        pt.brakes.parkingBrake ||
        serviceBrake > 0.22 ||
        (noActiveDrive && s.speedMps < 0.14)
      ) &&
      driveThrottle < 0.02;

    if (holdingStill) {
      s.velocity[0] = 0;
      s.velocity[2] = 0;
      s.speedMps = 0;
      s.forwardSpeedMps = 0;
      s.lateralSpeedMps = 0;
      s.yawRate = 0;
      for (const id of ['FL', 'FR', 'RL', 'RR']) {
        s.wheelAngularVel[id] = 0;
        s.wheelSlips[id] = 0;
        s.wheelLongSlips[id] = 0;
      }
      this._pendingForceFwd = 0;
      this._pendingForceLat = 0;
      this._pendingYawTorque = 0;
      this._gravityMag = gMag;
      return;
    }

    // Solve 4-wheel combined-slip tire forces with 4WD Electronic Traction Control (TRC)
    let totalForceFwd = 0;
    let totalForceLat = 0;
    let totalYawTorque = 0;

    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      const m = this.suspension.mountPoints[id];
      const wAngle = id === 'FL' ? steerOut.leftWheelAngle : id === 'FR' ? steerOut.rightWheelAngle : 0;
      const cw = Math.cos(wAngle);
      const sw = Math.sin(wAngle);

      const hubLat = latV + s.yawRate * m.z;
      const hubFwd = fwdV - s.yawRate * m.x;

      const vxWheel = hubLat * cw - hubFwd * sw;
      const vzWheel = hubLat * sw + hubFwd * cw;

      let effDriveTorque = driveTorques[id];
      const prevLongSlip = Math.abs(s.wheelLongSlips[id] ?? 0);
      if (driveThrottle > 0.02 && !this.controls.handbrake) {
        if (prevLongSlip > 0.11) {
          this._trcFactors[id] = Math.max(0.32, this._trcFactors[id] - (prevLongSlip - 0.11) * 12 * dt);
        } else {
          this._trcFactors[id] = Math.min(1.0, this._trcFactors[id] + 3.5 * dt);
        }
        effDriveTorque *= this._trcFactors[id];
      } else {
        this._trcFactors[id] = 1.0;
      }

      const t = this.tireModel.solveWheel(dt, {
        loadN: this.suspension.loadsN[id],
        surfaceProfile: this.suspension.surfaceProfiles[id],
        driveTorqueNm: effDriveTorque,
        brakeTorqueNm: brakeTorques[id],
        vxWheel,
        vzWheel,
        angularVel: s.wheelAngularVel[id]
      }, this._tireOut);

      s.wheelAngularVel[id] = t.angularVel;
      s.wheelAngles[id] = (s.wheelAngles[id] + t.angularVel * dt) % (Math.PI * 200);
      s.wheelSlips[id] = t.totalSlip;
      s.wheelLongSlips[id] = t.slipRatio;

      const fxBody = t.forceLat * cw + t.forceLong * sw;
      const fzBody = -t.forceLat * sw + t.forceLong * cw;

      totalForceLat += fxBody;
      totalForceFwd += fzBody;
      totalYawTorque += fxBody * m.z - fzBody * m.x;
    }

    // Aerodynamic drag
    const aeroDrag = -this.dragCoeff * fwdV * Math.abs(fwdV);
    totalForceFwd += aeroDrag;

    this._pendingForceFwd = totalForceFwd;
    this._pendingForceLat = totalForceLat;
    this._pendingYawTorque = totalYawTorque;
    this._gravityMag = gMag;
  }

  fixedMoveAndCollide(dt, collisionSystem) {
    const s = this.state;
    const gMag = this._gravityMag ?? 9.81;

    // 1. Suspension & Vertical Sprung Body Integration (with dynamic longitudinal + lateral weight transfer)
    const suspOut = this.suspension.step(dt, s, collisionSystem, this._lastAccelBody);

    // Apply longitudinal & lateral tire forces to rigid-body world velocity
    const sy = Math.sin(s.yaw);
    const cy = Math.cos(s.yaw);
    const axBody = (this._pendingForceLat ?? 0) / this.mass;
    const azBody = (this._pendingForceFwd ?? 0) / this.mass;
    this._lastAccelBody.ax = axBody;
    this._lastAccelBody.az = azBody;

    const axWorld = axBody * cy + azBody * sy;
    const azWorld = -axBody * sy + azBody * cy;

    s.velocity[0] += axWorld * dt;
    s.velocity[2] += azWorld * dt;

    // Integrate vertical heave towards resting ride height on current ground average
    const groundTargetY = suspOut.avgGroundY;
    const netVertAcc = (suspOut.netVertForce - this.mass * gMag) / this.mass;
    s.heaveVel += netVertAcc * dt;
    s.heaveVel *= Math.max(0, 1 - 8.5 * dt);
    s.chassisHeave = Math.max(-0.14, Math.min(0.18, s.chassisHeave + s.heaveVel * dt));

    // Pure tire-torque yaw integration (no artificial yaw damping fighting high-speed/Sport+ turns)
    const yawAcc = (this._pendingYawTorque ?? 0) / this.inertiaY;
    s.yawRate += yawAcc * dt;
    s.yawRate *= Math.max(0, 1 - 0.14 * dt);
    s.yawRate = Math.max(-2.6, Math.min(2.6, s.yawRate));
    s.yaw += s.yawRate * dt;

    // Terrain-coupled + Weight-Transfer Pitch & Roll dynamics
    this._terrainPitch += ((suspOut.terrainPitchRad ?? 0) - this._terrainPitch) * Math.min(1, 14 * dt);
    this._terrainRoll += ((suspOut.terrainRollRad ?? 0) - this._terrainRoll) * Math.min(1, 14 * dt);
    const accelPitch = Math.max(-0.075, Math.min(0.075, -azBody * 0.0085));
    const cornerRoll = Math.max(-0.085, Math.min(0.085, -axBody * 0.011));
    const targetPitch = this._terrainPitch + accelPitch;
    const targetRoll = this._terrainRoll + cornerRoll;
    s.pitchRate += ((targetPitch - s.pitch) * 32 - s.pitchRate * 7.2) * dt;
    s.rollRate += ((targetRoll - s.roll) * 28 - s.rollRate * 6.8) * dt;
    s.pitch += s.pitchRate * dt;
    s.roll += s.rollRate * dt;

    // Advance XZ position & smoothly follow road surface Y (with lifted mode offset handled in suspension)
    s.position[0] += s.velocity[0] * dt;
    s.position[2] += s.velocity[2] * dt;
    s.position[1] += (groundTargetY - s.position[1]) * Math.min(1, 20 * dt);

    // 2. Vehicle OBB vs Static World Colliders (buildings, bollards, trees, world boundaries)
    if (collisionSystem) {
      const preSpeed = Math.hypot(s.velocity[0], s.velocity[2]);
      s.collisionHits = VehicleCollision.resolveStaticWorld(s, this._bodyHalfExtents, collisionSystem);
      if (s.collisionHits > 0 && preSpeed > 6.5 && this._impactCooldown <= 0) {
        this._impactCooldown = 0.75;
        const dmg = Math.min(18, Math.max(1.5, (preSpeed - 6.0) * 0.75));
        const remainingHealth = this.vehicle?.powertrain?.engine?.applyDamage?.(dmg) ?? 100;
        gameEventBus.emit('vehicle:damaged', {
          vehicleId: this.vehicle?.id ?? 'lc200_vxr_01',
          damagePct: dmg,
          mechanicalHealthPct: remainingHealth,
          impactSpeedMps: preSpeed
        });
      }

      // 3. Solid exterior collision vs Walking Player Capsule (disabled during entry/seated/exit)
      if (this._playerController && (!this._playerExclusionChecker || !this._playerExclusionChecker())) {
        VehicleCollision.resolvePlayerOutsideOBB(this._playerController.body, s, this._bodyHalfExtents);
      }
    }
  }

  fixedPostStep() {}

  updateVisualInterpolation() {}
}
