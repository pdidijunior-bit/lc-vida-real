import { VehiclePhysics } from '../physics/VehiclePhysics.js';
import { VehicleInteractionSystem } from '../interactions/VehicleInteractionSystem.js';
import { CharacterVehicleAdapter } from '../character-integration/CharacterVehicleAdapter.js';
import { VehicleCameraRig } from './VehicleCameraRig.js';
import { gameEventBus } from '../../core/EventBus.js';

export const VEHICLE_OCCUPANCY_STATES = Object.freeze({
  ON_FOOT: 'ON_FOOT',
  ENTERING_VEHICLE: 'ENTERING_VEHICLE',
  IN_VEHICLE: 'IN_VEHICLE',
  EXITING_VEHICLE: 'EXITING_VEHICLE'
});

const ADAPTER_TO_OCCUPANCY = Object.freeze({
  on_foot: VEHICLE_OCCUPANCY_STATES.ON_FOOT,
  approaching: VEHICLE_OCCUPANCY_STATES.ENTERING_VEHICLE,
  entering: VEHICLE_OCCUPANCY_STATES.ENTERING_VEHICLE,
  seated: VEHICLE_OCCUPANCY_STATES.IN_VEHICLE,
  exiting: VEHICLE_OCCUPANCY_STATES.EXITING_VEHICLE
});

/**
 * High-Level Orchestrator for a single drivable LC-VEHICLES instance.
 * Bridges InputManager commands, PhysicsWorld controller, Interactions, CharacterAdapter & CameraRig.
 */
export class VehicleController {
  constructor(vehicle, options = {}) {
    this.vehicle = vehicle;
    this.collisionSystem = options.collisionSystem ?? null;
    this.playerController = options.playerController ?? null;
    this.audioEngine = options.audioEngine ?? null;

    this.physics = new VehiclePhysics(vehicle, {
      spawnPosition: options.spawnPosition,
      spawnYaw: options.spawnYaw,
      hasDriver: false
    });

    this.interactions = new VehicleInteractionSystem(vehicle, this.collisionSystem, this.audioEngine);
    this.characterAdapter = new CharacterVehicleAdapter(
      vehicle,
      this.physics,
      this.interactions,
      this.playerController,
      this.collisionSystem
    );
    this.cameraRig = new VehicleCameraRig(vehicle, this.physics, this.characterAdapter);
    this._lastOccupancy = VEHICLE_OCCUPANCY_STATES.ON_FOOT;
    this.onIgnitionNeeded = options.onIgnitionNeeded ?? null;
    this._ignitionWarnCooldown = 0;

    // Ensure walking player cannot pass through the closed SUV, disabled during entry/driving/exit
    this.physics.setPlayerExclusion(
      this.playerController,
      () => this.characterAdapter.isExcludedFromExternalCollision()
    );
  }

  getOccupancyState() {
    return ADAPTER_TO_OCCUPANCY[this.characterAdapter.state] ?? VEHICLE_OCCUPANCY_STATES.ON_FOOT;
  }

  setPlayerController(playerController) {
    this.playerController = playerController;
    this.characterAdapter.playerController = playerController;
    this.physics.setPlayerExclusion(
      playerController,
      () => this.characterAdapter.isExcludedFromExternalCollision()
    );
  }

  setAudioEngine(audioEngine) {
    this.audioEngine = audioEngine;
    this.interactions.setAudioEngine(audioEngine);
  }

  isControllingVehicle() {
    return this.characterAdapter.isControllingVehicle();
  }

  setSecurityState({ locked, authorized } = {}) {
    if (typeof locked === 'boolean') this._locked = locked;
    if (typeof authorized === 'boolean') this._authorized = authorized;
    this.physics.setSecurityState({ locked: this._locked, authorized: this._authorized });
  }

  isLocked() {
    return Boolean(this._locked);
  }

  isAuthorized() {
    return this._authorized !== false;
  }

