import { Math3D } from './Math3D.js';
import { worldAABB } from '../world/talatona-vila-nobre/WorldConfig.js';

export class SpatialTransform {
  constructor(position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], pivot = [0, 0, 0]) {
    this.position = [...position];
    this.rotation = [...rotation];
    this.scale = [...scale];
    this.pivot = [...pivot];
    this._cachedMatrix = null;
    this._cachedKey = null;
    this._scratchTrs = new Float32Array(16);
    this._scratchLocal = new Float32Array(16);
  }

  toMatrix() {
    const p = this.position, r = this.rotation, s = this.scale, pv = this.pivot;
    const ck = this._cachedKey;
    if (
      this._cachedMatrix &&
      ck &&
      ck[0] === p[0] && ck[1] === p[1] && ck[2] === p[2] &&
      ck[3] === r[0] && ck[4] === r[1] && ck[5] === r[2] &&
      ck[6] === s[0] && ck[7] === s[1] && ck[8] === s[2] &&
      ck[9] === pv[0] && ck[10] === pv[1] && ck[11] === pv[2]
    ) {
      return this._cachedMatrix;
    }
    if (!this._cachedMatrix) this._cachedMatrix = new Float32Array(16);
    if (!this._cachedKey) this._cachedKey = new Float64Array(12);
    const key = this._cachedKey;
    key[0] = p[0]; key[1] = p[1]; key[2] = p[2];
    key[3] = r[0]; key[4] = r[1]; key[5] = r[2];
    key[6] = s[0]; key[7] = s[1]; key[8] = s[2];
    key[9] = pv[0]; key[10] = pv[1]; key[11] = pv[2];

    if (pv[0] === 0 && pv[1] === 0 && pv[2] === 0) {
      Math3D.composeInto(p, r, s, this._cachedMatrix);
    } else {
      Math3D.composeInto(p, r, s, this._scratchTrs);
      const pivotT = Math3D.translation(-pv[0], -pv[1], -pv[2]);
      Math3D.multiplyInto(this._scratchTrs, pivotT, this._cachedMatrix);
    }
    return this._cachedMatrix;
  }

  localToWorld(localPosition = [0, 0, 0]) {
    const m = this.toMatrix();
    const x = localPosition[0], y = localPosition[1], z = localPosition[2];
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14]
    ];
  }

  composeChild(localPosition = [0, 0, 0], localRotation = [0, 0, 0], localScale = [1, 1, 1]) {
    Math3D.composeInto(localPosition, localRotation, localScale, this._scratchLocal);
    return Math3D.multiplyInto(this.toMatrix(), this._scratchLocal, new Float32Array(16));
  }
}

export class WorldSpace {
  constructor() {
    this.colliders = new Map();
    this.byType = new Map();
  }

  registerAABB(id, position, size, type = 'object', tags = []) {
    if (this.colliders.has(id)) throw new Error(`Colisor duplicado: ${id}`);
    const collider = worldAABB(id, position, size, type, tags);
    this.colliders.set(id, collider);
    if (!this.byType.has(type)) this.byType.set(type, []);
    this.byType.get(type).push(collider);
    return collider;
  }

  getByType(type) {
    return this.byType.get(type) ?? [];
  }

  unregister(id) {
    const existing = this.colliders.get(id);
    if (!existing) return false;
    this.colliders.delete(id);
    const list = this.byType.get(existing.type);
    if (list) {
      const idx = list.indexOf(existing);
      if (idx >= 0) list.splice(idx, 1);
    }
    return true;
  }

  static intersects(a, b, margin = 0) {
    return (
      a.min[0] - margin < b.max[0] && a.max[0] + margin > b.min[0] &&
      a.min[1] - margin < b.max[1] && a.max[1] + margin > b.min[1] &&
      a.min[2] - margin < b.max[2] && a.max[2] + margin > b.min[2]
    );
  }

  static intersectsXZ(a, b, margin = 0) {
    return (
      a.min[0] - margin < b.max[0] && a.max[0] + margin > b.min[0] &&
      a.min[2] - margin < b.max[2] && a.max[2] + margin > b.min[2]
    );
  }

  queryPosition(position, radius = 0) {
    const p = {
      min: [position[0] - radius, position[1] - radius, position[2] - radius],
      max: [position[0] + radius, position[1] + radius, position[2] + radius]
    };
    return [...this.colliders.values()].filter(c => WorldSpace.intersects(p, c));
  }

  queryXZ(minX, maxX, minZ, maxZ, types = null) {
    const probe = { min: [minX, -1e6, minZ], max: [maxX, 1e6, maxZ] };
    const source = types
      ? types.flatMap(t => this.getByType(t))
      : [...this.colliders.values()];
    return source.filter(c => WorldSpace.intersectsXZ(probe, c));
  }

  validateNoIntersections(ids = [...this.colliders.keys()]) {
    const colliders = ids.map(id => this.colliders.get(id)).filter(Boolean);
    for (let i = 0; i < colliders.length; i++) {
      for (let j = i + 1; j < colliders.length; j++) {
        const a = colliders[i], b = colliders[j];
        if (a.tags.includes('allow-contact') || b.tags.includes('allow-contact')) continue;
        if (WorldSpace.intersects(a, b)) return { valid: false, first: a.id, second: b.id };
      }
    }
    return { valid: true, count: colliders.length };
  }
}
