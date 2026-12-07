import { BONE_INDEX_BY_NAME } from '../skeleton/skeletonSpec.js';
import { BufferAttr, CharBufferGeometry, mergeGeometries } from './geometryPrimitives.js';

export function normalizeWeights(weights) {
  const sorted = weights
    .map(([name, w]) => [BONE_INDEX_BY_NAME[name] ?? 0, Math.max(0, w)])
    .filter(([, w]) => w > 0.0001)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

  const sum = sorted.reduce((acc, [, w]) => acc + w, 0);
  if (sum <= 0.0001) {
    return { indices: [0, 0, 0, 0], values: [1, 0, 0, 0] };
  }
  const indices = [0, 0, 0, 0];
  const values = [0, 0, 0, 0];
  for (let i = 0; i < sorted.length; i++) {
    indices[i] = sorted[i][0];
    values[i] = sorted[i][1] / sum;
  }
  return { indices, values };
}

export function buildLoftGeometry(rings, capBottom = false, capTop = false) {
  const numRings = rings.length;
  const segs = rings[0].points.length;

  const positions = [];
  const uvs = [];
  const skinIndices = [];
  const skinWeights = [];
  const indices = [];

  for (let r = 0; r < numRings; r++) {
    const ring = rings[r];
    const nw = normalizeWeights(ring.weights);
    for (let s = 0; s <= segs; s++) {
      const p = ring.points[s % segs];
      positions.push(p.x, p.y, p.z);
      uvs.push(s / segs, ring.vCoord);
      skinIndices.push(nw.indices[0], nw.indices[1], nw.indices[2], nw.indices[3]);
      skinWeights.push(nw.values[0], nw.values[1], nw.values[2], nw.values[3]);
    }
  }

  const stride = segs + 1;
  for (let r = 0; r < numRings - 1; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * stride + s;
      const b = r * stride + (s + 1);
      const c = (r + 1) * stride + (s + 1);
      const d = (r + 1) * stride + s;
      indices.push(a, b, c, a, c, d);
    }
  }

  if (capBottom) {
    const bot = rings[0];
    let cx = 0, cy = 0, cz = 0;
    for (const p of bot.points) { cx += p.x; cy += p.y; cz += p.z; }
    cx /= segs; cy /= segs; cz /= segs;
    const nw = normalizeWeights(bot.weights);
    const centerIdx = positions.length / 3;
    positions.push(cx, cy, cz);
    uvs.push(0.5, bot.vCoord);
    skinIndices.push(...nw.indices);
    skinWeights.push(...nw.values);
    for (let s = 0; s < segs; s++) {
      indices.push(centerIdx, s + 1, s);
    }
  }

  if (capTop) {
    const top = rings[numRings - 1];
    let cx = 0, cy = 0, cz = 0;
    for (const p of top.points) { cx += p.x; cy += p.y; cz += p.z; }
    cx /= segs; cy /= segs; cz /= segs;
    const nw = normalizeWeights(top.weights);
    const centerIdx = positions.length / 3;
    positions.push(cx, cy, cz);
    uvs.push(0.5, top.vCoord);
    skinIndices.push(...nw.indices);
    skinWeights.push(...nw.values);
    const base = (numRings - 1) * stride;
    for (let s = 0; s < segs; s++) {
      indices.push(centerIdx, base + s, base + s + 1);
    }
  }

  const geo = new CharBufferGeometry();
  geo.setAttribute('position', new BufferAttr(new Float32Array(positions), 3));
  geo.setAttribute('uv', new BufferAttr(new Float32Array(uvs), 2));
  geo.setAttribute('skinIndex', new BufferAttr(new Uint16Array(skinIndices), 4));
  geo.setAttribute('skinWeight', new BufferAttr(new Float32Array(skinWeights), 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Weld shading normals across UV wrap seam (s=0 and s=segs)
  const normAttr = geo.attributes.normal;
  for (let r = 0; r < numRings; r++) {
    const i0 = r * stride;
    const i1 = r * stride + segs;
    const nx = normAttr.getX(i0) + normAttr.getX(i1);
    const ny = normAttr.getY(i0) + normAttr.getY(i1);
    const nz = normAttr.getZ(i0) + normAttr.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(i0, nx / len, ny / len, nz / len);
    normAttr.setXYZ(i1, nx / len, ny / len, nz / len);
  }

  return geo;
}

export function attachStaticGeometryToBone(geo, boneName) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const count = g.attributes.position.count;
  const bIdx = BONE_INDEX_BY_NAME[boneName] ?? 0;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    skinIndices[i * 4] = bIdx;
    skinWeights[i * 4] = 1.0;
  }
  g.setAttribute('skinIndex', new BufferAttr(skinIndices, 4));
  g.setAttribute('skinWeight', new BufferAttr(skinWeights, 4));
  if (!g.attributes.uv) {
    g.setAttribute('uv', new BufferAttr(new Float32Array(count * 2), 2));
  }
  g.deleteAttribute('tangent');
  return g;
}

export function mergeCompatibleGeometries(parts) {
  const normalized = parts.map((p) => {
    const g = p.index ? p.toNonIndexed() : p.clone();
    g.deleteAttribute('tangent');
    if (!g.attributes.uv) {
      g.setAttribute('uv', new BufferAttr(new Float32Array(g.attributes.position.count * 2), 2));
    }
    return g;
  });
  const merged = mergeGeometries(normalized);
  for (const g of normalized) g.dispose();
  return merged;
}

export function makeXZRing(segs, cx, cy, cz, rx, rz, modulate) {
  const pts = [];
  for (let s = 0; s < segs; s++) {
    const theta = Math.PI + (s / segs) * Math.PI * 2;
    let x = cx + Math.sin(theta) * rx;
    let y = cy;
    let z = cz + Math.cos(theta) * rz;
    if (modulate) {
      const [dx, dy, dz] = modulate(theta, x, z);
      x += dx;
      y += dy;
      z += dz;
    }
    pts.push({ x, y, z });
  }
  return pts;
}
