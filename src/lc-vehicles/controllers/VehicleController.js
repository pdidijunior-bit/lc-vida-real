import { VehiclePhysics } from '../physics/VehiclePhysics.js';
import { VehicleInteractionSystem } from '../interactions/VehicleInteractionSystem.js';
import { CharacterVehicleAdapter } from '../character-integration/CharacterVehicleAdapter.js';
import { VehicleCameraRig } from './VehicleCameraRig.js';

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

    // Ensure walking player cannot pass through the closed SUV, disabled during entry/driving/exit
    this.physics.setPlayerExclusion(
      this.playerController,
      () => this.characterAdapter.isExcludedFromExternalCollision()
    );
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

  setGearMode(mode) {
    if (!this.isAuthorized() || this.isLocked()) return false;
    this.vehicle.powertrain.transmission.setMode(mode);
    if (mode === 'P') {
      this.vehicle.powertrain.brakes.setParkingBrake(true);
    } else {
      this.vehicle.powertrain.brakes.setParkingBrake(false);
    }
    return true;
  }

  /**
   * Processes InputManager commands for driving, doors/hood/tailgate, lights, horn, ignition & diff lock.
   * Returns true if player is currently occupying/entering the vehicle (so walking input shouldn't move player).
   */
  handleCommand(cmd) {
    if (!cmd) return false;

    if (cmd.interact) {
      if (this.characterAdapter.state === 'on_foot' && this.isLocked()) {
        // Locked door click feedback: blink hazards + chime; entry blocked!
        this.vehicle.lighting.triggerLockBlink(1);
        this.audioEngine?.playDoorLatch?.(false);
        this.onBlockedEntry?.('locked');
      } else {
        this.characterAdapter.tryEnterOrExit();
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
          this.interactions.toggle('frontLeft');
        } else {
          this.interactions.toggleNearest(refPos, 3.2);
        }
      }
    }

    if (!this.isControllingVehicle()) {
      this.physics.setControls({ active: false, throttle: 0, brake: 0, steer: 0, handbrake: this.vehicle.powertrain.brakes.parkingBrake });
      return false;
    }

    // Active driver controls inside cabin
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
        this.vehicle.powertrain.engine.toggleIgnition();
      }
    }
    if (cmd.toggleDiffLock || cmd.diffLock) {
      this.vehicle.powertrain.drivetrain.toggleCenterDiffLock();
    }
    this.audioEngine?.setHorn?.(Boolean(cmd.horn));

    const fwd = cmd.moveY ?? 0;   // +1 W/Up, -1 S/Down
    const steerIn = -(cmd.moveX ?? 0); // InputManager moveX = +1 D(right), -1 A(left); SteeringSystem +1 = Left
    this.physics.setControls({
      active: this.characterAdapter.state === 'seated' && this.isAuthorized() && !this.isLocked(),
      throttle: Math.max(0, fwd),
      brake: Math.max(0, -fwd),
      steer: steerIn,
      handbrake: Boolean(cmd.jump) // Spacebar acts as handbrake inside cabin
    });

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
    this.interactions.update(dt, this.physics.state.speedMps);
    this.vehicle.syncVisualState(dt, this.physics.state);
    this.characterAdapter.update(dt);

    if (effects) {
      effects.update(dt, this.vehicle, this.physics);
    }
    if (this.audioEngine) {
      this.audioEngine.update(dt, this.vehicle, this.physics, this.isControllingVehicle());
    }
  }
}