  setDrivingMode(modeId) {
    if (!this.isControllingVehicle()) return null;
    const profile = this.physics.setDrivingMode(modeId);
    this.audioEngine?.playGearShift?.();
    gameEventBus.emit('vehicle:modeChanged', { mode: profile.id, profile });
    return profile;
  }

  cycleCameraMode() {
    if (!this.isControllingVehicle()) return null;
    const mode = this.cameraRig.cycleCameraMode();
    gameEventBus.emit('vehicle:cameraChanged', { mode, label: this.cameraRig.getModeLabel() });
    return mode;
  }

  setGearMode(mode, clutchInput = null) {
    if (!this.isControllingVehicle() || this.characterAdapter.seatRole === 'passenger') return false;
    if (!this.isAuthorized() || this.isLocked()) return false;
    const clutch = clutchInput ?? this.physics.controls.clutch ?? 0;
    const ok = this.vehicle.powertrain.transmission.setGear(mode, {
      vehicleSpeedMps: this.physics.state.forwardSpeedMps,
      clutchInput: clutch
    });
    if (!ok) {
      this.audioEngine?.playStarterFault?.();
      this.onShiftBlocked?.(this.vehicle.powertrain.transmission.lastShiftBlockedReason);
      return false;
    }
    this.audioEngine?.playGearShift?.();
    if (this.vehicle.powertrain.transmission.slot !== 'N') {
      this.vehicle.powertrain.brakes.setParkingBrake(false);
    }
    return true;
  }

  shiftUp(clutchInput = null) {
    if (!this.isControllingVehicle() || this.characterAdapter.seatRole === 'passenger') return false;
    const clutch = clutchInput ?? this.physics.controls.clutch ?? 0;
    const ok = this.vehicle.powertrain.transmission.shiftUp(clutch, this.physics.state.forwardSpeedMps);
    if (ok) {
      this.audioEngine?.playGearShift?.();
    } else {
      this.audioEngine?.playStarterFault?.();
      this.onShiftBlocked?.(this.vehicle.powertrain.transmission.lastShiftBlockedReason);
    }
    return ok;
  }

  shiftDown(clutchInput = null) {
    if (!this.isControllingVehicle() || this.characterAdapter.seatRole === 'passenger') return false;
    const clutch = clutchInput ?? this.physics.controls.clutch ?? 0;
    const ok = this.vehicle.powertrain.transmission.shiftDown(
      this.vehicle.powertrain.engine.rpm,
      clutch,
      this.physics.state.forwardSpeedMps
    );
    if (ok) {
      this.audioEngine?.playGearShift?.();
    } else {
      this.audioEngine?.playStarterFault?.();
      this.onShiftBlocked?.(this.vehicle.powertrain.transmission.lastShiftBlockedReason);
    }
    return ok;
  }

  repairVehicle(amountPct = 45) {
    const health = this.vehicle.powertrain.engine.repair(amountPct);
    this.audioEngine?.playPurchaseChime?.();
    gameEventBus.emit('vehicle:repaired', { mechanicalHealthPct: health });
    return health;
  }

  refuelVehicle(amountPct = 100) {
    const fuel = this.vehicle.powertrain.engine.refuel(amountPct);
    gameEventBus.emit('vehicle:refueled', { fuelPct: fuel });
    return fuel;
  }

