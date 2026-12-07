import { createRandom } from './Random.js';

export function getCablePoint(start, end, t, sag) {
  return {
    x: start.x + (end.x - start.x) * t,
    y: start.y + (end.y - start.y) * t - 4 * sag * t * (1 - t),
    z: start.z + (end.z - start.z) * t
  };
}

export class Geometry {
  constructor() {
    this.cache = new Map();
  }

  cube() { return this._get('cube', () => this._cube()); }
  plane() { return this._get('plane', () => this._plane()); }
  cylinder(segments = 12) { return this._get(`cylinder:${segments}`, () => this._cylinder(segments)); }
  cappedCylinder(segments = 12) { return this._get(`cappedCylinder:${segments}`, () => this._taperedCylinder(segments, 1, 1, true)); }
  taperedCylinder(segments = 12, bottomR = 1, topR = 0.65, capped = true) {
    return this._get(`tapered:${segments}:${bottomR}:${topR}:${capped}`, () => this._taperedCylinder(segments, bottomR, topR, capped));
  }
  sphere(segments = 12, rings = 8) { return this._get(`sphere:${segments}:${rings}`, () => this._sphere(segments, rings)); }
  cone(segments = 12) { return this._get(`cone:${segments}`, () => this._cone(segments)); }
  palmFrond(segments = 7) { return this._get(`palmFrond:${segments}`, () => this._palmFrond(segments)); }
  grassTuftCluster(blades = 18, seed = 20261205) {
    return this._get(`grassTuft:${blades}:${seed}`, () => this._grassTuftCluster(blades, seed));
  }
  windowFrame(withMullion = true) {
    return this._get(`windowFrame:${withMullion}`, () => this._windowFrame(withMullion));
  }
  glassPane() {
    return this._get('glassPane', () => this._glassPane());
  }
  atlasQuad(col, row, cols = 8, rows = 4, spanCols = 1, spanRows = 1) {
    return this._get(
      `atlasQuad:${col}:${row}:${cols}:${rows}:${spanCols}:${spanRows}`,
      () => this._atlasQuad(col, row, cols, rows, spanCols, spanRows)
    );
  }
  solarArray(count = 4) {
    return this._get(`solarArray:${count}`, () => this._solarArray(count));
  }

  curvedCable(start, end, sag = 7, segments = 14, radius = 0.08) {
    const out = [];
    const pts = [];
    for (let i = 0; i <= segments; i++) {
      pts.push(getCablePoint(start, end, i / segments, sag));
    }

    const sides = 4;
    const rings = [];
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(pts.length - 1, i + 1)];
      let tx = next.x - prev.x, ty = next.y - prev.y, tz = next.z - prev.z;
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      // Compute perpendicular frame using world up (0,1,0) or fallback (1,0,0)
      let rx = -tz, ry = 0, rz = tx;
      let rl = Math.hypot(rx, ry, rz);
      if (rl < 1e-4) {
        rx = 1; ry = 0; rz = 0;
        rl = 1;
      } else {
        rx /= rl; rz /= rl;
      }
      const ux = ty * rz - tz * ry;
      const uy = tz * rx - tx * rz;
      const uz = tx * ry - ty * rx;

