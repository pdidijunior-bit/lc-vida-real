import { Material } from '../../core/Material.js';
import { MeshBuilder } from '../core/MeshBuilder.js';

/**
 * Pooled Exhaust Vapor System emitted cleanly from the rear stainless exhaust tip
 * proportional to engine state and throttle load.
 */
export class ExhaustEffects {
  constructor(engine, poolSize = 20) {
    this.engine = engine;
    this.poolSize = poolSize;
    this._cursor = 0;
    this._emitAccum = 0;
    this._tipScratch = [0, 0, 0];

    this._puffGeom = MeshBuilder.chamferedPrism(0.085, 0.085, 0.085, 0.03);
    this._vaporMat = new Material([0.78, 0.80, 0.83], {
      opacity: 0.18,
      roughness: 0.96,
      metalness: 0.0,
      aoStrength: 0.02
    });

    this._items = [];
    for (let i = 0; i < poolSize; i++) {
      const model = new Float32Array(16);
      model[0] = 1; model[5] = 1; model[10] = 1; model[15] = 1;
      const renderObj = {
        name: `veh_exhaust_${i}`,
        geometry: this._puffGeom,
        material: this._vaporMat,
        model,
        visible: false
      };
      this._items.push({
        renderObj,
        model,
        pos: [0, 0, 0],
        vel: [0, 0, 0],
        scale: 0.5,
        life: 0
      });
      this.engine?.addVehicleObject?.(renderObj);
    }
  }

  _syncMatrix(item) {
    const s = item.scale;
    const m = item.model;
    m[0] = s; m[1] = 0; m[2] = 0; m[3] = 0;
    m[4] = 0; m[5] = s; m[6] = 0; m[7] = 0;
    m[8] = 0; m[9] = 0; m[10] = s; m[11] = 0;
    m[12] = item.pos[0]; m[13] = item.pos[1]; m[14] = item.pos[2]; m[15] = 1;
  }

  update(dt, vehicle, physics) {
    for (let i = 0; i < this.poolSize; i++) {
      const item = this._items[i];
      if (!item.renderObj.visible) continue;
      item.life -= dt;
      if (item.life <= 0) {
        item.renderObj.visible = false;
        continue;
      }
      item.pos[0] += item.vel[0] * dt;
      item.pos[1] += item.vel[1] * dt;
      item.pos[2] += item.vel[2] * dt;
      item.scale += dt * 0.95;
      this._syncMatrix(item);
    }

    const eng = vehicle.powertrain.engine;
    if (eng.state !== 'running') return;

    const rate = 4.5 + (eng.rpm / 6000) * 10 + eng.throttle * 6;
    this._emitAccum += dt * rate;
    while (this._emitAccum >= 1) {
      this._emitAccum -= 1;
      const tip = vehicle.getExhaustTipWorldPosition(this._tipScratch);
      const sy = Math.sin(physics.state.yaw);
      const cy = Math.cos(physics.state.yaw);
      const item = this._items[this._cursor];
      this._cursor = (this._cursor + 1) % this.poolSize;
      item.pos[0] = tip[0];
      item.pos[1] = tip[1];
      item.pos[2] = tip[2];
      const backSpd = 0.8 + eng.throttle * 1.4;
      item.vel[0] = -sy * backSpd;
      item.vel[1] = 0.35 + eng.throttle * 0.25;
      item.vel[2] = -cy * backSpd;
      item.scale = 0.55;
      item.life = 0.52;
      item.renderObj.visible = true;
      this._syncMatrix(item);
    }
  }

  dispose() {
    for (let i = 0; i < this._items.length; i++) {
      this.engine?.removeVehicleObject?.(this._items[i].renderObj);
    }
    this._items.length = 0;
  }
}
