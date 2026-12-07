import { clamp, Matrix4, Vector3 } from './math3dChar.js';

/**
 * Lightweight zero-Three.js BufferAttribute & CharBufferGeometry implementation
 * supporting indexed/non-indexed meshes, skinning weights, vertex colors,
 * transforms, normal calculation, and geometry merging.
 */
export class BufferAttr {
  constructor(array, itemSize) {
    this.array = array;
    this.itemSize = itemSize;
    this.count = Math.floor(array.length / itemSize);
  }
  getX(i) { return this.array[i * this.itemSize]; }
  getY(i) { return this.array[i * this.itemSize + 1]; }
  getZ(i) { return this.array[i * this.itemSize + 2]; }
  setX(i, v) { this.array[i * this.itemSize] = v; }
  setY(i, v) { this.array[i * this.itemSize + 1] = v; }
  setZ(i, v) { this.array[i * this.itemSize + 2] = v; }
  setXYZ(i, x, y, z) {
    const o = i * this.itemSize;
    this.array[o] = x;
    this.array[o + 1] = y;
    this.array[o + 2] = z;
  }
  setXY(i, x, y) {
    const o = i * this.itemSize;
    this.array[o] = x;
    this.array[o + 1] = y;
  }
  clone() {
    const Ctor = this.array.constructor;
    return new BufferAttr(new Ctor(this.array), this.itemSize);
  }
}

export class CharBufferGeometry {
  constructor() {
    this.attributes = {};
    this.index = null;
    this.boundingBox = null;
  }

  setAttribute(name, attr) {
    this.attributes[name] = attr;
    return this;
  }

  getAttribute(name) {
    return this.attributes[name] ?? null;
  }

  deleteAttribute(name) {
    delete this.attributes[name];
    return this;
  }

  setIndex(indices) {
    if (indices instanceof BufferAttr) {
      this.index = indices;
    } else if (Array.isArray(indices) || ArrayBuffer.isView(indices)) {
      const arr = indices.length > 65535 ? new Uint32Array(indices) : new Uint16Array(indices);
      this.index = new BufferAttr(arr, 1);
    } else {
      this.index = null;
    }
    return this;
  }

  clone() {
    const g = new CharBufferGeometry();
    for (const [k, attr] of Object.entries(this.attributes)) {
      g.attributes[k] = attr.clone();
    }
    if (this.index) g.index = this.index.clone();
    return g;
  }

  dispose() {
    this.attributes = {};
    this.index = null;
  }

  toNonIndexed() {
    if (!this.index) return this.clone();
    const idx = this.index.array;
    const outCount = idx.length;
    const g = new CharBufferGeometry();
    for (const [name, attr] of Object.entries(this.attributes)) {
      const itemSize = attr.itemSize;
      const Ctor = attr.array.constructor;
      const out = new Ctor(outCount * itemSize);
      const src = attr.array;
      for (let i = 0; i < outCount; i++) {
        const vi = idx[i] * itemSize;
        const oi = i * itemSize;
        for (let k = 0; k < itemSize; k++) {
          out[oi + k] = src[vi + k];
        }
      }
      g.setAttribute(name, new BufferAttr(out, itemSize));
    }
    return g;
  }

  computeVertexNormals() {
    const pos = this.attributes.position;
    if (!pos) return this;
    let norm = this.attributes.normal;
    if (!norm || norm.count !== pos.count) {
      norm = new BufferAttr(new Float32Array(pos.count * 3), 3);
      this.setAttribute('normal', norm);
    } else {
      norm.array.fill(0);
    }

    const p = pos.array;
    const n = norm.array;

    const accumTri = (a, b, c) => {
      const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
      const bx = p[b * 3], by = p[b * 3 + 1], bz = p[b * 3 + 2];
      const cx = p[c * 3], cy = p[c * 3 + 1], cz = p[c * 3 + 2];
      const abx = bx - ax, aby = by - ay, abz = bz - az;
      const acx = cx - ax, acy = cy - ay, acz = cz - az;
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      n[a * 3] += nx; n[a * 3 + 1] += ny; n[a * 3 + 2] += nz;
      n[b * 3] += nx; n[b * 3 + 1] += ny; n[b * 3 + 2] += nz;
      n[c * 3] += nx; n[c * 3 + 1] += ny; n[c * 3 + 2] += nz;
    };

    if (this.index) {
      const idx = this.index.array;
      for (let i = 0; i < idx.length; i += 3) {
        accumTri(idx[i], idx[i + 1], idx[i + 2]);
      }
    } else {
      for (let i = 0; i < pos.count; i += 3) {
        accumTri(i, i + 1, i + 2);
      }
    }

    for (let i = 0; i < pos.count; i++) {
      const o = i * 3;
      const len = Math.hypot(n[o], n[o + 1], n[o + 2]);
      if (len > 1e-8) {
        n[o] /= len; n[o + 1] /= len; n[o + 2] /= len;
      } else {
        n[o] = 0; n[o + 1] = 1; n[o + 2] = 0;
      }
    }
    return this;
  }

