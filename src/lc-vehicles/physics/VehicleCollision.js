import { WORLD_CONFIG } from '../../world/talatona-vila-nobre/WorldConfig.js';
import { SHAPE_TYPES, closestPointsSegmentAABB } from '../../systems/physics/CollisionShapes.js';

const _segOut = [0, 0, 0];
const _boxOut = [0, 0, 0];

/**
 * Oriented Bounding Box (OBB) Collision Resolution for LC-VEHICLES:
 * - Resolves vehicle chassis collisions against city buildings, walls, poles & world bounds
 * - Skips low curbs/steps (< 0.24 m above ground) so tires climb naturally via SuspensionSystem
 * - Resolves walking player capsule against the solid vehicle exterior when on foot
 */
export class VehicleCollision {
  static resolveStaticWorld(state, halfExtents, collisionSystem) {
    const px = state.position[0];
    const py = state.position[1];
    const pz = state.position[2];

    const wb = WORLD_CONFIG.worldBounds;
    const margin = Math.max(halfExtents[0], halfExtents[2]) + 3.0;
    if (px < wb.minX + margin) { state.position[0] = wb.minX + margin; if (state.velocity[0] < 0) state.velocity[0] = 0; }
    if (px > wb.maxX - margin) { state.position[0] = wb.maxX - margin; if (state.velocity[0] > 0) state.velocity[0] = 0; }
    if (pz < wb.minZ + margin) { state.position[2] = wb.minZ + margin; if (state.velocity[2] < 0) state.velocity[2] = 0; }
    if (pz > wb.maxZ - margin) { state.position[2] = wb.maxZ - margin; if (state.velocity[2] > 0) state.velocity[2] = 0; }

    const cy = Math.cos(state.yaw);
    const sy = Math.sin(state.yaw);
    const hx = halfExtents[0];
    const hz = halfExtents[2];

    // Broadphase bounding sphere radius around vehicle footprint
    const broadR = Math.hypot(hx, hz) + 0.5;
    const nearby = collisionSystem.queryNearbyStatic(
      state.position[0] - broadR,
      state.position[0] + broadR,
      state.position[2] - broadR,
      state.position[2] + broadR
    );

    const chassisBottomY = py + 0.38; // allow SUV clearance & tires to climb curbs/ramps/thresholds <= 0.38m
    const propBlockBottomY = py + 0.24; // non-climbable solid props (bollards, signals, hydrants) remain solid
    const chassisTopY = py + halfExtents[1] * 2.0;

    let hitCount = 0;
    for (let iter = 0; iter < 3; iter++) {
      let resolved = false;
      for (let i = 0; i < nearby.length; i++) {
        const col = nearby[i];
        if (!col || col.disabled) continue;
        const minClearY = col.noStepUp ? propBlockBottomY : chassisBottomY;
        // Ignore low ground curbs, aprons & ramps; suspension probes handle them
        if (col.max[1] <= minClearY || col.min[1] >= chassisTopY) continue;

        const push = VehicleCollision._testOBBVsCollider(
          state.position[0],
          state.position[2],
          hx,
          hz,
          cy,
          sy,
          col
        );
        if (!push || push.depth <= 1e-4) continue;

        state.position[0] += push.nx * push.depth;
        state.position[2] += push.nz * push.depth;

        const vn = state.velocity[0] * push.nx + state.velocity[2] * push.nz;
        if (vn < 0) {
          // Restitution bounce off solid obstacles + scrub tangential friction slightly
          state.velocity[0] -= push.nx * vn * 1.15;
          state.velocity[2] -= push.nz * vn * 1.15;
          state.velocity[0] *= 0.92;
          state.velocity[2] *= 0.92;
          state.yawRate *= 0.75;
        }
        resolved = true;
        if (iter === 0) hitCount++;
      }
      if (!resolved) break;
    }

    return hitCount;
  }

