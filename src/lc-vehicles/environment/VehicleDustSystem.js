import { Material } from '../../core/Material.js';
import { MeshBuilder } from '../core/MeshBuilder.js';

/**
 * Pooled Loose-Surface Vehicle Dust Particle System.
 * Emits translucent dust puffs ONLY on dirt / grass surfaces (zero dust on clean asphalt).
 */
export class VehicleDustSystem {
  constructor(engine, poolSize = 48) {
    this.engine = engine;
    this.poolSize = poolSize;
    this._cursor = 0;
    this._emitAccum = 0;

    this._puffGeom = MeshBuilder.chamferedPrism(0.26, 0.22, 0.26, 0.08);
    this._dustMat = new Material([0.68, 0.56, 0.42], {
      opacity: 0.28,
      roughness: 0.98,
      metalness: 0.0,
      aoStrength: 0.05
    });

    this._items = [];
    for (let i = 0; i < poolSize; i++) {
      const model = new Float32Array(16);
      model[0] = 1; model[5] = 1; model[10] = 1; model[15] = 1;
      const renderObj = {
        name: `veh_dust_${i}`,
        geometry: this._puffGeom,
        material: this._dustMat,
        model,
        visible: false
      };
      this._items.push({
        renderObj,
        model,
        pos: [0, 0, 0],
        vel: [0, 0, 0],
        scale: 0.4,
        life: 0,
        maxLife: 1.0
      });
      this.engine?.addVehicleObject?.(renderObj);
    }
  }

  _spawnPuff(wx, wy, wz, vx, vy, vz, initialScale) {
    const item = this._items[this._cursor];
    this._cursor = (this._cursor + 1) % this.poolSize;

    item.pos[0] = wx; item.pos[1] = wy; item.pos[2] = wz;
    item.vel[0] = vx; item.vel[1] = vy; item.vel[2] = vz;
    item.scale = initialScale;
    item.life = 0.85;
    item.maxLife = 0.85;
    item.renderObj.visible = true;
    this._syncMatrix(item);
  }

  _syncMatrix(item) {
    const s = item.scale;
    const m = item.model;
    m[0] = s; m[1] = 0; m[2] = 0; m[3] = 0;
    m[4] = 0; m[5] = s; m[6] = 0; m[7] = 0;
    m[8] = 0; m[9] = 0; m[10] = s; m[11] = 0;
    m[12] = item.pos[0]; m[13] = item.pos[1]; m[14] = item.pos[2]; m[15] = 1;
  }

  update(dt, physics) {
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
      item.vel[0] *= Math.max(0, 1 - 1.6 * dt);
      item.vel[2] *= Math.max(0, 1 - 1.6 * dt);
      item.scale += dt * 1.15;
      this._syncMatrix(item);
    }

    const s = physics.state;
    const susp = physics.suspension;
    const speed = s.speedMps;
    if (speed < 1.2) return;

    // Sample rear wheels primarily for dust plume generation
    let maxDustFactor = 0;
    for (const id of ['RL', 'RR', 'FL', 'FR']) {
      maxDustFactor = Math.max(maxDustFactor, susp.surfaceProfiles[id].dustFactor ?? 0);
    }
    if (maxDustFactor <= 0.05) return;

    this._emitAccum += dt * (4 + speed * 1.4) * maxDustFactor;
    while (this._emitAccum >= 1) {
      this._emitAccum -= 1;
      for (const id of ['RL', 'RR']) {
        const df = susp.surfaceProfiles[id].dustFactor ?? 0;
        if (df <= 0.05 || susp.loadsN[id] < 200) continue;
        const pt = susp.contactWorldPoints[id];
        this._spawnPuff(
          pt[0],
          susp.groundHeights[id] + 0.16,
          pt[2],
          -s.velocity[0] * 0.15,
          0.55 + Math.min(0.8, speed * 0.05),
          -s.velocity[2] * 0.15,
          0.35 + df * 0.25
        );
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
