import { Math3D } from './Math3D.js';
import { worldAABB } from '../world/talatona-vila-nobre/WorldConfig.js';

export class SpatialTransform {
  constructor(position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], pivot = [0, 0, 0]) {
    this.position = [...position];
    this.rotation = [...rotation];
    this.scale = [...scale];
    this.pivot = [...pivot];
  }

  toMatrix() {
    const pivotT = Math3D.translation(-this.pivot[0], -this.pivot[1], -this.pivot[2]);
    const trs = Math3D.compose(this.position, this.rotation, this.scale);
    return Math3D.multiply(trs, pivotT);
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
    const localMatrix = Math3D.compose(localPosition, localRotation, localScale);
    return Math3D.multiply(this.toMatrix(), localMatrix);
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