  static _testOBBVsCollider(cx, cz, hx, hz, cosY, sinY, col) {
    // Broad circle/AABB separation test in OBB local frame
    let targetCx, targetCz, targetRx, targetRz;
    if (col.kind === SHAPE_TYPES.CAPSULE) {
      targetCx = col.x;
      targetCz = col.z;
      targetRx = col.radius;
      targetRz = col.radius;
    } else {
      targetCx = (col.min[0] + col.max[0]) * 0.5;
      targetCz = (col.min[2] + col.max[2]) * 0.5;
      targetRx = (col.max[0] - col.min[0]) * 0.5;
      targetRz = (col.max[2] - col.min[2]) * 0.5;
    }

    const dx = targetCx - cx;
    const dz = targetCz - cz;

    // Transform offset from vehicle center to collider center into vehicle-local coordinates:
    // local X = dx*cosY - dz*sinY; local Z = dx*sinY + dz*cosY
    const lx = dx * cosY - dz * sinY;
    const lz = dx * sinY + dz * cosY;

    // Approximate collider projected half-extents in vehicle local space (for OBB/AABB)
    const projX = col.kind === SHAPE_TYPES.CAPSULE
      ? targetRx
      : (targetRx * Math.abs(cosY) + targetRz * Math.abs(sinY));
    const projZ = col.kind === SHAPE_TYPES.CAPSULE
      ? targetRz
      : (targetRx * Math.abs(sinY) + targetRz * Math.abs(cosY));

    // Clamp closest point on vehicle OBB [-hx..hx, -hz..hz] to collider local center
    const clampedX = Math.max(-hx, Math.min(hx, lx));
    const clampedZ = Math.max(-hz, Math.min(hz, lz));

    const sepX = lx - clampedX;
    const sepZ = lz - clampedZ;

    if (col.kind === SHAPE_TYPES.CAPSULE) {
      const distSq = sepX * sepX + sepZ * sepZ;
      const r = col.radius;
      if (distSq >= r * r) return null;
      const dist = Math.sqrt(distSq);
      let lnx, lnz, depth;
      if (dist > 1e-5) {
        // Push vehicle AWAY from capsule (-sep direction)
        lnx = -sepX / dist;
        lnz = -sepZ / dist;
        depth = r - dist;
      } else {
        const pxPen = hx - Math.abs(lx) + r;
        const pzPen = hz - Math.abs(lz) + r;
        if (pxPen < pzPen) {
          lnx = lx > 0 ? -1 : 1; lnz = 0; depth = pxPen;
        } else {
          lnx = 0; lnz = lz > 0 ? -1 : 1; depth = pzPen;
        }
      }
      return {
        nx: lnx * cosY + lnz * sinY,
        nz: -lnx * sinY + lnz * cosY,
        depth
      };
    }

    // Standard box-vs-box SAT overlap on vehicle local axes
    const penX = hx + projX - Math.abs(lx);
    const penZ = hz + projZ - Math.abs(lz);
    if (penX <= 0 || penZ <= 0) return null;

    // Also test world X & Z axes so diagonal corners don't snag excessively
    const wxExt = hx * Math.abs(cosY) + hz * Math.abs(sinY);
    const wzExt = hx * Math.abs(sinY) + hz * Math.abs(cosY);
    const wPenX = wxExt + targetRx - Math.abs(dx);
    const wPenZ = wzExt + targetRz - Math.abs(dz);
    if (wPenX <= 0 || wPenZ <= 0) return null;

    // Pick smallest separating axis across local & world frames
    const minLocal = Math.min(penX, penZ);
    const minWorld = Math.min(wPenX, wPenZ);

    if (minWorld <= minLocal) {
      if (wPenX < wPenZ) {
        return { nx: dx > 0 ? -1 : 1, nz: 0, depth: wPenX };
      }
      return { nx: 0, nz: dz > 0 ? -1 : 1, depth: wPenZ };
    }

    let lnx = 0, lnz = 0, depth = 0;
    if (penX < penZ) {
      lnx = lx > 0 ? -1 : 1;
      depth = penX;
    } else {
      lnz = lz > 0 ? -1 : 1;
      depth = penZ;
    }
    return {
      nx: lnx * cosY + lnz * sinY,
      nz: -lnx * sinY + lnz * cosY,
      depth
    };
  }

  /**
   * Keeps the walking player capsule solid against the parked/moving SUV exterior.
   */
  static resolvePlayerOutsideOBB(playerBody, vehicleState, halfExtents) {
    if (!playerBody) return false;
    const pr = playerBody.shape?.radius ?? 0.34;
    const ph = playerBody.shape?.height ?? 1.78;
    const pHalfH = ph * 0.5;
    const pFootY = playerBody.position[1] - pHalfH;
    const pTopY = pFootY + ph;

    const vMinY = vehicleState.position[1] + 0.12;
    const vMaxY = vehicleState.position[1] + halfExtents[1] * 2.0 + 0.12;
    if (pTopY <= vMinY || pFootY >= vMaxY) return false;

    const cy = Math.cos(vehicleState.yaw);
    const sy = Math.sin(vehicleState.yaw);
    const dx = playerBody.position[0] - vehicleState.position[0];
    const dz = playerBody.position[2] - vehicleState.position[2];

    const lx = dx * cy - dz * sy;
    const lz = dx * sy + dz * cy;

    const d2 = closestPointsSegmentAABB(
      lx, pFootY + pr, lz,
      lx, Math.max(pFootY + pr, pTopY - pr), lz,
      [-halfExtents[0], vMinY, -halfExtents[2]],
      [halfExtents[0], vMaxY, halfExtents[2]],
      _segOut,
      _boxOut
    );

    if (d2 >= pr * pr) return false;

    const ex = _segOut[0] - _boxOut[0];
    const ez = _segOut[2] - _boxOut[2];
    const dist = Math.hypot(ex, ez);
    let lnx = 0, lnz = 0, depth = 0;

    if (dist > 1e-5) {
      lnx = ex / dist;
      lnz = ez / dist;
      depth = pr - dist;
    } else {
      const penX = halfExtents[0] - Math.abs(lx) + pr;
      const penZ = halfExtents[2] - Math.abs(lz) + pr;
      if (penX < penZ) {
        lnx = lx >= 0 ? 1 : -1;
        depth = penX;
      } else {
        lnz = lz >= 0 ? 1 : -1;
        depth = penZ;
      }
    }

    const wnx = lnx * cy + lnz * sy;
    const wnz = -lnx * sy + lnz * cy;
    playerBody.position[0] += wnx * depth;
    playerBody.position[2] += wnz * depth;

    const vn = playerBody.velocity[0] * wnx + playerBody.velocity[2] * wnz;
    if (vn < 0) {
      playerBody.velocity[0] -= wnx * vn;
      playerBody.velocity[2] -= wnz * vn;
    }
    return true;
  }
}