  getTelemetry() {
    const phys = this.physics.state;
    const pt = this.vehicle.powertrain;
    const eng = pt.engine;
    const tx = pt.transmission;
    const drive = pt.drivetrain;
    const lighting = this.vehicle.lighting;
    const speedKmh = Math.abs(phys.speedMps) * 3.6;

    return {
      occupancyState: this.getOccupancyState(),
      seatRole: this.characterAdapter.seatRole,
      drivingMode: this.physics.drivingMode,
      driveLayout: drive.driveLayout ?? 'RWD',
      speedMps: phys.speedMps,
      speedKmh,
      rpm: eng.rpm,
      redlineRpm: eng.redlineRpm,
      gearMode: tx.slot,
      gearSlot: tx.slot,
      gear: tx.gear,
      gearLabel: tx.getGearLabel(),
      gateCoords: tx.getGateCoords(),
      clutchRequiredRatio: tx.clutchRequiredRatio ?? 0.65,
      clutchPressed: (this.physics.controls.clutch ?? 0) >= (tx.clutchRequiredRatio ?? 0.65),
      lastShiftBlockedReason: tx.lastShiftBlockedReason,
      engineState: eng.state,
      faultReason: eng.faultReason,
      coolantTempC: eng.coolantTempC,
      fuelPct: eng.fuelPct,
      mechanicalHealthPct: eng.mechanicalHealthPct,
      centerDiffLocked: Boolean(drive.centerDiffLocked),
      lowRange: Boolean(tx.lowRange),
      parkingBrake: Boolean(pt.brakes.parkingBrake),
      absActive: Boolean(pt.brakes.absActive),
      lightsMode: lighting?.mode ?? 'off',
      leftIndicator: Boolean(lighting?.leftIndicator),
      rightIndicator: Boolean(lighting?.rightIndicator),
      hazard: Boolean(lighting?.hazard),
      cameraMode: this.cameraRig.cameraMode,
      cameraModeLabel: this.cameraRig.getModeLabel(),
      throttle: this.physics.controls.throttle,
      brake: this.physics.controls.brake,
      clutch: this.physics.controls.clutch,
      topSpeedCapKmh: Math.round((eng.topSpeedTargetMps ?? (280 / 3.6)) * 3.6)
    };
  }

