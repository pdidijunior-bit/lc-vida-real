import { Material } from '../../core/Material.js';
import { MeshBuilder } from '../core/MeshBuilder.js';

/**
 * Pooled Ring-Buffer Tire Skid & Dirt Track Decal System.
 * Zero runtime allocations; renders into engine.vehicleObjects using translucent ground quads.
 */
export class TireMarksSystem {
  constructor(engine, poolSize = 140) {
    this.engine = engine;
    this.poolSize = poolSize;
    this._cursor = 0;

    this._unitQuad = MeshBuilder.box(0.145, 0.002, 0.24);
    this._skidMat = new Material([0.07, 0.07, 0.08], { opacity: 0.42, roughness: 0.95, metalness: 0.0, aoStrength: 0.1 });
    this._dirtMat = new Material([0.24, 0.17, 0.11], { opacity: 0.36, roughness: 0.98, metalness: 0.0, aoStrength: 0.1 });

    this._items = [];
    for (let i = 0; i < poolSize; i++) {
      const model = new Float32Array(16);
      model[0] = 1; model[5] = 1; model[10] = 1; model[15] = 1;
      const renderObj = {
        name: `tire_mark_${i}`,
        geometry: this._unitQuad,
        material: this._skidMat,
        model,
        visible: false
      };
      this._items.push({ renderObj, model, life: 0, maxLife: 12 });
      this.engine?.addVehicleObject?.(renderObj);
    }

    this._lastWheelPos = { FL: null, FR: null, RL: null, RR: null };
  }

  _emitMark(wx, wy, wz, yaw, isDirt) {
    const item = this._items[this._cursor];
    this._cursor = (this._cursor + 1) % this.poolSize;

    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    const m = item.model;
    m[0] = c;   m[1] = 0; m[2] = -s; m[3] = 0;
    m[4] = 0;   m[5] = 1; m[6] = 0;  m[7] = 0;
    m[8] = s;   m[9] = 0; m[10] = c; m[11] = 0;
    m[12] = wx; m[13] = wy + 0.022; m[14] = wz; m[15] = 1;

    item.renderObj.material = isDirt ? this._dirtMat : this._skidMat;
    item.renderObj.visible = true;
    item.life = 12.0;
    item.maxLife = 12.0;
  }

  update(dt, vehicle, physics) {
    const s = physics.state;
    const susp = physics.suspension;
    const speed = s.speedMps;

    // Fade timers
    for (let i = 0; i < this.poolSize; i++) {
      const item = this._items[i];
      if (!item.renderObj.visible) continue;
      item.life -= dt;
      if (item.life <= 0) {
        item.renderObj.visible = false;
      }
    }

    if (speed < 0.8) {
      for (const id of ['FL', 'FR', 'RL', 'RR']) this._lastWheelPos[id] = null;
      return;
    }

    const steerL = vehicle.powertrain.steering.leftWheelAngle;
    const steerR = vehicle.powertrain.steering.rightWheelAngle;

    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      if (susp.loadsN[id] < 200) {
        this._lastWheelPos[id] = null;
        continue;
      }
      const slip = s.wheelSlips[id] ?? 0;
      const profile = susp.surfaceProfiles[id];
      const isLoose = profile.skidStyle === 'dirt_rut';
      const triggerSlip = isLoose ? (slip > 0.14 || speed > 3.5) : (slip > 0.28 || (vehicle.powertrain.brakes.serviceBrake > 0.72 && speed > 4.0));

      if (!triggerSlip) {
        this._lastWheelPos[id] = null;
        continue;
      }

      const pt = susp.contactWorldPoints[id];
      const last = this._lastWheelPos[id];
      if (!last || Math.hypot(pt[0] - last[0], pt[2] - last[2]) >= 0.38) {
        const wYaw = s.yaw + (id === 'FL' ? steerL : id === 'FR' ? steerR : 0);
        this._emitMark(pt[0], susp.groundHeights[id], pt[2], wYaw, isLoose);
        if (!last) {
          this._lastWheelPos[id] = [pt[0], pt[2]];
        } else {
          last[0] = pt[0];
          last[1] = pt[2];
        }
      }
    }
  }

  getActiveCount() {
    let n = 0;
    for (let i = 0; i < this.poolSize; i++) {
      if (this._items[i].renderObj.visible) n++;
    }
    return n;
  }

  dispose() {
    for (let i = 0; i < this._items.length; i++) {
      this.engine?.removeVehicleObject?.(this._items[i].renderObj);
    }
    this._items.length = 0;
  }
}
