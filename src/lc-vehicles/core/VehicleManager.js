import { VehicleRegistry } from './VehicleRegistry.js';
import { LandCruiser200 } from '../vehicles/land-cruiser-200/LandCruiser200.js';
import { VehicleController } from '../controllers/VehicleController.js';

/**
 * Top-level Manager for all vehicles in LC-VEHICLES.
 * Registers default blueprints, spawns vehicles into LC ENGINE & PhysicsWorld,
 * coordinates frame updates & environmental effects, and handles clean disposal.
 */
export class VehicleManager {
  constructor(engine, options = {}) {
    this.engine = engine;
    this.collisionSystem = options.collisionSystem ?? null;
    this.physicsWorld = options.physicsWorld ?? null;
    this.playerController = options.playerController ?? null;

    this.registry = new VehicleRegistry();
    this.registry.register('land_cruiser_200', (eng, opts) => new LandCruiser200(eng, opts));

    this.vehicles = [];
    this.controllers = [];
    this.activeController = null;
    this.effects = options.effects ?? null;
    this.audioEngine = options.audioEngine ?? null;
  }

  spawnVehicle(typeId = 'land_cruiser_200', options = {}) {
    const vehicle = this.registry.create(typeId, this.engine, options);
    vehicle.attachToEngine(this.engine);

    const controller = new VehicleController(vehicle, {
      collisionSystem: this.collisionSystem,
      playerController: options.playerController ?? this.playerController,
      audioEngine: this.audioEngine,
      spawnPosition: options.spawnPosition,
      spawnYaw: options.spawnYaw
    });

    // Snap initial visual posture before first render
    vehicle.syncVisualState(0, controller.physics.state);

    if (this.physicsWorld) {
      this.physicsWorld.addController(controller);
    }

    this.vehicles.push(vehicle);
    this.controllers.push(controller);
    if (!this.activeController) {
      this.activeController = controller;
    }
    return controller;
  }

  handleCommand(cmd) {
    if (!this.activeController) return false;
    return this.activeController.handleCommand(cmd);
  }

  updateCamera(dt, camera) {
    if (!this.activeController) return false;
    return this.activeController.cameraRig.update(dt, camera, this.collisionSystem);
  }

  updateFrame(dt) {
    for (let i = 0; i < this.controllers.length; i++) {
      this.controllers[i].updateFrame(dt, i === 0 ? this.effects : null);
    }
    const activeVehicle = this.activeController?.vehicle;
    if (activeVehicle && this.engine?.renderer?.setVehicleHeadlight) {
      if (!this._beamScratch) {
        this._beamScratch = {
          active: false,
          posL: [0, 0, 0],
          posR: [0, 0, 0],
          dir: [0, 0, 1],
          color: [1, 0.97, 0.9],
          intensity: 0,
          range: 68,
          cosInner: 0.93,
          cosOuter: 0.78
        };
      }
      const beam = activeVehicle.getHeadlightBeamParams?.(this._beamScratch);
      this.engine.renderer.setVehicleHeadlight(beam ?? null);
    }
  }

  getActiveController() {
    return this.activeController;
  }

  getTotalTriangleCount() {
    let tris = 0;
    for (let i = 0; i < this.vehicles.length; i++) {
      tris += this.vehicles[i].getTriangleCount();
    }
    return tris;
  }

  getDiagnostics() {
    const active = this.activeController;
    const v = active?.vehicle ?? null;
    const phys = active?.physics?.state ?? null;
    return {
      vehicleCount: this.vehicles.length,
      totalVehicleTriangles: this.getTotalTriangleCount(),
      activeModel: v?.spec?.model ?? null,
      playerVehicleState: active?.characterAdapter?.state ?? 'on_foot',
      engineState: v?.powertrain?.engine?.state ?? 'off',
      rpm: Math.round(v?.powertrain?.engine?.rpm ?? 0),
      gear: v?.powertrain?.transmission?.getGearLabel?.() ?? 'P',
      speedKmh: phys ? Number((Math.abs(phys.speedMps) * 3.6).toFixed(1)) : 0,
      centerDiffLocked: Boolean(v?.powertrain?.drivetrain?.centerDiffLocked)
    };
  }

  dispose() {
    for (const c of this.controllers) {
      if (this.physicsWorld) this.physicsWorld.removeController(c);
    }
    for (const v of this.vehicles) {
      v.dispose();
    }
    this.effects?.dispose?.();
    this.audioEngine?.dispose?.();
    this.controllers.length = 0;
    this.vehicles.length = 0;
    this.activeController = null;
  }
}