  /**
   * Processes InputManager commands for driving, passenger entry, doors, lights, horn, ignition & H-pattern gears.
   * Returns true if player is currently occupying/approaching/entering the vehicle.
   */
  handleCommand(cmd) {
    if (!cmd) return false;

    if (cmd.interact) {
      if (this.characterAdapter.state === 'on_foot' && this.isLocked()) {
        this.vehicle.lighting.triggerLockBlink(1);
        this.audioEngine?.playDoorLatch?.(false);
        this.onBlockedEntry?.('locked');
      } else {
        this.characterAdapter.tryEnterOrExit();
      }
    }

    if (cmd.passengerInteract) {
      if (this.characterAdapter.state === 'on_foot' && this.isLocked()) {
        this.vehicle.lighting.triggerLockBlink(1);
        this.audioEngine?.playDoorLatch?.(false);
        this.onBlockedEntry?.('locked');
      } else {
        this.characterAdapter.tryPassengerEnter();
      }
    }

    if (cmd.doorsInteract) {
      if (this.characterAdapter.state === 'on_foot' && this.isLocked()) {
        this.vehicle.lighting.triggerLockBlink(1);
        this.audioEngine?.playDoorLatch?.(false);
        this.onBlockedEntry?.('locked');
      } else {
        const refPos = this.isControllingVehicle()
          ? this.physics.state.position
          : (this.playerController?.getFootPosition() ?? this.physics.state.position);
        if (this.characterAdapter.state === 'seated') {
          this.interactions.toggle(this.characterAdapter.seatRole === 'passenger' ? 'frontRight' : 'frontLeft');
        } else {
          this.interactions.toggleNearest(refPos, 3.2);
        }
      }
    }

    if (!this.isControllingVehicle()) {
      this.physics.setControls({ active: false, throttle: 0, brake: 0, clutch: 0, steer: 0, handbrake: this.vehicle.powertrain.brakes.parkingBrake });
      this.audioEngine?.setHorn?.(false);
      return this.characterAdapter.state === 'exiting';
    }

    if (cmd.changeCamera) {
      this.cycleCameraMode();
    }

    // Passengers may look around, change camera, open their door, and exit — no driver controls
    if (this.characterAdapter.seatRole === 'passenger') {
      this.physics.setControls({ active: false, throttle: 0, brake: 0, clutch: 0, steer: 0, handbrake: this.vehicle.powertrain.brakes.parkingBrake });
      return true;
    }

    const fwd = cmd.moveY ?? 0;
    const throttle = Number.isFinite(cmd.throttle) ? cmd.throttle : Math.max(0, fwd);
    const brake = Number.isFinite(cmd.brake) ? cmd.brake : Math.max(0, -fwd);
    const clutch = Number.isFinite(cmd.clutch) ? cmd.clutch : 0;
    const steerIn = -(cmd.steerAxis ?? cmd.moveX ?? 0); // Un-normalized steer axis (+1 left, -1 right)

    // Sync controls BEFORE shift checks so clutch & active flag reflect current frame
    this.physics.setControls({
      active: this.characterAdapter.state === 'seated' && this.isAuthorized() && !this.isLocked(),
      throttle,
      brake,
      clutch,
      steer: steerIn,
      handbrake: Boolean(cmd.jump)
    });

    if (cmd.directGear) {
      this.setGearMode(cmd.directGear, clutch);
    } else if (cmd.shiftUp) {
      this.shiftUp(clutch);
    } else if (cmd.shiftDown) {
      this.shiftDown(clutch);
    }

    if (cmd.toggleLights || cmd.lights) {
      this.vehicle.lighting.cycleHeadlights();
    }
    if (cmd.toggleHighBeam || cmd.highBeam) {
      this.vehicle.lighting.toggleHighBeam();
    }
    if (cmd.toggleLeftSignal || cmd.leftSignal) {
      this.vehicle.lighting.toggleLeftSignal();
    }
    if (cmd.toggleRightSignal || cmd.rightSignal) {
      this.vehicle.lighting.toggleRightSignal();
    }
    if (cmd.toggleHazard || cmd.hazard) {
      this.vehicle.lighting.toggleHazard();
    }
    if (cmd.toggleIgnition || cmd.ignition) {
      if (this.isAuthorized() && !this.isLocked()) {
        const st = this.vehicle.powertrain.engine.toggleIgnition();
        if (st === 'fault') this.audioEngine?.playStarterFault?.();
      }
    }
    if (cmd.toggleDiffLock || cmd.diffLock) {
      this.vehicle.powertrain.drivetrain.toggleCenterDiffLock();
    }
    this.audioEngine?.setHorn?.(Boolean(cmd.horn));

    if (
      this.characterAdapter.state === 'seated' &&
      this.vehicle.powertrain.engine.state === 'off' &&
      this.isAuthorized() &&
      !this.isLocked() &&
      (throttle > 0.2 || brake > 0.2) &&
      this._ignitionWarnCooldown <= 0
    ) {
      this._ignitionWarnCooldown = 3.2;
      this.audioEngine?.playStarterFault?.();
      this.onIgnitionNeeded?.();
    }

    return true;
  }

  fixedPreStep(dt, gravity) {
    this.physics.fixedPreStep(dt, gravity);
  }

  fixedMoveAndCollide(dt, collisionSystem) {
    this.physics.fixedMoveAndCollide(dt, collisionSystem);
  }

  fixedPostStep(dt) {
    this.physics.fixedPostStep(dt);
  }

  updateVisualInterpolation(alpha) {
    this.physics.updateVisualInterpolation(alpha);
  }

  updateFrame(dt, effects = null) {
    if (this._ignitionWarnCooldown > 0) {
      this._ignitionWarnCooldown = Math.max(0, this._ignitionWarnCooldown - dt);
    }
    this.interactions.update(dt, this.physics.state.speedMps);
    this.vehicle.syncVisualState(dt, this.physics.state);
    this.characterAdapter.update(dt);

    const occ = this.getOccupancyState();
    if (occ !== this._lastOccupancy) {
      this._lastOccupancy = occ;
      gameEventBus.emit('vehicle:occupancyChanged', { occupancyState: occ });
    }

    if (effects) {
      effects.update(dt, this.vehicle, this.physics);
    }
    if (this.audioEngine) {
      this.audioEngine.update(dt, this.vehicle, this.physics, this.isControllingVehicle());
    }
  }
}
