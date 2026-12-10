import { WORLD_CONFIG } from '../../world/talatona-vila-nobre/WorldConfig.js';
import { PHYSICS_MATERIALS } from '../physics/PhysicsMaterials.js';
import {
  SHAPE_TYPES,
  closestPointsSegmentAABB,
  intersectRayAABB,
  intersectRayOBB
} from '../physics/CollisionShapes.js';

export class CollisionSystem {
  constructor(worldSpace, options = {}) {
    this.worldSpace = worldSpace;
    this.dynamic = new Map();
    this.gravity = -9.81;
    this.groundY = WORLD_CONFIG.worldBounds.yGround;

    this.cellSize = options.cellSize ?? 28;
    this.staticColliders = [];
    this.staticGrid = new Map();
    this._staticIds = new Set();
    this._collidersById = new Map();
    this.walkableSurfaces = [];
    this.surfaceGrid = new Map();
    this._interiorColliders = [];
    this._interiorWalkables = [];
    this._importedWorldSpace = false;

    this._querySeen = new Set();
    this._queryResults = [];
    this._surfaceQueryResults = [];
    this._groundScratch = {
      height: this.groundY,
      material: PHYSICS_MATERIALS.ASPHALT,
      surfaceType: 'asphalt',
      normal: [0, 1, 0]
    };
    this._segOut = [0, 0, 0];
    this._boxOut = [0, 0, 0];
  }

  _cellKey(cx, cz) {
    return `${cx},${cz}`;
  }