  computeBoundingBox() {
    const pos = this.attributes.position;
    if (!pos || pos.count === 0) {
      this.boundingBox = { min: new Vector3(), max: new Vector3() };
      return this.boundingBox;
    }
    const min = new Vector3(Infinity, Infinity, Infinity);
    const max = new Vector3(-Infinity, -Infinity, -Infinity);
    const a = pos.array;
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1], z = a[i + 2];
      if (x < min.x) min.x = x;
      if (y < min.y) min.y = y;
      if (z < min.z) min.z = z;
      if (x > max.x) max.x = x;
      if (y > max.y) max.y = y;
      if (z > max.z) max.z = z;
    }
    this.boundingBox = { min, max };
    return this.boundingBox;
  }

  applyMatrix4(m) {
    const pos = this.attributes.position;
    const e = m.elements;
    if (pos) {
      const a = pos.array;
      for (let i = 0; i < a.length; i += 3) {
        const x = a[i], y = a[i + 1], z = a[i + 2];
        a[i] = e[0] * x + e[4] * y + e[8] * z + e[12];
        a[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13];
        a[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
      }
    }
    const norm = this.attributes.normal;
    if (norm) {
      const sx2 = (e[0] * e[0] + e[1] * e[1] + e[2] * e[2]) || 1;
      const sy2 = (e[4] * e[4] + e[5] * e[5] + e[6] * e[6]) || 1;
      const sz2 = (e[8] * e[8] + e[9] * e[9] + e[10] * e[10]) || 1;
      const n0 = e[0] / sx2, n1 = e[1] / sx2, n2 = e[2] / sx2;
      const n4 = e[4] / sy2, n5 = e[5] / sy2, n6 = e[6] / sy2;
      const n8 = e[8] / sz2, n9 = e[9] / sz2, n10 = e[10] / sz2;
      const a = norm.array;
      for (let i = 0; i < a.length; i += 3) {
        const x = a[i], y = a[i + 1], z = a[i + 2];
        const nx = n0 * x + n4 * y + n8 * z;
        const ny = n1 * x + n5 * y + n9 * z;
        const nz = n2 * x + n6 * y + n10 * z;
        const len = Math.hypot(nx, ny, nz) || 1;
        a[i] = nx / len;
        a[i + 1] = ny / len;
        a[i + 2] = nz / len;
      }
    }
    return this;
  }

  scale(x, y, z) {
    return this.applyMatrix4(new Matrix4().makeScale(x, y, z));
  }

  translate(x, y, z) {
    return this.applyMatrix4(new Matrix4().makeTranslation(x, y, z));
  }

  rotateX(angle) {
    return this.applyMatrix4(new Matrix4().makeRotationX(angle));
  }

  rotateY(angle) {
    return this.applyMatrix4(new Matrix4().makeRotationY(angle));
  }

  rotateZ(angle) {
    return this.applyMatrix4(new Matrix4().makeRotationZ(angle));
  }
}

export function mergeGeometries(geometries) {
  if (!geometries.length) {
    return new CharBufferGeometry();
  }
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }

  const attrNames = Object.keys(nonIndexed[0].attributes);
  const out = new CharBufferGeometry();

  for (const name of attrNames) {
    const first = nonIndexed[0].attributes[name];
    if (!first) continue;
    const itemSize = first.itemSize;
    const Ctor = first.array.constructor;
    const merged = new Ctor(totalVerts * itemSize);
    let offset = 0;
    for (const g of nonIndexed) {
      const a = g.attributes[name];
      if (!a) {
        throw new Error(`mergeGeometries: attribute '${name}' missing on one of the parts.`);
      }
      merged.set(a.array, offset);
      offset += a.array.length;
    }
    out.setAttribute(name, new BufferAttr(merged, itemSize));
  }
  return out;
}