      const ring = [];
      for (let s = 0; s < sides; s++) {
        const a = (s * Math.PI * 2) / sides;
        const ca = Math.cos(a), sa = Math.sin(a);
        const nx = rx * ca + ux * sa;
        const ny = ry * ca + uy * sa;
        const nz = rz * ca + uz * sa;
        ring.push([
          p.x + nx * radius, p.y + ny * radius, p.z + nz * radius,
          nx, ny, nz,
          s / sides, i / segments
        ]);
      }
      rings.push(ring);
    }

    for (let i = 0; i < rings.length - 1; i++) {
      const r0 = rings[i];
      const r1 = rings[i + 1];
      for (let s = 0; s < sides; s++) {
        const sn = (s + 1) % sides;
        const a = r0[s], b = r0[sn], c = r1[sn], d = r1[s];
        out.push(...a, ...c, ...b, ...a, ...d, ...c);
      }
    }
    return new Float32Array(out);
  }

  _get(key, make) {
    if (!this.cache.has(key)) this.cache.set(key, make());
    return this.cache.get(key);
  }

  _cube() {
    const out = [];
    const faces = [
      [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], [0, 0, 1]],
      [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], [0, 0, -1]],
      [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], [0, 1, 0]],
      [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [0, -1, 0]],
      [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], [1, 0, 0]],
      [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], [-1, 0, 0]]
    ];
    for (const f of faces) {
      for (const i of [0, 1, 2, 0, 2, 3]) {
        out.push(...f[i], ...f[4], i === 0 || i === 3 ? 0 : 1, i === 0 || i === 1 ? 0 : 1);
      }
    }
    return new Float32Array(out);
  }

  _plane() {
    const out = [];
    for (const [x, z, u, v] of [
      [-1, -1, 0, 0], [-1, 1, 0, 1], [1, 1, 1, 1],
      [-1, -1, 0, 0], [1, 1, 1, 1], [1, -1, 1, 0]
    ]) {
      out.push(x, 0, z, 0, 1, 0, u, v);
    }
    return new Float32Array(out);
  }

  _cylinder(n) {
    return this._taperedCylinder(n, 1, 1, false);
  }

  _taperedCylinder(n, bottomR = 1, topR = 1, capped = true) {
    const out = [];
    const slope = (bottomR - topR) / 2;
    const nyLen = Math.hypot(1, slope) || 1;
    const nr = 1 / nyLen;
    const ny = slope / nyLen;

    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      const b = ((i + 1) * 2 * Math.PI) / n;
      const ca = Math.cos(a), sa = Math.sin(a);
      const cb = Math.cos(b), sb = Math.sin(b);
      const u0 = i / n, u1 = (i + 1) / n;

      const pA = [ca * bottomR, -1, sa * bottomR, ca * nr, ny, sa * nr, u0, 0];
      const pB = [cb * bottomR, -1, sb * bottomR, cb * nr, ny, sb * nr, u1, 0];
      const pC = [cb * topR, 1, sb * topR, cb * nr, ny, sb * nr, u1, 1];
      const pD = [ca * topR, 1, sa * topR, ca * nr, ny, sa * nr, u0, 1];
      out.push(...pA, ...pC, ...pB, ...pA, ...pD, ...pC);

      if (capped) {
        out.push(
          0, 1, 0, 0, 1, 0, 0.5, 0.5,
          cb * topR, 1, sb * topR, 0, 1, 0, 0.5 + cb * 0.5, 0.5 + sb * 0.5,
          ca * topR, 1, sa * topR, 0, 1, 0, 0.5 + ca * 0.5, 0.5 + sa * 0.5
        );
        out.push(
          0, -1, 0, 0, -1, 0, 0.5, 0.5,
          ca * bottomR, -1, sa * bottomR, 0, -1, 0, 0.5 + ca * 0.5, 0.5 + sa * 0.5,
          cb * bottomR, -1, sb * bottomR, 0, -1, 0, 0.5 + cb * 0.5, 0.5 + sb * 0.5
        );
      }
    }
    return new Float32Array(out);
  }

  _sphere(n, r) {
    const out = [];
    for (let y = 0; y < r; y++) {
      const p0 = -Math.PI / 2 + (y * Math.PI) / r;
      const p1 = -Math.PI / 2 + ((y + 1) * Math.PI) / r;
      for (let x = 0; x < n; x++) {
        const a = (x * 2 * Math.PI) / n;
        const b = ((x + 1) * 2 * Math.PI) / n;
        const point = (p, t) => [Math.cos(p) * Math.cos(t), Math.sin(p), Math.cos(p) * Math.sin(t)];
        const A = point(p0, a), B = point(p0, b), C = point(p1, b), D = point(p1, a);
        for (const q of [A, C, B, A, D, C]) {
          out.push(...q, ...q, x / n, y / r);
        }
      }
    }
    return new Float32Array(out);
  }

  _cone(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      const b = ((i + 1) * 2 * Math.PI) / n;
      const A = [Math.cos(a), -1, Math.sin(a)];
      const B = [Math.cos(b), -1, Math.sin(b)];
      const T = [0, 1, 0];
      for (const q of [A, T, B, A, [0, -1, 0], B]) {
        const l = Math.hypot(...q) || 1;
        out.push(...q, ...q.map(v => v / l), 0, 0);
      }
    }
    return new Float32Array(out);
  }

  // Curved palm frond mesh: origin at stem base [0,0,0], extends along +Z (0..1) and arches in Y
  _palmFrond(segments = 7) {
    const out = [];
    const pushTri = (p1, p2, p3, uv1, uv2, uv3, doubleSided = true) => {
      const ux = p2[0] - p1[0], uy = p2[1] - p1[1], uz = p2[2] - p1[2];
      const vx = p3[0] - p1[0], vy = p3[1] - p1[1], vz = p3[2] - p1[2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      out.push(...p1, nx, ny, nz, ...uv1, ...p2, nx, ny, nz, ...uv2, ...p3, nx, ny, nz, ...uv3);
      if (doubleSided) {
        out.push(...p1, -nx, -ny, -nz, ...uv1, ...p3, -nx, -ny, -nz, ...uv3, ...p2, -nx, -ny, -nz, ...uv2);
      }
    };

    for (let i = 0; i < segments; i++) {
      const t0 = i / segments;
      const t1 = (i + 1) / segments;
      // Parabolic arch: rises then droops naturally
      const arch = t => 0.34 * Math.sin(t * Math.PI * 0.85) - 0.42 * t * t;
      const width = t => 0.24 * Math.sin(Math.pow(t, 0.7) * Math.PI) + 0.025 * (1 - t);
      const droop = t => width(t) * 0.35;

      const y0 = arch(t0), y1 = arch(t1);
      const w0 = width(t0), w1 = width(t1);
      const d0 = droop(t0), d1 = droop(t1);

      const c0 = [0, y0, t0];
      const c1 = [0, y1, t1];
      const l0 = [-w0, y0 - d0, t0];
      const l1 = [-w1, y1 - d1, t1];
      const r0 = [w0, y0 - d0, t0];
      const r1 = [w1, y1 - d1, t1];

      // Left blade wing
      pushTri(c0, l0, l1, [0.5, t0], [0, t0], [0, t1], true);
      pushTri(c0, l1, c1, [0.5, t0], [0, t1], [0.5, t1], true);
      // Right blade wing
      pushTri(c0, r1, r0, [0.5, t0], [1, t1], [1, t0], true);
      pushTri(c0, c1, r1, [0.5, t0], [0.5, t1], [1, t1], true);
    }
    return new Float32Array(out);
  }

  // Grouped multi-blade grass tuft cluster (normalized height ~1, radius ~1)
  _grassTuftCluster(blades = 18, seed = 20261205) {
    const out = [];
    const random = createRandom(seed);

    for (let i = 0; i < blades; i++) {
      const angle = random() * Math.PI * 2;
      const dist = Math.sqrt(random()) * 0.85;
      const bx = Math.cos(angle) * dist;
      const bz = Math.sin(angle) * dist;
      const bladeRot = random() * Math.PI * 2;
      const h = 0.55 + random() * 0.75;
      const w = 0.065 + random() * 0.04;
      const tilt = 0.14 + random() * 0.25;

      const cx = Math.cos(bladeRot), sx = Math.sin(bladeRot);
      const pL = [bx - cx * w, 0, bz - sx * w];
      const pR = [bx + cx * w, 0, bz + sx * w];
      const tipX = bx + Math.sin(bladeRot) * tilt;
      const tipZ = bz - Math.cos(bladeRot) * tilt;
      const pT = [tipX, h, tipZ];

      const nx = Math.sin(bladeRot), ny = 0.45, nz = -Math.cos(bladeRot);
      const nl = Math.hypot(nx, ny, nz) || 1;
      const nrm = [nx / nl, ny / nl, nz / nl];

      out.push(
        ...pL, ...nrm, 0, 0,
        ...pR, ...nrm, 1, 0,
        ...pT, ...nrm, 0.5, 1,
        // Reverse face so blade is visible from all angles
        ...pL, -nrm[0], nrm[1], -nrm[2], 0, 0,
        ...pT, -nrm[0], nrm[1], -nrm[2], 0.5, 1,
        ...pR, -nrm[0], nrm[1], -nrm[2], 1, 0
      );
    }
    return new Float32Array(out);
  }

  _appendBox(out, cx, cy, cz, hx, hy, hz) {
    const c = this.cube();
    for (let i = 0; i < c.length; i += 8) {
      out.push(
        c[i] * hx + cx,
        c[i + 1] * hy + cy,
        c[i + 2] * hz + cz,
        c[i + 3],
        c[i + 4],
        c[i + 5],
        c[i + 6],
        c[i + 7]
      );
    }
  }

  // Normalized unit window frame [-1..1] in X, Y, Z with optional central mullion
  _windowFrame(withMullion = true) {
    const out = [];
    const t = 0.08;
    this._appendBox(out, 0, 1 - t / 2, 0, 1, t / 2, 1);
    this._appendBox(out, 0, -1 + t / 2, 0, 1, t / 2, 1);
    this._appendBox(out, -1 + t / 2, 0, 0, t / 2, 1 - t, 1);
    this._appendBox(out, 1 - t / 2, 0, 0, t / 2, 1 - t, 1);
    if (withMullion) {
      this._appendBox(out, 0, 0, 0, t * 0.45, 1 - t, 0.7);
    }
    return new Float32Array(out);
  }

  // Thin 2-sided quad pane [-1..1] in X, Y (12 vertices instead of 36)
  _glassPane() {
    return new Float32Array([
      -1, -1, 0, 0, 0, 1, 0, 0,
       1, -1, 0, 0, 0, 1, 1, 0,
       1,  1, 0, 0, 0, 1, 1, 1,
      -1, -1, 0, 0, 0, 1, 0, 0,
       1,  1, 0, 0, 0, 1, 1, 1,
      -1,  1, 0, 0, 0, 1, 0, 1,
      -1, -1, 0, 0, 0, -1, 0, 0,
       1,  1, 0, 0, 0, -1, 1, 1,
       1, -1, 0, 0, 0, -1, 1, 0,
      -1, -1, 0, 0, 0, -1, 0, 0,
      -1,  1, 0, 0, 0, -1, 0, 1,
       1,  1, 0, 0, 0, -1, 1, 1
    ]);
  }

  // UV-cropped -Z-facing quad for shared signage atlas (viewer on -Z sees +X as screen-left)
  _atlasQuad(col, row, cols = 8, rows = 4, spanCols = 1, spanRows = 1) {
    const padU = 0.0025;
    const padV = 0.005;
    const uL = col / cols + padU;
    const uR = (col + spanCols) / cols - padU;
    const vT = 1 - row / rows - padV;
    const vB = 1 - (row + spanRows) / rows + padV;
    // CCW winding for normal (0, 0, -1): (+1,-1)->(-1,-1)->(-1,+1) and (+1,-1)->(-1,+1)->(+1,+1)
    return new Float32Array([
       1, -1, 0, 0, 0, -1, uL, vB,
      -1, -1, 0, 0, 0, -1, uR, vB,
      -1,  1, 0, 0, 0, -1, uR, vT,
       1, -1, 0, 0, 0, -1, uL, vB,
      -1,  1, 0, 0, 0, -1, uR, vT,
       1,  1, 0, 0, 0, -1, uL, vT
    ]);
  }

  _solarArray(count = 4) {
    const out = [];
    const tilt = 0.24;
    const ct = Math.cos(tilt), st = Math.sin(tilt);
    const c = this.cube();
    for (let p = 0; p < count; p++) {
      const ox = (p - (count - 1) / 2) * 3.8;
      for (let i = 0; i < c.length; i += 8) {
        const lx = c[i] * 1.6;
        const ly = c[i + 1] * 0.04;
        const lz = c[i + 2] * 1.1;
        const ry = ly * ct - lz * st;
        const rz = ly * st + lz * ct;
        const ny = c[i + 4] * ct - c[i + 5] * st;
        const nz = c[i + 4] * st + c[i + 5] * ct;
        out.push(lx + ox, ry, rz, c[i + 3], ny, nz, c[i + 6], c[i + 7]);
      }
    }
    return new Float32Array(out);
  }
}