  _insertIntoGrid(grid, item, minX, maxX, minZ, maxZ) {
    const cs = this.cellSize;
    const x0 = Math.floor(minX / cs);
    const x1 = Math.floor(maxX / cs);
    const z0 = Math.floor(minZ / cs);
    const z1 = Math.floor(maxZ / cs);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = this._cellKey(cx, cz);
        let bucket = grid.get(key);
        if (!bucket) {
          bucket = [];
          grid.set(key, bucket);
        }
        bucket.push(item);
      }
    }
  }

  _removeFromGrid(grid, item, minX, maxX, minZ, maxZ) {
    const cs = this.cellSize;
    const x0 = Math.floor(minX / cs);
    const x1 = Math.floor(maxX / cs);
    const z0 = Math.floor(minZ / cs);
    const z1 = Math.floor(maxZ / cs);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const key = this._cellKey(cx, cz);
        const bucket = grid.get(key);
        if (!bucket) continue;
        const idx = bucket.indexOf(item);
        if (idx >= 0) bucket.splice(idx, 1);
        if (bucket.length === 0) grid.delete(key);
      }
    }
  }

  _queryGrid(grid, minX, maxX, minZ, maxZ, out = []) {
    out.length = 0;
    this._querySeen.clear();
    const cs = this.cellSize;
    const x0 = Math.floor(minX / cs);
    const x1 = Math.floor(maxX / cs);
    const z0 = Math.floor(minZ / cs);
    const z1 = Math.floor(maxZ / cs);
    for (let cx = x0; cx <= x1; cx++) {
      for (let cz = z0; cz <= z1; cz++) {
        const bucket = grid.get(this._cellKey(cx, cz));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const item = bucket[i];
          if (!this._querySeen.has(item)) {
            this._querySeen.add(item);
            out.push(item);
          }
        }
      }
    }
    return out;
  }

  clearStatic() {
    this.staticColliders.length = 0;
    this.staticGrid.clear();
    this._staticIds.clear();
    this._collidersById.clear();
    this.walkableSurfaces.length = 0;
    this.surfaceGrid.clear();
    this._interiorColliders.length = 0;
    this._interiorWalkables.length = 0;
    this._importedWorldSpace = false;
  }

  getCollider(id) {
    return this._collidersById.get(id) ?? null;
  }

  setColliderEnabled(id, enabled) {
    const col = this._collidersById.get(id);
    if (!col) return false;
    col.disabled = !enabled;
    return true;
  }

  addStaticAABB(id, min, max, options = {}) {
    if (id && this._staticIds.has(id)) return null;
    if (id) this._staticIds.add(id);
    const collider = {
      id,
      kind: SHAPE_TYPES.AABB,
      min: [min[0], min[1], min[2]],
      max: [max[0], max[1], max[2]],
      category: options.category ?? 'solid',
      material: options.material ?? PHYSICS_MATERIALS.WALL,
      tags: options.tags ?? ['solid'],
      cameraBlocks: options.cameraBlocks ?? true,
      noStepUp: Boolean(options.noStepUp),
      disabled: Boolean(options.disabled),
      isInterior: Boolean(options.isInterior)
    };
    this.staticColliders.push(collider);
    if (id) this._collidersById.set(id, collider);
    this._insertIntoGrid(this.staticGrid, collider, min[0], max[0], min[2], max[2]);
    return collider;
  }

  addInteriorStaticAABB(id, min, max, options = {}) {
    const collider = this.addStaticAABB(id, min, max, {
      ...options,
      isInterior: true,
      noStepUp: options.noStepUp ?? true
    });
    if (collider) this._interiorColliders.push(collider);
    return collider;
  }

  addStaticOBB(id, center, halfExtents, rotationY = 0, options = {}) {
    if (id && this._staticIds.has(id)) return null;
    if (id) this._staticIds.add(id);
    const c = Math.cos(rotationY);
    const s = Math.sin(rotationY);
    const ex = Math.abs(halfExtents[0] * c) + Math.abs(halfExtents[2] * s);
    const ez = Math.abs(halfExtents[0] * s) + Math.abs(halfExtents[2] * c);
    const min = [center[0] - ex, center[1] - halfExtents[1], center[2] - ez];
    const max = [center[0] + ex, center[1] + halfExtents[1], center[2] + ez];
    const collider = {
      id,
      kind: SHAPE_TYPES.OBB,
      center: [center[0], center[1], center[2]],
      halfExtents: [halfExtents[0], halfExtents[1], halfExtents[2]],
      rotationY,
      cos: c,
      sin: s,
      min,
      max,
      category: options.category ?? 'solid',
      material: options.material ?? PHYSICS_MATERIALS.WALL,
      tags: options.tags ?? ['solid'],
      cameraBlocks: options.cameraBlocks ?? true,
      noStepUp: Boolean(options.noStepUp),
      disabled: Boolean(options.disabled),
      isInterior: Boolean(options.isInterior)
    };
    this.staticColliders.push(collider);
    if (id) this._collidersById.set(id, collider);
    this._insertIntoGrid(this.staticGrid, collider, min[0], max[0], min[2], max[2]);
    return collider;
  }

  addInteriorStaticOBB(id, center, halfExtents, rotationY = 0, options = {}) {
    const collider = this.addStaticOBB(id, center, halfExtents, rotationY, {
      ...options,
      isInterior: true,
      noStepUp: options.noStepUp ?? true
    });
    if (collider) this._interiorColliders.push(collider);
    return collider;
  }

  addStaticCapsule(id, x, z, radius, yMin, yMax, options = {}) {
    if (id && this._staticIds.has(id)) return null;
    if (id) this._staticIds.add(id);
    const min = [x - radius, yMin, z - radius];
    const max = [x + radius, yMax, z + radius];
    const collider = {
      id,
      kind: SHAPE_TYPES.CAPSULE,
      x,
      z,
      radius,
      yMin,
      yMax,
      min,
      max,
      category: options.category ?? 'prop',
      material: options.material ?? PHYSICS_MATERIALS.CONCRETE,
      tags: options.tags ?? ['solid'],
      cameraBlocks: options.cameraBlocks ?? false,
      noStepUp: Boolean(options.noStepUp),
      disabled: Boolean(options.disabled)
    };
    this.staticColliders.push(collider);
    if (id) this._collidersById.set(id, collider);
    this._insertIntoGrid(this.staticGrid, collider, min[0], max[0], min[2], max[2]);
    return collider;
  }

  // Walkable surface deck (flat or sloped ramp along local axis)
  addWalkableSurface(id, minX, maxX, minZ, maxZ, topY, options = {}) {
    const surface = {
      id,
      minX,
      maxX,
      minZ,
      maxZ,
      topY,
      ramp: options.ramp ?? null, // { axis: 'x'|'z', start: number, end: number, yStart: number, yEnd: number }
      material: options.material ?? PHYSICS_MATERIALS.SIDEWALK,
      surfaceType: options.surfaceType ?? 'sidewalk',
      isInterior: Boolean(options.isInterior)
    };
    this.walkableSurfaces.push(surface);
    this._insertIntoGrid(this.surfaceGrid, surface, minX, maxX, minZ, maxZ);
    return surface;
  }

  addInteriorWalkableSurface(id, minX, maxX, minZ, maxZ, topY, options = {}) {
    const surface = this.addWalkableSurface(id, minX, maxX, minZ, maxZ, topY, {
      ...options,
      isInterior: true
    });
    this._interiorWalkables.push(surface);
    return surface;
  }

  clearInterior() {
    let removedColliders = 0;
    let removedWalkables = 0;

    for (let i = 0; i < this._interiorColliders.length; i++) {
      const col = this._interiorColliders[i];
      this._removeFromGrid(this.staticGrid, col, col.min[0], col.max[0], col.min[2], col.max[2]);
      const idx = this.staticColliders.indexOf(col);
      if (idx >= 0) this.staticColliders.splice(idx, 1);
      if (col.id) {
        this._staticIds.delete(col.id);
        this._collidersById.delete(col.id);
      }
      removedColliders++;
    }
    this._interiorColliders.length = 0;

    for (let i = 0; i < this._interiorWalkables.length; i++) {
      const s = this._interiorWalkables[i];
      this._removeFromGrid(this.surfaceGrid, s, s.minX, s.maxX, s.minZ, s.maxZ);
      const idx = this.walkableSurfaces.indexOf(s);
      if (idx >= 0) this.walkableSurfaces.splice(idx, 1);
      removedWalkables++;
    }
    this._interiorWalkables.length = 0;

    return { removedColliders, removedWalkables };
  }

  getInteriorCounts() {
    return {
      colliders: this._interiorColliders.length,
      walkables: this._interiorWalkables.length
    };
  }

  importWorldSpaceSolids() {
    if (this._importedWorldSpace || !this.worldSpace) return;
    for (const c of this.worldSpace.colliders.values()) {
      if (!c.tags.includes('solid')) continue;
      this.addStaticAABB(c.id, c.min, c.max, {
        category: c.type,
        tags: [...c.tags],
        material: PHYSICS_MATERIALS.WALL,
        cameraBlocks: true
      });
    }
    this._importedWorldSpace = true;
  }

  queryNearbyStatic(minX, maxX, minZ, maxZ) {
    if (!this._importedWorldSpace && this.staticColliders.length === 0) {
      this.importWorldSpaceSolids();
    }
    return this._queryGrid(this.staticGrid, minX, maxX, minZ, maxZ, this._queryResults);
  }

  getGroundInfo(x, footY, z, maxStepHeight = 0.36, out = null) {
    let bestY = this.groundY;
    let bestMaterial = PHYSICS_MATERIALS.ASPHALT;
    let bestType = 'asphalt';
    const bestNormal = out ? out.normal : [0, 1, 0];
    bestNormal[0] = 0;
    bestNormal[1] = 1;
    bestNormal[2] = 0;

    const candidates = this._queryGrid(this.surfaceGrid, x - 0.5, x + 0.5, z - 0.5, z + 0.5, this._surfaceQueryResults);
    const reachY = footY + maxStepHeight;

    for (let i = 0; i < candidates.length; i++) {
      const s = candidates[i];
      if (x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) continue;
      let h = s.topY;
      let nx = 0, ny = 1, nz = 0;
      if (s.ramp) {
        const r = s.ramp;
        const coord = r.axis === 'x' ? x : z;
        const t = Math.max(0, Math.min(1, (coord - r.start) / (r.end - r.start || 1)));
        h = r.yStart + (r.yEnd - r.yStart) * t;
        const slope = (r.yEnd - r.yStart) / (r.end - r.start || 1);
        if (r.axis === 'x') {
          nx = -slope; ny = 1;
        } else {
          nz = -slope; ny = 1;
        }
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len; ny /= len; nz /= len;
      }
      if (h <= reachY && h >= bestY - 0.01) {
        bestY = h;
        bestMaterial = s.material;
        bestType = s.surfaceType;
        bestNormal[0] = nx;
        bestNormal[1] = ny;
        bestNormal[2] = nz;
      }
    }

    if (out) {
      out.height = bestY;
      out.material = bestMaterial;
      out.surfaceType = bestType;
      return out;
    }

    return {
      height: bestY,
      material: bestMaterial,
      surfaceType: bestType,
      normal: bestNormal
    };
  }

  _capsuleVsCollider(px, footY, pz, radius, height, col, allowStepUp, maxStepHeight) {
    if (!col || col.disabled) return null;
    const yBottom = footY;
    const yTop = footY + height;
    if (yTop <= col.min[1] || yBottom >= col.max[1]) return null;

    // Step-up check: if obstacle top is low enough above footY, don't block horizontally as wall
    if (allowStepUp && !col.noStepUp && col.max[1] - footY <= maxStepHeight && col.max[1] - footY >= -0.02) {
      return null;
    }

    if (col.kind === SHAPE_TYPES.CAPSULE) {
      const dx = px - col.x;
      const dz = pz - col.z;
      const distSq = dx * dx + dz * dz;
      const minDist = radius + col.radius;
      if (distSq >= minDist * minDist) return null;
      const dist = Math.sqrt(distSq);
      const nx = dist > 1e-6 ? dx / dist : 1;
      const nz = dist > 1e-6 ? dz / dist : 0;
      return { nx, ny: 0, nz, depth: minDist - dist, collider: col };
    }

    if (col.kind === SHAPE_TYPES.OBB) {
      const c = col.cos, s = col.sin;
      const rx = px - col.center[0];
      const rz = pz - col.center[2];
      const lx = rx * c - rz * s;
      const lz = rx * s + rz * c;
      const he = col.halfExtents;
      const segY0 = yBottom + radius;
      const segY1 = yTop - radius;
      const d2 = closestPointsSegmentAABB(
        lx, segY0, lz,
        lx, Math.max(segY0, segY1), lz,
        [-he[0], col.center[1] - he[1], -he[2]],
        [he[0], col.center[1] + he[1], he[2]],
        this._segOut,
        this._boxOut
      );
      if (d2 >= radius * radius) return null;
      const lnx = this._segOut[0] - this._boxOut[0];
      const lny = this._segOut[1] - this._boxOut[1];
      const lnz = this._segOut[2] - this._boxOut[2];
      const len = Math.hypot(lnx, lny, lnz);
      let nx, ny, nz, depth;
      if (len > 1e-6) {
        const inv = 1 / len;
        const ux = lnx * inv, uy = lny * inv, uz = lnz * inv;
        nx = ux * c + uz * s;
        ny = uy;
        nz = -ux * s + uz * c;
        depth = radius - len;
      } else {
        // Fallback push along closest horizontal face in local space
        const dx0 = he[0] - Math.abs(lx);
        const dz0 = he[2] - Math.abs(lz);
        const ux = dx0 <= dz0 ? Math.sign(lx || 1) : 0;
        const uz = dx0 <= dz0 ? 0 : Math.sign(lz || 1);
        nx = ux * c + uz * s;
        ny = 0;
        nz = -ux * s + uz * c;
        depth = radius + Math.min(dx0, dz0);
      }
      return { nx, ny, nz, depth, collider: col };
    }

    // Standard AABB vs vertical capsule
    const segY0 = yBottom + radius;
    const segY1 = Math.max(segY0, yTop - radius);
    const d2 = closestPointsSegmentAABB(
      px, segY0, pz,
      px, segY1, pz,
      col.min,
      col.max,
      this._segOut,
      this._boxOut
    );
    if (d2 >= radius * radius) return null;
    const dx = this._segOut[0] - this._boxOut[0];
    const dy = this._segOut[1] - this._boxOut[1];
    const dz = this._segOut[2] - this._boxOut[2];
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-6) {
      return {
        nx: dx / len,
        ny: dy / len,
        nz: dz / len,
        depth: radius - len,
        collider: col
      };
    }
    // Deep center fallback: push out along minimum XZ penetration
    const penLeft = px - col.min[0];
    const penRight = col.max[0] - px;
    const penFront = pz - col.min[2];
    const penBack = col.max[2] - pz;
    const minPen = Math.min(penLeft, penRight, penFront, penBack);
    if (minPen === penLeft) return { nx: -1, ny: 0, nz: 0, depth: radius + penLeft, collider: col };
    if (minPen === penRight) return { nx: 1, ny: 0, nz: 0, depth: radius + penRight, collider: col };
    if (minPen === penFront) return { nx: 0, ny: 0, nz: -1, depth: radius + penFront, collider: col };
    return { nx: 0, ny: 0, nz: 1, depth: radius + penBack, collider: col };
  }

  resolveCapsuleWorld(position, velocity, capsuleShape, dt, options = {}) {
    const radius = capsuleShape?.radius ?? 0.34;
    const height = capsuleShape?.height ?? 1.78;
    const maxStepHeight = options.maxStepHeight ?? 0.36;
    const wasGrounded = Boolean(options.wasGrounded);

    // Capsule position stores center of character's feet-to-head capsule OR feet position?
    // Convention: PhysicsBody.position is capsule CENTER [x, footY + height/2, z]
    const halfH = height * 0.5;
    let px = position[0] + velocity[0] * dt;
    let footY = (position[1] - halfH) + velocity[1] * dt;
    let pz = position[2] + velocity[2] * dt;

    // World bounds containment
    const wb = WORLD_CONFIG.worldBounds;
    const margin = radius + 4;
    if (px < wb.minX + margin) { px = wb.minX + margin; if (velocity[0] < 0) velocity[0] = 0; }
    if (px > wb.maxX - margin) { px = wb.maxX - margin; if (velocity[0] > 0) velocity[0] = 0; }
    if (pz < wb.minZ + margin) { pz = wb.minZ + margin; if (velocity[2] < 0) velocity[2] = 0; }
    if (pz > wb.maxZ - margin) { pz = wb.maxZ - margin; if (velocity[2] > 0) velocity[2] = 0; }

    // 1. Broadphase query + iterative capsule depenetration (4 passes prevent corner snagging)
    const queryPad = radius + 0.6;
    const nearby = this.queryNearbyStatic(px - queryPad, px + queryPad, pz - queryPad, pz + queryPad);
    const contacts = [];
    let roofBlocked = false;

    for (let iter = 0; iter < 4; iter++) {
      let pushed = false;
      for (let i = 0; i < nearby.length; i++) {
        const hit = this._capsuleVsCollider(
          px,
          footY,
          pz,
          radius,
          height,
          nearby[i],
          wasGrounded || velocity[1] <= 0.5,
          maxStepHeight
        );
        if (!hit || hit.depth <= 1e-5) continue;

        // If hit primarily from below (head hitting ceiling/overhang), clamp vertical upward
        if (hit.ny < -0.55) {
          footY += hit.ny * hit.depth;
          if (velocity[1] > 0) velocity[1] = 0;
          roofBlocked = true;
          pushed = true;
        } else if (hit.ny > 0.65) {
          // Standing on top of a solid collider box (e.g., plinth / step / wall top)
          footY += hit.ny * hit.depth;
          if (velocity[1] < 0) velocity[1] = 0;
          pushed = true;
        } else {
          // Horizontal wall slide (cancel inward normal velocity component)
          const hLen = Math.hypot(hit.nx, hit.nz) || 1;
          const hnx = hit.nx / hLen;
          const hnz = hit.nz / hLen;
          px += hnx * hit.depth;
          pz += hnz * hit.depth;
          const vn = velocity[0] * hnx + velocity[2] * hnz;
          if (vn < 0) {
            velocity[0] -= hnx * vn;
            velocity[2] -= hnz * vn;
          }
          pushed = true;
        }
        if (iter === 0) contacts.push(hit);
      }
      if (!pushed) break;
    }

    // 2. Ground surface resolution + step-up over curbs/sidewalks/plinths
    const groundInfo = this.getGroundInfo(
      px,
      footY,
      pz,
      wasGrounded ? maxStepHeight : 0.16,
      this._groundScratch
    );
    let groundTopY = groundInfo.height;
    let groundMaterial = groundInfo.material;
    const groundNormal = [groundInfo.normal[0], groundInfo.normal[1], groundInfo.normal[2]];

    // Also allow standing cleanly on top of solid static colliders below feet
    for (let i = 0; i < nearby.length; i++) {
      const col = nearby[i];
      if (!col || col.disabled || col.noStepUp) continue;
      if (px + radius * 0.6 < col.min[0] || px - radius * 0.6 > col.max[0]) continue;
      if (pz + radius * 0.6 < col.min[2] || pz - radius * 0.6 > col.max[2]) continue;
      const top = col.max[1];
      const stepReach = wasGrounded ? footY + maxStepHeight : footY + 0.08;
      if (top <= stepReach && top > groundTopY) {
        groundTopY = top;
        groundMaterial = col.material ?? PHYSICS_MATERIALS.CONCRETE;
        groundNormal[0] = 0;
        groundNormal[1] = 1;
        groundNormal[2] = 0;
      }
    }

    let grounded = false;
    let steppedUp = false;
    const snapTolerance = wasGrounded && velocity[1] <= 0.1 ? 0.18 : 0.025;
    if (footY <= groundTopY + snapTolerance && velocity[1] <= 0.5) {
      if (groundTopY > footY + 0.01) steppedUp = true;
      footY = groundTopY;
      if (velocity[1] < 0) velocity[1] = 0;
      grounded = true;
    }

    return {
      position: [px, footY + halfH, pz],
      velocity,
      grounded,
      groundNormal,
      groundMaterial,
      surfaceType: groundInfo.surfaceType,
      steppedUp,
      roofBlocked,
      contacts
    };
  }

  raycast(origin, dir, maxDist = 20, options = {}) {
    const ox = origin[0], oy = origin[1], oz = origin[2];
    const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / len, dy = dir[1] / len, dz = dir[2] / len;
    const ex = ox + dx * maxDist;
    const ez = oz + dz * maxDist;

    const minX = Math.min(ox, ex) - 0.5;
    const maxX = Math.max(ox, ex) + 0.5;
    const minZ = Math.min(oz, ez) - 0.5;
    const maxZ = Math.max(oz, ez) + 0.5;

    const candidates = this.queryNearbyStatic(minX, maxX, minZ, maxZ);
    const cameraOnly = Boolean(options.cameraOnly);

    let bestHit = null;
    let bestT = maxDist;

    for (let i = 0; i < candidates.length; i++) {
      const col = candidates[i];
      if (!col || col.disabled) continue;
      if (cameraOnly && !col.cameraBlocks) continue;
      let hit = null;
      if (col.kind === SHAPE_TYPES.AABB) {
        hit = intersectRayAABB(ox, oy, oz, dx, dy, dz, col.min, col.max, bestT);
      } else if (col.kind === SHAPE_TYPES.OBB) {
        hit = intersectRayOBB(ox, oy, oz, dx, dy, dz, col, bestT);
      }
      if (hit && hit.t >= 0 && hit.t < bestT) {
        bestT = hit.t;
        bestHit = {
          distance: hit.t,
          point: [ox + dx * hit.t, oy + dy * hit.t, oz + dz * hit.t],
          normal: hit.normal,
          collider: col
        };
      }
    }
    return bestHit;
  }

  // Legacy helpers preserved for backward compatibility
  addDynamic(id, position, size, options = {}) {
    this.dynamic.set(id, {
      id,
      position: [...position],
      size: [...size],
      velocity: [0, 0, 0],
      friction: options.friction ?? 6.5,
      grounded: position[1] <= this.groundY + size[1] / 2 + 0.01
    });
  }

  removeDynamic(id) {
    this.dynamic.delete(id);
  }

  updateDynamic(id, delta, acceleration = [0, 0, 0]) {
    const body = this.dynamic.get(id);
    if (!body || delta <= 0) return false;
    const dt = Math.min(delta, 0.05);
    body.velocity[0] += acceleration[0] * dt;
    body.velocity[1] += (acceleration[1] + this.gravity) * dt;
    body.velocity[2] += acceleration[2] * dt;
    const res = this.resolveCapsuleWorld(
      body.position,
      body.velocity,
      { radius: Math.max(body.size[0], body.size[2]) * 0.5, height: body.size[1] },
      dt,
      { wasGrounded: body.grounded }
    );
    body.position = res.position;
    body.velocity = res.velocity;
    body.grounded = res.grounded;
    return res.contacts.length === 0;
  }
}
