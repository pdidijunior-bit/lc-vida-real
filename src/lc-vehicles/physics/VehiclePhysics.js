import { SuspensionSystem } from './SuspensionSystem.js';
import { TireModel } from './TireModel.js';
import { VehicleCollision } from './VehicleCollision.js';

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
    const aeroScale = this.spec.performanceProfile?.aeroDragScale ?? 1.0;
    this.dragCoeff = massSpec.dragCoefficient * massSpec.frontalArea * 0.5 * 1.225 * aeroScale;
    this.locked = Boolean(options.locked ?? false);
    this.authorized = options.authorized !== undefined ? Boolean(options.authorized) : true;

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
      wheelTravels: this.suspension.wheelTravels,
      collisionHits: 0
    };

    this.controls = {
      throttle: 0,
      brake: 0,
      steer: 0,
      handbrake: false,
      active: false // true when player seated & driving
    };

    this._tireOut = { forceLong: 0, forceLat: 0, angularVel: 0, slipRatio: 0, slipAngle: 0, totalSlip: 0 };
    this._playerController = null;
    this._playerExclusionChecker = null;
    this._stepDt = 1 / 60;
    this._brakingFromForward = false;
    this._brakingFromReverse = false;
    this._bodyHalfExtents = [
      this.spec.dimensions.width * 0.49,
      this.spec.dimensions.height * 0.48,
      this.spec.dimensions.length * 0.49
    ];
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
    }
  }

  fixedPreStep(dt, gravity) {
    this._stepDt = dt;
    const s = this.state;
    s.prevPosition.set(s.position);
    s.prevYaw = s.yaw;

    const pt = this.vehicle.powertrain;
    const r = this.spec.wheels.outerRadius;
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

    // Transmission automatic gear shift & engine RPM / torque calculation
    const wheelAvgW = (s.wheelAngularVel.FL + s.wheelAngularVel.FR + s.wheelAngularVel.RL + s.wheelAngularVel.RR) * 0.25;
    const canOperate = this.controls.active && this.authorized && !this.locked;
    const throttleIn = canOperate ? this.controls.throttle : 0;
    const brakeIn = this.controls.active ? this.controls.brake : 0;

    // Auto-select D or R cleanly without accidentally jumping into reverse while braking to a stop
    if (canOperate) {
      if (brakeIn < 0.05) this._brakingFromForward = false;
      if (throttleIn < 0.05) this._brakingFromReverse = false;

      if (throttleIn > 0.05) {
        if (pt.transmission.mode === 'R' && fwdV < -0.6) {
          this._brakingFromReverse = true;
        }
        if (fwdV >= -0.45 && !this._brakingFromReverse && (pt.transmission.mode === 'P' || pt.transmission.mode === 'R')) {
          pt.transmission.setMode('D');
          pt.brakes.setParkingBrake(false);
        }
      } else if (brakeIn > 0.05) {
        if (pt.transmission.mode === 'D' && fwdV > 0.6) {
          this._brakingFromForward = true;
        }
        if (fwdV <= 0.45 && !this._brakingFromForward && (pt.transmission.mode === 'D' || pt.transmission.mode === 'P')) {
          pt.transmission.setMode('R');
          pt.brakes.setParkingBrake(false);
        }
      }
      if ((throttleIn > 0.05 || brakeIn > 0.05) && pt.engine.state === 'off') {
        pt.engine.startIgnition();
      }
    }

    let driveThrottle = throttleIn;
    let serviceBrake = brakeIn;
    if (pt.transmission.mode === 'R') {
      if (brakeIn > 0.05 && fwdV <= 0.8) {
        driveThrottle = brakeIn;
        serviceBrake = throttleIn;
      } else if (throttleIn > 0.05 && fwdV < -0.5) {
        driveThrottle = 0;
        serviceBrake = throttleIn;
      }
    } else if ((pt.transmission.mode === 'D' || pt.transmission.mode === 'S') && brakeIn > 0.05 && fwdV > 0.3) {
      driveThrottle = 0;
      serviceBrake = brakeIn;
    }

    const txStep = pt.transmission.step(dt, {
      engineRpm: pt.engine.rpm,
      engineTorqueNm: pt.engine.currentTorqueNm,
      throttle: driveThrottle,
      wheelAvgAngularVel: wheelAvgW,
      vehicleSpeedMps: Math.abs(fwdV)
    });

    const engineTorque = pt.engine.step(dt, driveThrottle, txStep.coupledEngineRpm, txStep.lockupRatio, fwdV);
    const txOut = pt.transmission.step(dt, {
      engineRpm: pt.engine.rpm,
      engineTorqueNm: engineTorque,
      throttle: driveThrottle,
      wheelAvgAngularVel: wheelAvgW,
      vehicleSpeedMps: Math.abs(fwdV)
    });

    // Distribute 4WD torque & brakes across the 4 wheels
    const driveTorques = pt.drivetrain.distributeTorque(txOut.outputTorqueNm, s.wheelAngularVel);
    if (this.controls.handbrake && this.controls.active) {
      pt.brakes.setParkingBrake(true);
    } else if (this.controls.active && driveThrottle > 0.08 && pt.transmission.mode !== 'P') {
      pt.brakes.setParkingBrake(false);
    }
    const brakeTorques = pt.brakes.computeBrakeTorques(dt, serviceBrake, s.wheelSlips, r);

    // Park / hold stability: if parked or held still with brake & negligible speed, lock cleanly to zero creep
    const holdingStill =
      (pt.transmission.mode === 'P' || pt.brakes.parkingBrake || serviceBrake > 0.4) &&
      driveThrottle < 0.02 &&
      s.speedMps < 0.35;

    if (holdingStill) {
      s.velocity[0] *= Math.max(0, 1 - 24 * dt);
      s.velocity[2] *= Math.max(0, 1 - 24 * dt);
      s.yawRate *= Math.max(0, 1 - 20 * dt);
      for (const id of ['FL', 'FR', 'RL', 'RR']) {
        s.wheelAngularVel[id] *= Math.max(0, 1 - 24 * dt);
        s.wheelSlips[id] = 0;
      }
      this._pendingForceFwd = 0;
      this._pendingForceLat = 0;
      this._pendingYawTorque = 0;
      this._gravityMag = gMag;
      return;
    }

    // Solve 4-wheel combined-slip tire forces
    let totalForceFwd = 0;
    let totalForceLat = 0;
    let totalYawTorque = 0;

    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      const m = this.suspension.mountPoints[id];
      const wAngle = id === 'FL' ? steerOut.leftWheelAngle : id === 'FR' ? steerOut.rightWheelAngle : 0;
      const cw = Math.cos(wAngle);
      const sw = Math.sin(wAngle);

      // Velocity of wheel mount in body frame (+Z forward, +X left)
      // Since yaw rotates +Z toward +X: v_hub = [latV + yawRate * z, fwdV - yawRate * x]
      const hubLat = latV + s.yawRate * m.z;
      const hubFwd = fwdV - s.yawRate * m.x;

      // Rotate hub velocity into steered wheel frame (rotated by wAngle around +Y from +Z toward +X)
      const vxWheel = hubLat * cw - hubFwd * sw;
      const vzWheel = hubLat * sw + hubFwd * cw;

      const t = this.tireModel.solveWheel(dt, {
        loadN: this.suspension.loadsN[id],
        surfaceProfile: this.suspension.surfaceProfiles[id],
        driveTorqueNm: driveTorques[id],
        brakeTorqueNm: brakeTorques[id],
        vxWheel,
        vzWheel,
        angularVel: s.wheelAngularVel[id]
      }, this._tireOut);

      s.wheelAngularVel[id] = t.angularVel;
      s.wheelAngles[id] = (s.wheelAngles[id] + t.angularVel * dt) % (Math.PI * 200);
      s.wheelSlips[id] = t.totalSlip;

      // Transform tire force back to chassis frame
      const fxBody = t.forceLat * cw + t.forceLong * sw;
      const fzBody = -t.forceLat * sw + t.forceLong * cw;

      totalForceLat += fxBody;
      totalForceFwd += fzBody;
      // Positive fxBody (+X left) at positive z (+Z front) produces positive yaw torque (+Y turning left)!
      // Positive fzBody (+Z fwd) at positive x (+X left) pushes right (-yaw) -> negative yaw torque!
      totalYawTorque += fxBody * m.z - fzBody * m.x;
    }

    // Aerodynamic drag & mild rolling drag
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

    // 1. Suspension & Vertical Sprung Body Integration
    const suspOut = this.suspension.step(dt, s, collisionSystem);

    // Apply longitudinal & lateral tire forces to rigid-body world velocity
    const sy = Math.sin(s.yaw);
    const cy = Math.cos(s.yaw);
    const axBody = (this._pendingForceLat ?? 0) / this.mass;
    const azBody = (this._pendingForceFwd ?? 0) / this.mass;

    const axWorld = axBody * cy + azBody * sy;
    const azWorld = -axBody * sy + azBody * cy;

    s.velocity[0] += axWorld * dt;
    s.velocity[2] += azWorld * dt;

    // Integrate vertical heave towards resting ride height on current ground average
    const groundTargetY = suspOut.avgGroundY;
    const netVertAcc = (suspOut.netVertForce - this.mass * gMag) / this.mass;
    s.heaveVel += netVertAcc * dt;
    s.heaveVel *= Math.max(0, 1 - 8.5 * dt);
    s.chassisHeave = Math.max(-0.14, Math.min(0.16, s.chassisHeave + s.heaveVel * dt));

    // Yaw rate integration with high-speed stability damping
    const yawAcc = (this._pendingYawTorque ?? 0) / this.inertiaY;
    s.yawRate += yawAcc * dt;
    s.yawRate *= Math.max(0, 1 - (1.8 + s.speedMps * 0.08) * dt);
    s.yaw += s.yawRate * dt;

    // Sprung Weight-Transfer Pitch & Roll dynamics (acceleration squats rear, braking dives nose, cornering rolls)
    const targetPitch = Math.max(-0.075, Math.min(0.075, -azBody * 0.0085));
    const targetRoll = Math.max(-0.085, Math.min(0.085, -axBody * 0.011));
    s.pitchRate += ((targetPitch - s.pitch) * 32 - s.pitchRate * 7.2) * dt;
    s.rollRate += ((targetRoll - s.roll) * 28 - s.rollRate * 6.8) * dt;
    s.pitch += s.pitchRate * dt;
    s.roll += s.rollRate * dt;

    // Advance XZ position & smoothly follow road surface Y
    s.position[0] += s.velocity[0] * dt;
    s.position[2] += s.velocity[2] * dt;
    s.position[1] += (groundTargetY - s.position[1]) * Math.min(1, 18 * dt);

    // 2. Vehicle OBB vs Static World Colliders (buildings, bollards, trees, world boundaries)
    if (collisionSystem) {
      s.collisionHits = VehicleCollision.resolveStaticWorld(s, this._bodyHalfExtents, collisionSystem);

      // 3. Solid exterior collision vs Walking Player Capsule (disabled during entry/seated/exit)
      if (this._playerController && (!this._playerExclusionChecker || !this._playerExclusionChecker())) {
        VehicleCollision.resolvePlayerOutsideOBB(this._playerController.body, s, this._bodyHalfExtents);
      }
    }
  }

  fixedPostStep() {}

  updateVisualInterpolation() {}
}