/**
 * Parametric SphereGeometry matching Three.js SphereGeometry winding, UVs, and partial phi/theta slicing.
 */
export function createSphereGeometry(
  radius = 1,
  widthSegments = 16,
  heightSegments = 12,
  phiStart = 0,
  phiLength = Math.PI * 2,
  thetaStart = 0,
  thetaLength = Math.PI
) {
  const ws = Math.max(3, Math.floor(widthSegments));
  const hs = Math.max(2, Math.floor(heightSegments));
  const thetaEnd = Math.min(thetaStart + thetaLength, Math.PI);

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const grid = [];
  let index = 0;

  for (let iy = 0; iy <= hs; iy++) {
    const row = [];
    const v = iy / hs;
    let uOffset = 0;
    if (iy === 0 && thetaStart === 0) uOffset = 0.5 / ws;
    else if (iy === hs && thetaEnd === Math.PI) uOffset = -0.5 / ws;

    for (let ix = 0; ix <= ws; ix++) {
      const u = ix / ws;
      const phi = phiStart + u * phiLength;
      const theta = thetaStart + v * thetaLength;

      const nx = -Math.cos(phi) * Math.sin(theta);
      const ny = Math.cos(theta);
      const nz = Math.sin(phi) * Math.sin(theta);

      positions.push(radius * nx, radius * ny, radius * nz);
      normals.push(nx, ny, nz);
      uvs.push(u + uOffset, 1 - v);
      row.push(index++);
    }
    grid.push(row);
  }

  for (let iy = 0; iy < hs; iy++) {
    for (let ix = 0; ix < ws; ix++) {
      const a = grid[iy][ix + 1];
      const b = grid[iy][ix];
      const c = grid[iy + 1][ix];
      const d = grid[iy + 1][ix + 1];
      if (iy !== 0 || thetaStart > 0) indices.push(a, b, d);
      if (iy !== hs - 1 || thetaEnd < Math.PI) indices.push(b, c, d);
    }
  }

  const geo = new CharBufferGeometry();
  geo.setAttribute('position', new BufferAttr(new Float32Array(positions), 3));
  geo.setAttribute('normal', new BufferAttr(new Float32Array(normals), 3));
  geo.setAttribute('uv', new BufferAttr(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * CylinderGeometry matching Three.js CylinderGeometry (Y-up [-height/2 .. +height/2]).
 */
export function createCylinderGeometry(
  radiusTop = 1,
  radiusBottom = 1,
  height = 1,
  radialSegments = 16,
  heightSegments = 1,
  openEnded = false
) {
  const rs = Math.max(3, Math.floor(radialSegments));
  const hs = Math.max(1, Math.floor(heightSegments));
  const halfH = height * 0.5;
  const slope = (radiusBottom - radiusTop) / height;

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const grid = [];
  let index = 0;

  for (let y = 0; y <= hs; y++) {
    const row = [];
    const v = y / hs;
    const radius = v * (radiusBottom - radiusTop) + radiusTop;
    const py = -v * height + halfH;
    for (let x = 0; x <= rs; x++) {
      const u = x / rs;
      const theta = u * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);
      positions.push(radius * sinT, py, radius * cosT);
      const nl = Math.hypot(sinT, slope, cosT) || 1;
      normals.push(sinT / nl, slope / nl, cosT / nl);
      uvs.push(u, 1 - v);
      row.push(index++);
    }
    grid.push(row);
  }

  for (let x = 0; x < rs; x++) {
    for (let y = 0; y < hs; y++) {
      const a = grid[y][x];
      const b = grid[y + 1][x];
      const c = grid[y + 1][x + 1];
      const d = grid[y][x + 1];
      indices.push(a, b, d, b, c, d);
    }
  }

  const addCap = (top) => {
    const r = top ? radiusTop : radiusBottom;
    if (r <= 0) return;
    const sign = top ? 1 : -1;
    const centerIdx = index;
    for (let x = 0; x < rs; x++) {
      positions.push(0, halfH * sign, 0);
      normals.push(0, sign, 0);
      uvs.push(0.5, 0.5);
      index++;
    }
    const rimStart = index;
    for (let x = 0; x <= rs; x++) {
      const theta = (x / rs) * Math.PI * 2;
      const s = Math.sin(theta);
      const c = Math.cos(theta);
      positions.push(r * s, halfH * sign, r * c);
      normals.push(0, sign, 0);
      uvs.push(s * 0.5 + 0.5, c * 0.5 * sign + 0.5);
      index++;
    }
    for (let x = 0; x < rs; x++) {
      const c = centerIdx + x;
      const i = rimStart + x;
      if (top) indices.push(i, i + 1, c);
      else indices.push(i + 1, i, c);
    }
  };

  if (!openEnded) {
    addCap(true);
    addCap(false);
  }

  const geo = new CharBufferGeometry();
  geo.setAttribute('position', new BufferAttr(new Float32Array(positions), 3));
  geo.setAttribute('normal', new BufferAttr(new Float32Array(normals), 3));
  geo.setAttribute('uv', new BufferAttr(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * TorusGeometry matching Three.js TorusGeometry (XY plane torus).
 */
export function createTorusGeometry(
  radius = 1,
  tube = 0.4,
  radialSegments = 12,
  tubularSegments = 24,
  arc = Math.PI * 2
) {
  const rs = Math.max(3, Math.floor(radialSegments));
  const ts = Math.max(3, Math.floor(tubularSegments));

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  for (let j = 0; j <= rs; j++) {
    for (let i = 0; i <= ts; i++) {
      const u = (i / ts) * arc;
      const v = (j / rs) * Math.PI * 2;
      const cx = radius * Math.cos(u);
      const cy = radius * Math.sin(u);
      const px = (radius + tube * Math.cos(v)) * Math.cos(u);
      const py = (radius + tube * Math.cos(v)) * Math.sin(u);
      const pz = tube * Math.sin(v);
      positions.push(px, py, pz);

      const nx = px - cx, ny = py - cy, nz = pz;
      const nl = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / nl, ny / nl, nz / nl);
      uvs.push(i / ts, j / rs);
    }
  }

  for (let j = 1; j <= rs; j++) {
    for (let i = 1; i <= ts; i++) {
      const a = (ts + 1) * j + i - 1;
      const b = (ts + 1) * (j - 1) + i - 1;
      const c = (ts + 1) * (j - 1) + i;
      const d = (ts + 1) * j + i;
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new CharBufferGeometry();
  geo.setAttribute('position', new BufferAttr(new Float32Array(positions), 3));
  geo.setAttribute('normal', new BufferAttr(new Float32Array(normals), 3));
  geo.setAttribute('uv', new BufferAttr(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * Segmented BoxGeometry matching Three.js BoxGeometry.
 */
export function createBoxGeometry(
  width = 1,
  height = 1,
  depth = 1,
  widthSegments = 1,
  heightSegments = 1,
  depthSegments = 1
) {
  const ws = Math.max(1, Math.floor(widthSegments));
  const hs = Math.max(1, Math.floor(heightSegments));
  const ds = Math.max(1, Math.floor(depthSegments));

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  let vertexOffset = 0;

  const buildPlane = (u, v, w, udir, vdir, pw, ph, pd, gridX, gridY) => {
    const segW = pw / gridX;
    const segH = ph / gridY;
    const halfW = pw * 0.5;
    const halfH = ph * 0.5;
    const halfD = pd * 0.5;
    const vec = [0, 0, 0];
    let counter = 0;

    for (let iy = 0; iy <= gridY; iy++) {
      const y = iy * segH - halfH;
      for (let ix = 0; ix <= gridX; ix++) {
        const x = ix * segW - halfW;
        vec[u] = x * udir;
        vec[v] = y * vdir;
        vec[w] = halfD;
        positions.push(vec[0], vec[1], vec[2]);

        vec[u] = 0; vec[v] = 0; vec[w] = pd > 0 ? 1 : -1;
        normals.push(vec[0], vec[1], vec[2]);
        uvs.push(ix / gridX, 1 - iy / gridY);
        counter++;
      }
    }

    for (let iy = 0; iy < gridY; iy++) {
      for (let ix = 0; ix < gridX; ix++) {
        const a = vertexOffset + ix + (gridX + 1) * iy;
        const b = vertexOffset + ix + (gridX + 1) * (iy + 1);
        const c = vertexOffset + (ix + 1) + (gridX + 1) * (iy + 1);
        const d = vertexOffset + (ix + 1) + (gridX + 1) * iy;
        indices.push(a, b, d, b, c, d);
      }
    }
    vertexOffset += counter;
  };

  buildPlane(2, 1, 0, -1, -1, depth, height, width, ds, hs);   // +X
  buildPlane(2, 1, 0, 1, -1, depth, height, -width, ds, hs);   // -X
  buildPlane(0, 2, 1, 1, 1, width, depth, height, ws, ds);     // +Y
  buildPlane(0, 2, 1, 1, -1, width, depth, -height, ws, ds);   // -Y
  buildPlane(0, 1, 2, 1, -1, width, height, depth, ws, hs);    // +Z
  buildPlane(0, 1, 2, -1, -1, width, height, -depth, ws, hs);  // -Z

  const geo = new CharBufferGeometry();
  geo.setAttribute('position', new BufferAttr(new Float32Array(positions), 3));
  geo.setAttribute('normal', new BufferAttr(new Float32Array(normals), 3));
  geo.setAttribute('uv', new BufferAttr(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  return geo;
}

/**
 * 2D Shape builder supporting moveTo, lineTo, bezierCurveTo, quadraticCurveTo.
 */
export class Shape2D {
  constructor() {
    this._cmds = [];
    this._cx = 0;
    this._cy = 0;
  }
  moveTo(x, y) {
    this._cmds.push({ type: 'M', x, y });
    this._cx = x; this._cy = y;
    return this;
  }
  lineTo(x, y) {
    this._cmds.push({ type: 'L', x, y });
    this._cx = x; this._cy = y;
    return this;
  }
  bezierCurveTo(cp1x, cp1y, cp2x, cp2y, x, y) {
    this._cmds.push({ type: 'C', x0: this._cx, y0: this._cy, cp1x, cp1y, cp2x, cp2y, x, y });
    this._cx = x; this._cy = y;
    return this;
  }
  quadraticCurveTo(cpx, cpy, x, y) {
    this._cmds.push({ type: 'Q', x0: this._cx, y0: this._cy, cpx, cpy, x, y });
    this._cx = x; this._cy = y;
    return this;
  }
  getPoints(curveSegments = 12) {
    const pts = [];
    for (const c of this._cmds) {
      if (c.type === 'M' || c.type === 'L') {
        pts.push({ x: c.x, y: c.y });
      } else if (c.type === 'C') {
        for (let i = 1; i <= curveSegments; i++) {
          const t = i / curveSegments;
          const u = 1 - t;
          const x = u * u * u * c.x0 + 3 * u * u * t * c.cp1x + 3 * u * t * t * c.cp2x + t * t * t * c.x;
          const y = u * u * u * c.y0 + 3 * u * u * t * c.cp1y + 3 * u * t * t * c.cp2y + t * t * t * c.y;
          pts.push({ x, y });
        }
      } else if (c.type === 'Q') {
        for (let i = 1; i <= curveSegments; i++) {
          const t = i / curveSegments;
          const u = 1 - t;
          const x = u * u * c.x0 + 2 * u * t * c.cpx + t * t * c.x;
          const y = u * u * c.y0 + 2 * u * t * c.cpy + t * t * c.y;
          pts.push({ x, y });
        }
      }
    }
    // Remove duplicate closing point or tiny degenerate duplicates
    const clean = [];
    for (const p of pts) {
      const prev = clean[clean.length - 1];
      if (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 1e-6) {
        clean.push(p);
      }
    }
    if (clean.length > 2) {
      const first = clean[0];
      const last = clean[clean.length - 1];
      if (Math.hypot(first.x - last.x, first.y - last.y) < 1e-6) {
        clean.pop();
      }
    }
    return clean;
  }
}

function signedArea2D(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area * 0.5;
}

function pointInTri2D(p, a, b, c) {
  const cross = (p1, p2, p3) => (p1.x - p3.x) * (p2.y - p3.y) - (p2.x - p3.x) * (p1.y - p3.y);
  const d1 = cross(p, a, b);
  const d2 = cross(p, b, c);
  const d3 = cross(p, c, a);
  const hasNeg = (d1 < -1e-9) || (d2 < -1e-9) || (d3 < -1e-9);
  const hasPos = (d1 > 1e-9) || (d2 > 1e-9) || (d3 > 1e-9);
  return !(hasNeg && hasPos);
}

/**
 * Simple ear-clipping triangulation for a CCW simple polygon. Returns [i0, i1, i2, ...].
 */
function triangulateCCW(pts) {
  const n = pts.length;
  if (n < 3) return [];
  const V = pts.map((_, i) => i);
  const tris = [];
  let guard = 0;
  while (V.length > 3 && guard++ < n * n * 2) {
    let clipped = false;
    for (let i = 0; i < V.length; i++) {
      const iPrev = V[(i - 1 + V.length) % V.length];
      const iCurr = V[i];
      const iNext = V[(i + 1) % V.length];
      const A = pts[iPrev], B = pts[iCurr], C = pts[iNext];
      const crossZ = (B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x);
      if (crossZ <= 1e-9) continue;
      let contains = false;
      for (let j = 0; j < V.length; j++) {
        const idx = V[j];
        if (idx === iPrev || idx === iCurr || idx === iNext) continue;
        if (pointInTri2D(pts[idx], A, B, C)) {
          contains = true;
          break;
        }
      }
      if (!contains) {
        tris.push(iPrev, iCurr, iNext);
        V.splice(i, 1);
        clipped = true;
        break;
      }
    }
    if (!clipped) break;
  }
  if (V.length === 3) tris.push(V[0], V[1], V[2]);
  return tris;
}

/**
 * Beveled ExtrudeGeometry matching Three.js ExtrudeGeometry coordinate space:
 * Shape lies in XY, extruded along +Z from [0..depth], bevels add [-bevelThickness..depth+bevelThickness].
 */
export function createExtrudeGeometry(shape, options = {}) {
  const {
    depth = 1,
    bevelEnabled = true,
    bevelThickness = 0.002,
    bevelSize = 0.002,
    bevelSegments = 2,
    curveSegments = 12
  } = options;

  let contour = shape.getPoints(curveSegments);
  if (contour.length < 3) return new CharBufferGeometry();
  if (signedArea2D(contour) < 0) contour = contour.slice().reverse(); // Ensure CCW
  const n = contour.length;

  // Compute outward unit 2D normal per vertex (average of adjacent edge outward normals)
  const vNormals = [];
  for (let i = 0; i < n; i++) {
    const prev = contour[(i - 1 + n) % n];
    const curr = contour[i];
    const next = contour[(i + 1) % n];
    const e1x = curr.x - prev.x, e1y = curr.y - prev.y;
    const e2x = next.x - curr.x, e2y = next.y - curr.y;
    const l1 = Math.hypot(e1x, e1y) || 1;
    const l2 = Math.hypot(e2x, e2y) || 1;
    // Outward right-hand normal for CCW edge (dx, dy) is (dy, -dx)
    const n1x = e1y / l1, n1y = -e1x / l1;
    const n2x = e2y / l2, n2y = -e2x / l2;
    let mx = n1x + n2x, my = n1y + n2y;
    const ml = Math.hypot(mx, my) || 1;
    mx /= ml; my /= ml;
    const dot = clamp(mx * n1x + my * n1y, 0.35, 1.0);
    vNormals.push({ x: mx / dot, y: my / dot });
  }

  const bt = bevelEnabled ? bevelThickness : 0;
  const bs = bevelEnabled ? bevelSize : 0;
  const bSegs = bevelEnabled ? Math.max(1, Math.floor(bevelSegments)) : 0;

  // Build profile slices from back (-bt) -> 0 -> depth -> (depth + bt)
  const slices = [];
  if (bSegs > 0 && (bt > 0 || bs > 0)) {
    for (let s = 0; s < bSegs; s++) {
      const ang = (s / bSegs) * (Math.PI * 0.5);
      const z = -bt * Math.cos(ang);
      const expand = bs * (Math.sin(ang) - 1); // -bs at back face -> 0 at 0-depth edge
      slices.push({ z, expand: bs + expand }); // wait: Three.js shrinks cap inward or expands outward?
    }
  }
  // Note: Three.js ExtrudeGeometry expands sides by +bevelSize outward cleanly while flat cap is inside contour.
  // Recompute clean outward-expanding bevel rings:
  // Back cap at z = -bt inset by 0 (base contour * 1 - bs), middle wall at expand = bs (full outline + bevelSize).
  slices.length = 0;
  if (bSegs > 0 && (bt > 0 || bs > 0)) {
    for (let s = 0; s <= bSegs; s++) {
      const ang = (s / bSegs) * (Math.PI * 0.5);
      const z = -bt * Math.cos(ang);
      const expand = bs * Math.sin(ang);
      slices.push({ z, expand });
    }
  } else {
    slices.push({ z: 0, expand: 0 });
  }
  if (bSegs > 0 && (bt > 0 || bs > 0)) {
    for (let s = 0; s <= bSegs; s++) {
      const ang = (s / bSegs) * (Math.PI * 0.5);
      const z = depth + bt * Math.sin(ang);
      const expand = bs * Math.cos(ang);
      slices.push({ z, expand });
    }
  } else {
    slices.push({ z: depth, expand: 0 });
  }

  const positions = [];
  const uvs = [];
  const capTris = triangulateCCW(contour);

  const pushTri = (ax, ay, az, bx, by, bz, cx, cy, cz, au = 0, av = 0, bu = 0, bv = 0, cu = 0, cv = 0) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    uvs.push(au, av, bu, bv, cu, cv);
  };

  // Back face cap (facing -Z, so reverse winding a, c, b)
  const backZ = slices[0].z;
  const backExp = slices[0].expand;
  for (let i = 0; i < capTris.length; i += 3) {
    const a = contour[capTris[i]];
    const b = contour[capTris[i + 1]];
    const c = contour[capTris[i + 2]];
    const na = vNormals[capTris[i]], nb = vNormals[capTris[i + 1]], nc = vNormals[capTris[i + 2]];
    pushTri(
      a.x + na.x * backExp, a.y + na.y * backExp, backZ,
      c.x + nc.x * backExp, c.y + nc.y * backExp, backZ,
      b.x + nb.x * backExp, b.y + nb.y * backExp, backZ,
      a.x * 4, a.y * 4, c.x * 4, c.y * 4, b.x * 4, b.y * 4
    );
  }

  // Front face cap (facing +Z, CCW a, b, c)
  const frontSlice = slices[slices.length - 1];
  const frontZ = frontSlice.z;
  const frontExp = frontSlice.expand;
  for (let i = 0; i < capTris.length; i += 3) {
    const a = contour[capTris[i]];
    const b = contour[capTris[i + 1]];
    const c = contour[capTris[i + 2]];
    const na = vNormals[capTris[i]], nb = vNormals[capTris[i + 1]], nc = vNormals[capTris[i + 2]];
    pushTri(
      a.x + na.x * frontExp, a.y + na.y * frontExp, frontZ,
      b.x + nb.x * frontExp, b.y + nb.y * frontExp, frontZ,
      c.x + nc.x * frontExp, c.y + nc.y * frontExp, frontZ,
      a.x * 4, a.y * 4, b.x * 4, b.y * 4, c.x * 4, c.y * 4
    );
  }

  // Side walls & bevel strips connecting consecutive slices
  for (let s = 0; s < slices.length - 1; s++) {
    const s0 = slices[s];
    const s1 = slices[s + 1];
    const v0 = s / (slices.length - 1);
    const v1 = (s + 1) / (slices.length - 1);
    for (let i = 0; i < n; i++) {
      const next = (i + 1) % n;
      const pA = contour[i], nA = vNormals[i];
      const pB = contour[next], nB = vNormals[next];
      const u0 = i / n, u1 = (i + 1) / n;

      const ax = pA.x + nA.x * s0.expand, ay = pA.y + nA.y * s0.expand, az = s0.z;
      const bx = pB.x + nB.x * s0.expand, by = pB.y + nB.y * s0.expand, bz = s0.z;
      const cx = pB.x + nB.x * s1.expand, cy = pB.y + nB.y * s1.expand, cz = s1.z;
      const dx = pA.x + nA.x * s1.expand, dy = pA.y + nA.y * s1.expand, dz = s1.z;

      // Outward CCW winding when contour is CCW and z increases: (ax,ay,z0) -> (bx,by,z0) -> (cx,cy,z1)
      pushTri(ax, ay, az, bx, by, bz, cx, cy, cz, u0, v0, u1, v0, u1, v1);
      pushTri(ax, ay, az, cx, cy, cz, dx, dy, dz, u0, v0, u1, v1, u0, v1);
    }
  }

  const geo = new CharBufferGeometry();
  geo.setAttribute('position', new BufferAttr(new Float32Array(positions), 3));
  geo.setAttribute('uv', new BufferAttr(new Float32Array(uvs), 2));
  geo.computeVertexNormals();
  return geo;
}
