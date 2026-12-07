export const SHAPE_TYPES = Object.freeze({
  AABB: 'aabb',
  OBB: 'obb',
  CAPSULE: 'capsule',
  PLANE: 'plane',
  SEGMENT: 'segment',
  COMPOUND: 'compound'
});

export function createAABBShape(min, max) {
  return {
    kind: SHAPE_TYPES.AABB,
    min: [min[0], min[1], min[2]],
    max: [max[0], max[1], max[2]]
  };
}

export function createOBBShape(center, halfExtents, rotationY = 0) {
  return {
    kind: SHAPE_TYPES.OBB,
    center: [center[0], center[1], center[2]],
    halfExtents: [halfExtents[0], halfExtents[1], halfExtents[2]],
    rotationY,
    cos: Math.cos(rotationY),
    sin: Math.sin(rotationY)
  };
}

export function createCapsuleShape(radius = 0.34, height = 1.78) {
  const halfCore = Math.max(0.05, height * 0.5 - radius);
  return {
    kind: SHAPE_TYPES.CAPSULE,
    radius,
    height,
    halfCore
  };
}

export function createPlaneShape(normal = [0, 1, 0], constant = 0) {
  const len = Math.hypot(normal[0], normal[1], normal[2]) || 1;
  return {
    kind: SHAPE_TYPES.PLANE,
    normal: [normal[0] / len, normal[1] / len, normal[2] / len],
    constant
  };
}

export function createSegmentShape(a, b, radius = 0) {
  return {
    kind: SHAPE_TYPES.SEGMENT,
    a: [a[0], a[1], a[2]],
    b: [b[0], b[1], b[2]],
    radius
  };
}

export function createCompoundShape(children = []) {
  return {
    kind: SHAPE_TYPES.COMPOUND,
    children
  };
}

export function clampPointToAABB(px, py, pz, min, max, out) {
  out[0] = px < min[0] ? min[0] : (px > max[0] ? max[0] : px);
  out[1] = py < min[1] ? min[1] : (py > max[1] ? max[1] : py);
  out[2] = pz < min[2] ? min[2] : (pz > max[2] ? max[2] : pz);
  return out;
}

export function closestPointsSegmentAABB(ax, ay, az, bx, by, bz, min, max, outSeg, outBox) {
  // Sample candidate points along vertical/general capsule core against AABB for exact closest pair
  let bestDistSq = Infinity;
  const steps = 4;
  const tmpBox = [0, 0, 0];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const sx = ax + (bx - ax) * t;
    const sy = ay + (by - ay) * t;
    const sz = az + (bz - az) * t;
    clampPointToAABB(sx, sy, sz, min, max, tmpBox);
    const dx = sx - tmpBox[0];
    const dy = sy - tmpBox[1];
    const dz = sz - tmpBox[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      outSeg[0] = sx; outSeg[1] = sy; outSeg[2] = sz;
      outBox[0] = tmpBox[0]; outBox[1] = tmpBox[1]; outBox[2] = tmpBox[2];
    }
  }
  // Also project box center height onto segment when segment is vertical (gives exact flat wall contact)
  const segDx = bx - ax, segDy = by - ay, segDz = bz - az;
  const segLenSq = segDx * segDx + segDy * segDy + segDz * segDz;
  if (segLenSq > 1e-8) {
    clampPointToAABB((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5, min, max, tmpBox);
    const t = Math.max(0, Math.min(1, ((tmpBox[0] - ax) * segDx + (tmpBox[1] - ay) * segDy + (tmpBox[2] - az) * segDz) / segLenSq));
    const sx = ax + segDx * t;
    const sy = ay + segDy * t;
    const sz = az + segDz * t;
    clampPointToAABB(sx, sy, sz, min, max, tmpBox);
    const dx = sx - tmpBox[0];
    const dy = sy - tmpBox[1];
    const dz = sz - tmpBox[2];
    const d2 = dx * dx + dy * dy + dz * dz;
    if (d2 < bestDistSq) {
      bestDistSq = d2;
      outSeg[0] = sx; outSeg[1] = sy; outSeg[2] = sz;
      outBox[0] = tmpBox[0]; outBox[1] = tmpBox[1]; outBox[2] = tmpBox[2];
    }
  }
  return bestDistSq;
}

export function intersectRayAABB(ox, oy, oz, dx, dy, dz, min, max, maxDist) {
  let tmin = 0;
  let tmax = maxDist;
  const dirs = [dx, dy, dz];
  const orig = [ox, oy, oz];
  let hitNormal = [0, 0, 0];

  for (let axis = 0; axis < 3; axis++) {
    const d = dirs[axis];
    const o = orig[axis];
    if (Math.abs(d) < 1e-8) {
      if (o < min[axis] || o > max[axis]) return null;
    } else {
      const invD = 1 / d;
      let t1 = (min[axis] - o) * invD;
      let t2 = (max[axis] - o) * invD;
      let nSign = -1;
      if (t1 > t2) {
        const tmp = t1; t1 = t2; t2 = tmp;
        nSign = 1;
      }
      if (t1 > tmin) {
        tmin = t1;
        hitNormal = [0, 0, 0];
        hitNormal[axis] = nSign;
      }
      if (t2 < tmax) tmax = t2;
      if (tmin > tmax) return null;
    }
  }
  return { t: tmin, normal: hitNormal };
}

export function intersectRayOBB(ox, oy, oz, dx, dy, dz, obb, maxDist) {
  const c = obb.cos, s = obb.sin;
  const rx = ox - obb.center[0];
  const ry = oy - obb.center[1];
  const rz = oz - obb.center[2];
  // World -> Local around Y
  const lox = rx * c - rz * s;
  const loz = rx * s + rz * c;
  const ldx = dx * c - dz * s;
  const ldz = dx * s + dz * c;
  const he = obb.halfExtents;
  const hit = intersectRayAABB(
    lox, ry, loz,
    ldx, dy, ldz,
    [-he[0], -he[1], -he[2]],
    [he[0], he[1], he[2]],
    maxDist
  );
  if (!hit) return null;
  const n = hit.normal;
  return {
    t: hit.t,
    normal: [n[0] * c + n[2] * s, n[1], -n[0] * s + n[2] * c]
  };
}
