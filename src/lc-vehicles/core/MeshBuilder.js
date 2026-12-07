/**
 * Procedural automotive MeshBuilder emitting LC ENGINE stride-8 Float32Array
 * [px, py, pz, nx, ny, nz, u, v] with verified outward CCW winding.
 */
export const MeshBuilder = {
  pushTri(out, a, b, c, uva = [0, 0], uvb = [1, 0], uvc = [1, 1], na = null, nb = null, nc = null) {
    let nx, ny, nz;
    if (!na || !nb || !nc) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      nx = uy * vz - uz * vy;
      ny = uz * vx - ux * vz;
      nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
    }
    const nA = na ?? [nx, ny, nz];
    const nB = nb ?? [nx, ny, nz];
    const nC = nc ?? [nx, ny, nz];
    out.push(
      a[0], a[1], a[2], nA[0], nA[1], nA[2], uva[0], uva[1],
      b[0], b[1], b[2], nB[0], nB[1], nB[2], uvb[0], uvb[1],
      c[0], c[1], c[2], nC[0], nC[1], nC[2], uvc[0], uvc[1]
    );
  },

  pushQuad(out, a, b, c, d, uva = [0, 0], uvb = [1, 0], uvc = [1, 1], uvd = [0, 1], na = null, nb = null, nc = null, nd = null) {
    this.pushTri(out, a, b, c, uva, uvb, uvc, na, nb, nc);
    this.pushTri(out, a, c, d, uva, uvc, uvd, na, nc, nd);
  },

  merge(parts) {
    let total = 0;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i]) total += parts[i].length;
    }
    const merged = new Float32Array(total);
    let off = 0;
    for (let i = 0; i < parts.length; i++) {
      if (!parts[i]) continue;
      merged.set(parts[i], off);
      off += parts[i].length;
    }
    return merged;
  },

  transformGeometry(src, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
    const out = new Float32Array(src.length);
    const cx = Math.cos(rot[0]), sx = Math.sin(rot[0]);
    const cy = Math.cos(rot[1]), sy = Math.sin(rot[1]);
    const cz = Math.cos(rot[2]), sz = Math.sin(rot[2]);

    const r00 = cy * cz + sy * sx * sz;
    const r01 = cx * sz;
    const r02 = -sy * cz + cy * sx * sz;
    const r10 = -cy * sz + sy * sx * cz;
    const r11 = cx * cz;
    const r12 = sy * sz + cy * sx * cz;
    const r20 = sy * cx;
    const r21 = -sx;
    const r22 = cy * cx;

    const sxv = scale[0], syv = scale[1], szv = scale[2];
    const pxv = pos[0], pyv = pos[1], pzv = pos[2];

    for (let i = 0; i < src.length; i += 8) {
      const x = src[i] * sxv, y = src[i + 1] * syv, z = src[i + 2] * szv;
      const nx = src[i + 3], ny = src[i + 4], nz = src[i + 5];
      out[i] = r00 * x + r10 * y + r20 * z + pxv;
      out[i + 1] = r01 * x + r11 * y + r21 * z + pyv;
      out[i + 2] = r02 * x + r12 * y + r22 * z + pzv;
      const vnx = r00 * nx + r10 * ny + r20 * nz;
      const vny = r01 * nx + r11 * ny + r21 * nz;
      const vnz = r02 * nx + r12 * ny + r22 * nz;
      const nl = Math.hypot(vnx, vny, vnz) || 1;
      out[i + 3] = vnx / nl;
      out[i + 4] = vny / nl;
      out[i + 5] = vnz / nl;
      out[i + 6] = src[i + 6];
      out[i + 7] = src[i + 7];
    }
    return out;
  },

  box(hx, hy, hz, cx = 0, cy = 0, cz = 0) {
    const out = [];
    const faces = [
      [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz], [0, 0, 1]],
      [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz], [0, 0, -1]],
      [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz], [0, 1, 0]],
      [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz], [0, -1, 0]],
      [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz], [1, 0, 0]],
      [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz], [-1, 0, 0]]
    ];
    for (const f of faces) {
      const p0 = [f[0][0] + cx, f[0][1] + cy, f[0][2] + cz];
      const p1 = [f[1][0] + cx, f[1][1] + cy, f[1][2] + cz];
      const p2 = [f[2][0] + cx, f[2][1] + cy, f[2][2] + cz];
      const p3 = [f[3][0] + cx, f[3][1] + cy, f[3][2] + cz];
      this.pushQuad(out, p0, p1, p2, p3, [0, 0], [1, 0], [1, 1], [0, 1], f[4], f[4], f[4], f[4]);
    }
    return new Float32Array(out);
  },

  /**
   * Curved thick parametric sheet-metal or glass panel shell.
   * grid[iu][iv] = [x, y, z] where outward normal follows cross(dP/du, dP/dv).
   * Extrudes inward by `thickness` along smooth vertex normals with sealed perimeter rims.
   */
  curvedPanelShell(uSteps, vSteps, evalPointFn, thickness = 0.022, smooth = true) {
    const out = [];
    const nu = uSteps + 1;
    const nv = vSteps + 1;
    const outer = Array.from({ length: nu }, (_, i) =>
      Array.from({ length: nv }, (_, j) => evalPointFn(i / uSteps, j / vSteps))
    );

    const norms = Array.from({ length: nu }, () =>
      Array.from({ length: nv }, () => [0, 0, 0])
    );

    for (let i = 0; i < uSteps; i++) {
      for (let j = 0; j < vSteps; j++) {
        const a = outer[i][j];
        const b = outer[i + 1][j];
        const c = outer[i + 1][j + 1];
        const d = outer[i][j + 1];
        const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
        const e2x = d[0] - a[0], e2y = d[1] - a[1], e2z = d[2] - a[2];
        const nx = e1y * e2z - e1z * e2y;
        const ny = e1z * e2x - e1x * e2z;
        const nz = e1x * e2y - e1y * e2x;
        const l = Math.hypot(nx, ny, nz) || 1;
        const fnx = nx / l, fny = ny / l, fnz = nz / l;
        for (const [ui, vi] of [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]) {
          norms[ui][vi][0] += fnx;
          norms[ui][vi][1] += fny;
          norms[ui][vi][2] += fnz;
        }
      }
    }

    const inner = Array.from({ length: nu }, () => new Array(nv));
    const negNorms = Array.from({ length: nu }, () => new Array(nv));
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const n = norms[i][j];
        const l = Math.hypot(n[0], n[1], n[2]) || 1;
        n[0] /= l; n[1] /= l; n[2] /= l;
        negNorms[i][j] = [-n[0], -n[1], -n[2]];
        const p = outer[i][j];
        inner[i][j] = [
          p[0] - n[0] * thickness,
          p[1] - n[1] * thickness,
          p[2] - n[2] * thickness
        ];
      }
    }

    // Outer & inner surfaces
    for (let i = 0; i < uSteps; i++) {
      const u0 = i / uSteps, u1 = (i + 1) / uSteps;
      for (let j = 0; j < vSteps; j++) {
        const v0 = j / vSteps, v1 = (j + 1) / vSteps;
        if (smooth) {
          this.pushQuad(
            out,
            outer[i][j], outer[i + 1][j], outer[i + 1][j + 1], outer[i][j + 1],
            [u0, v0], [u1, v0], [u1, v1], [u0, v1],
            norms[i][j], norms[i + 1][j], norms[i + 1][j + 1], norms[i][j + 1]
          );
          this.pushQuad(
            out,
            inner[i][j], inner[i][j + 1], inner[i + 1][j + 1], inner[i + 1][j],
            [u0, v0], [u0, v1], [u1, v1], [u1, v0],
            negNorms[i][j], negNorms[i][j + 1], negNorms[i + 1][j + 1], negNorms[i + 1][j]
          );
        } else {
          this.pushQuad(out, outer[i][j], outer[i + 1][j], outer[i + 1][j + 1], outer[i][j + 1], [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
          this.pushQuad(out, inner[i][j], inner[i][j + 1], inner[i + 1][j + 1], inner[i + 1][j], [u0, v0], [u0, v1], [u1, v1], [u1, v0]);
        }
      }
    }

    // Perimeter rim stitching
    for (let i = 0; i < uSteps; i++) {
      this.pushQuad(out, outer[i][0], inner[i][0], inner[i + 1][0], outer[i + 1][0]);
      this.pushQuad(out, outer[i + 1][vSteps], inner[i + 1][vSteps], inner[i][vSteps], outer[i][vSteps]);
    }
    for (let j = 0; j < vSteps; j++) {
      this.pushQuad(out, outer[0][j + 1], inner[0][j + 1], inner[0][j], outer[0][j]);
      this.pushQuad(out, outer[uSteps][j], inner[uSteps][j], inner[uSteps][j + 1], outer[uSteps][j + 1]);
    }

    return new Float32Array(out);
  },

  /**
   * Sculpted side fender or rear quarter panel with a true semi-circular wheel-arch cutout.
   * Coordinates in vehicle frame:
   * - side: +1 (left, +X) or -1 (right, -X)
   * - zStart..zEnd: longitudinal span (zStart < zAxle < zEnd)
   * - zAxle, yAxle, archRadius: circular arch center & cutout radius
   * - xAtY(y, z): surface X magnitude (>=0) for crisp tumblehome + flared arch crown
   * - yTop(z): upper shoulder/beltline profile along Z
   */
  fenderWithWheelCutout({
    side = 1,
    zStart,
    zEnd,
    zAxle,
    yAxle = 0.405,
    archRadius = 0.46,
    ySill = 0.34,
    yTopFn,
    xOuterFn,
    thickness = 0.032,
    segs = 20
  }) {
    const out = [];
    const aStart = -0.10; // slightly below axle height ahead/behind arch
    const aEnd = Math.PI + 0.10;

    // Build radial strips from circular arch perimeter out to bounding fender rectangle edges
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const sampleTopEdge = (t) => {
      // Maps normalized arch progress t in [0,1] across front-heel -> top shoulder -> rear-heel
      if (t <= 0.22) {
        const k = t / 0.22;
        const z = zEnd;
        const y0 = ySill;
        const y1 = yTopFn(z);
        return [z, y0 + (y1 - y0) * k];
      }
      if (t >= 0.78) {
        const k = (t - 0.78) / 0.22;
        const z = zStart;
        const y0 = yTopFn(z);
        const y1 = ySill;
        return [z, y0 + (y1 - y0) * k];
      }
      const k = (t - 0.22) / 0.56;
      const z = zEnd + (zStart - zEnd) * k;
      return [z, yTopFn(z)];
    };

    const innerRing = [];
    const outerRing = [];
    const backInner = [];
    const backOuter = [];

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const ang = aStart + (aEnd - aStart) * t;
      const az = clamp(zAxle + Math.cos(ang) * archRadius, zStart + 0.02, zEnd - 0.02);
      const ay = Math.max(ySill, yAxle + Math.sin(ang) * archRadius);
      const [bz, by] = sampleTopEdge(t);

      const ax = side * xOuterFn(ay, az, true);
      const bx = side * xOuterFn(by, bz, false);

      innerRing.push([ax, ay, az]);
      outerRing.push([bx, by, bz]);
      backInner.push([ax - side * thickness, ay, az]);
      backOuter.push([bx - side * thickness, by, bz]);
    }

    // Mid-ring for smooth sculptural crown between arch lip and upper shoulder
    const midRing = innerRing.map((pIn, i) => {
      const pOut = outerRing[i];
      const mz = (pIn[2] + pOut[2]) * 0.5;
      const my = (pIn[1] + pOut[1]) * 0.5;
      const mx = side * (xOuterFn(my, mz, false) + 0.012);
      return [mx, my, mz];
    });
    const backMid = midRing.map(p => [p[0] - side * thickness, p[1], p[2]]);

    const pushStrip = (rA, rB, flip) => {
      for (let i = 0; i < segs; i++) {
        const a = rA[i], b = rA[i + 1], c = rB[i + 1], d = rB[i];
        if (flip) {
          this.pushQuad(out, a, b, c, d);
        } else {
          this.pushQuad(out, a, d, c, b);
        }
      }
    };

    // Outward face normal matches `side`
    const flipOut = side > 0;
    pushStrip(innerRing, midRing, flipOut);
    pushStrip(midRing, outerRing, flipOut);
    // Inner face
    pushStrip(backInner, backMid, !flipOut);
    pushStrip(backMid, backOuter, !flipOut);
    // Arch lip thickness flange & outer edge thickness flange
    pushStrip(backInner, innerRing, flipOut);
    pushStrip(outerRing, backOuter, flipOut);
    // End vertical returns at t=0 and t=segs
    if (flipOut) {
      this.pushQuad(out, backInner[0], backOuter[0], outerRing[0], innerRing[0]);
      this.pushQuad(out, innerRing[segs], outerRing[segs], backOuter[segs], backInner[segs]);
    } else {
      this.pushQuad(out, innerRing[0], outerRing[0], backOuter[0], backInner[0]);
      this.pushQuad(out, backInner[segs], backOuter[segs], outerRing[segs], innerRing[segs]);
    }

    return new Float32Array(out);
  },

  /**
   * Open-bottom arched wheel-well tub lining the inner wheelhouse (never protrudes below sill/ground!).
   */
  wheelWellArchShell(innerX, outerX, archR = 0.455, startDeg = -14, endDeg = 194, segs = 18) {
    const out = [];
    const a0 = (startDeg * Math.PI) / 180;
    const a1 = (endDeg * Math.PI) / 180;
    const xLo = Math.min(innerX, outerX);
    const xHi = Math.max(innerX, outerX);

    for (let i = 0; i < segs; i++) {
      const t0 = a0 + ((a1 - a0) * i) / segs;
      const t1 = a0 + ((a1 - a0) * (i + 1)) / segs;
      const c0 = Math.cos(t0), s0 = Math.sin(t0);
      const c1 = Math.cos(t1), s1 = Math.sin(t1);

      const p00 = [xLo, s0 * archR, c0 * archR];
      const p01 = [xHi, s0 * archR, c0 * archR];
      const p11 = [xHi, s1 * archR, c1 * archR];
      const p10 = [xLo, s1 * archR, c1 * archR];
      // Normal pointing inward toward wheel center
      const nm = [0, -Math.sin((t0 + t1) * 0.5), -Math.cos((t0 + t1) * 0.5)];
      this.pushQuad(out, p00, p01, p11, p10, [0, 0], [1, 0], [1, 1], [0, 1], nm, nm, nm, nm);

      // Inner bulkhead wall backing wheelhouse towards engine/cargo
      const wallX = innerX;
      const ctr = [wallX, 0, 0];
      const nw = [wallX < outerX ? 1 : -1, 0, 0];
      if (wallX < outerX) {
        this.pushTri(out, ctr, [wallX, s0 * archR, c0 * archR], [wallX, s1 * archR, c1 * archR], [0.5, 0.5], [1, 0], [0, 1], nw, nw, nw);
      } else {
        this.pushTri(out, ctr, [wallX, s1 * archR, c1 * archR], [wallX, s0 * archR, c0 * archR], [0.5, 0.5], [0, 1], [1, 0], nw, nw, nw);
      }
    }
    return new Float32Array(out);
  },

  // Loft closed cross-sectional loops along an axis with end caps and smooth normals
  loftLoops(loops, capStart = true, capEnd = true, smooth = true) {
    const out = [];
    const numLoops = loops.length;
    if (numLoops < 2) return new Float32Array(0);
    const ringLen = loops[0].length;

    const normals = Array.from({ length: numLoops }, () =>
      Array.from({ length: ringLen }, () => [0, 0, 0])
    );

    const addQuadNormal = (i, j) => {
      const jn = (j + 1) % ringLen;
      const a = loops[i][j];
      const b = loops[i][jn];
      const c = loops[i + 1][jn];
      const d = loops[i + 1][j];
      const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2];
      const vx = d[0] - b[0], vy = d[1] - b[1], vz = d[2] - b[2];
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      let nx = e1y * e2z - e1z * e2y;
      let ny = e1z * e2x - e1x * e2z;
      let nz = e1x * e2y - e1y * e2x;
      if (Math.hypot(nx, ny, nz) < 1e-9) {
        nx = uy * vz - uz * vy;
        ny = uz * vx - ux * vz;
        nz = ux * vy - uy * vx;
      }
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      for (const [li, lj] of [[i, j], [i, jn], [i + 1, jn], [i + 1, j]]) {
        normals[li][lj][0] += nx;
        normals[li][lj][1] += ny;
        normals[li][lj][2] += nz;
      }
    };

    if (smooth) {
      for (let i = 0; i < numLoops - 1; i++) {
        for (let j = 0; j < ringLen; j++) addQuadNormal(i, j);
      }
      for (let i = 0; i < numLoops; i++) {
        for (let j = 0; j < ringLen; j++) {
          const n = normals[i][j];
          const l = Math.hypot(n[0], n[1], n[2]) || 1;
          n[0] /= l; n[1] /= l; n[2] /= l;
        }
      }
    }

    for (let i = 0; i < numLoops - 1; i++) {
      const v0 = i / (numLoops - 1);
      const v1 = (i + 1) / (numLoops - 1);
      for (let j = 0; j < ringLen; j++) {
        const jn = (j + 1) % ringLen;
        const u0 = j / ringLen;
        const u1 = (j + 1) / ringLen;
        const a = loops[i][j];
        const b = loops[i][jn];
        const c = loops[i + 1][jn];
        const d = loops[i + 1][j];
        if (smooth) {
          this.pushQuad(
            out, a, b, c, d,
            [u0, v0], [u1, v0], [u1, v1], [u0, v1],
            normals[i][j], normals[i][jn], normals[i + 1][jn], normals[i + 1][j]
          );
        } else {
          this.pushQuad(out, a, b, c, d, [u0, v0], [u1, v0], [u1, v1], [u0, v1]);
        }
      }
    }

    const capLoop = (ring, reverse) => {
      const center = [0, 0, 0];
      for (let j = 0; j < ringLen; j++) {
        center[0] += ring[j][0];
        center[1] += ring[j][1];
        center[2] += ring[j][2];
      }
      center[0] /= ringLen;
      center[1] /= ringLen;
      center[2] /= ringLen;
      for (let j = 0; j < ringLen; j++) {
        const jn = (j + 1) % ringLen;
        if (reverse) {
          this.pushTri(out, center, ring[jn], ring[j], [0.5, 0.5], [1, 0], [0, 0]);
        } else {
          this.pushTri(out, center, ring[j], ring[jn], [0.5, 0.5], [0, 0], [1, 0]);
        }
      }
    };

    if (capStart) capLoop(loops[0], true);
    if (capEnd) capLoop(loops[numLoops - 1], false);
    return new Float32Array(out);
  },

  // Tapered beveled profile block along Z for rounded body sections (hood, roof, trunk, seats)
  chamferedPrism(halfX, halfY, halfZ, bevel = 0.06, cx = 0, cy = 0, cz = 0) {
    const bx = Math.max(0.005, Math.min(bevel, halfX * 0.45));
    const by = Math.max(0.005, Math.min(bevel, halfY * 0.45));
    const makeRing = (zPos, inset = 0) => {
      const ix = Math.max(0.01, halfX - inset);
      const iy = Math.max(0.01, halfY - inset);
      const bxi = Math.min(bx, ix * 0.6);
      const byi = Math.min(by, iy * 0.6);
      return [
        [cx - ix + bxi, cy - iy, zPos],
        [cx + ix - bxi, cy - iy, zPos],
        [cx + ix, cy - iy + byi, zPos],
        [cx + ix, cy + iy - byi, zPos],
        [cx + ix - bxi, cy + iy, zPos],
        [cx - ix + bxi, cy + iy, zPos],
        [cx - ix, cy + iy - byi, zPos],
        [cx - ix, cy - iy + byi, zPos]
      ];
    };
    const bz = Math.min(bevel * 0.7, halfZ * 0.3);
    const loops = [
      makeRing(cz - halfZ, bz),
      makeRing(cz - halfZ + bz, 0),
      makeRing(cz + halfZ - bz, 0),
      makeRing(cz + halfZ, bz)
    ];
    return this.loftLoops(loops, true, true, false);
  },

  // Revolve a 2D profile [[x, r], ...] around the X axis (wheels, tires, brake rotors, hubs)
  latheX(profile, segments = 32, closed = true, smooth = true) {
    const out = [];
    const nPts = profile.length;
    if (nPts < 2) return new Float32Array(0);

    const pNormals = [];
    for (let i = 0; i < nPts; i++) {
      const prev = profile[Math.max(0, i - 1)];
      const next = profile[Math.min(nPts - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dr = next[1] - prev[1];
      const len = Math.hypot(dx, dr) || 1;
      pNormals.push([-dr / len, dx / len]);
    }

    for (let s = 0; s < segments; s++) {
      const a0 = (s * Math.PI * 2) / segments;
      const a1 = ((s + 1) * Math.PI * 2) / segments;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const u0 = s / segments, u1 = (s + 1) / segments;

      for (let i = 0; i < nPts - 1; i++) {
        const [xA, rA] = profile[i];
        const [xB, rB] = profile[i + 1];
        const v0 = i / (nPts - 1), v1 = (i + 1) / (nPts - 1);

        const p00 = [xA, c0 * rA, s0 * rA];
        const p10 = [xA, c1 * rA, s1 * rA];
        const p11 = [xB, c1 * rB, s1 * rB];
        const p01 = [xB, c0 * rB, s0 * rB];

        if (smooth) {
          const [nxA, nrA] = pNormals[i];
          const [nxB, nrB] = pNormals[i + 1];
          const n00 = [nxA, c0 * nrA, s0 * nrA];
          const n10 = [nxA, c1 * nrA, s1 * nrA];
          const n11 = [nxB, c1 * nrB, s1 * nrB];
          const n01 = [nxB, c0 * nrB, s0 * nrB];
          this.pushQuad(out, p00, p01, p11, p10, [u0, v0], [u0, v1], [u1, v1], [u1, v0], n00, n01, n11, n10);
        } else {
          this.pushQuad(out, p00, p01, p11, p10, [u0, v0], [u0, v1], [u1, v1], [u1, v0]);
        }
      }
    }

    if (closed) {
      const firstR = profile[0][1];
      const lastR = profile[nPts - 1][1];
      if (firstR > 1e-4) {
        const x = profile[0][0];
        const ctr = [x, 0, 0];
        for (let s = 0; s < segments; s++) {
          const a0 = (s * Math.PI * 2) / segments;
          const a1 = ((s + 1) * Math.PI * 2) / segments;
          this.pushTri(
            out,
            ctr,
            [x, Math.cos(a1) * firstR, Math.sin(a1) * firstR],
            [x, Math.cos(a0) * firstR, Math.sin(a0) * firstR],
            [0.5, 0.5], [1, 0], [0, 0],
            [-1, 0, 0], [-1, 0, 0], [-1, 0, 0]
          );
        }
      }
      if (lastR > 1e-4) {
        const x = profile[nPts - 1][0];
        const ctr = [x, 0, 0];
        for (let s = 0; s < segments; s++) {
          const a0 = (s * Math.PI * 2) / segments;
          const a1 = ((s + 1) * Math.PI * 2) / segments;
          this.pushTri(
            out,
            ctr,
            [x, Math.cos(a0) * lastR, Math.sin(a0) * lastR],
            [x, Math.cos(a1) * lastR, Math.sin(a1) * lastR],
            [0.5, 0.5], [0, 0], [1, 0],
            [1, 0, 0], [1, 0, 0], [1, 0, 0]
          );
        }
      }
    }
    return new Float32Array(out);
  },

  cylinder(axis = 'y', rBot = 0.1, rTop = 0.1, length = 1, segments = 16, capped = true, center = [0, 0, 0]) {
    const out = [];
    const half = length * 0.5;
    const slope = (rBot - rTop) / (length || 1);
    const lenN = Math.hypot(1, slope) || 1;
    const nr = 1 / lenN;
    const nl = slope / lenN;

    const mapPt = (a, t, r) => {
      const c = Math.cos(a) * r;
      const s = Math.sin(a) * r;
      if (axis === 'x') return [center[0] + t, center[1] + c, center[2] + s];
      if (axis === 'z') return [center[0] + c, center[1] + s, center[2] + t];
      return [center[0] + c, center[1] + t, center[2] + s];
    };
    const mapNorm = (a, isCap = 0) => {
      if (isCap !== 0) {
        if (axis === 'x') return [isCap, 0, 0];
        if (axis === 'z') return [0, 0, isCap];
        return [0, isCap, 0];
      }
      const c = Math.cos(a) * nr;
      const s = Math.sin(a) * nr;
      if (axis === 'x') return [nl, c, s];
      if (axis === 'z') return [c, s, nl];
      return [c, nl, s];
    };

    for (let i = 0; i < segments; i++) {
      const a0 = (i * Math.PI * 2) / segments;
      const a1 = ((i + 1) * Math.PI * 2) / segments;
      const p00 = mapPt(a0, -half, rBot);
      const p10 = mapPt(a1, -half, rBot);
      const p11 = mapPt(a1, half, rTop);
      const p01 = mapPt(a0, half, rTop);
      const n0 = mapNorm(a0), n1 = mapNorm(a1);
      if (axis === 'y') {
        this.pushQuad(out, p00, p01, p11, p10, [i / segments, 0], [i / segments, 1], [(i + 1) / segments, 1], [(i + 1) / segments, 0], n0, n0, n1, n1);
      } else {
        this.pushQuad(out, p00, p10, p11, p01, [i / segments, 0], [(i + 1) / segments, 0], [(i + 1) / segments, 1], [i / segments, 1], n0, n1, n1, n0);
      }
      if (capped) {
        const botCtr = mapPt(0, -half, 0);
        const topCtr = mapPt(0, half, 0);
        const nb = mapNorm(0, -1), nt = mapNorm(0, 1);
        if (axis === 'y') {
          this.pushTri(out, botCtr, p00, p10, [0.5, 0.5], [0, 0], [1, 0], nb, nb, nb);
          this.pushTri(out, topCtr, p11, p01, [0.5, 0.5], [1, 0], [0, 0], nt, nt, nt);
        } else {
          this.pushTri(out, botCtr, p10, p00, [0.5, 0.5], [1, 0], [0, 0], nb, nb, nb);
          this.pushTri(out, topCtr, p01, p11, [0.5, 0.5], [0, 0], [1, 0], nt, nt, nt);
        }
      }
    }
    return new Float32Array(out);
  },

  torus(majorR = 0.18, minorR = 0.018, majorSegs = 24, minorSegs = 10, axis = 'z') {
    const out = [];
    const ringPt = (u, v) => {
      const cu = Math.cos(u), su = Math.sin(u);
      const cv = Math.cos(v), sv = Math.sin(v);
      const rr = majorR + minorR * cv;
      const x = rr * cu;
      const y = rr * su;
      const z = minorR * sv;
      const nx = cv * cu;
      const ny = cv * su;
      const nz = sv;
      if (axis === 'y') return { p: [x, z, y], n: [nx, nz, ny] };
      if (axis === 'x') return { p: [z, x, y], n: [nz, nx, ny] };
      return { p: [x, y, z], n: [nx, ny, nz] };
    };
    for (let i = 0; i < majorSegs; i++) {
      const u0 = (i * Math.PI * 2) / majorSegs;
      const u1 = ((i + 1) * Math.PI * 2) / majorSegs;
      for (let j = 0; j < minorSegs; j++) {
        const v0 = (j * Math.PI * 2) / minorSegs;
        const v1 = ((j + 1) * Math.PI * 2) / minorSegs;
        const a = ringPt(u0, v0);
        const b = ringPt(u1, v0);
        const c = ringPt(u1, v1);
        const d = ringPt(u0, v1);
        this.pushQuad(out, a.p, b.p, c.p, d.p, [i / majorSegs, j / minorSegs], [(i + 1) / majorSegs, j / minorSegs], [(i + 1) / majorSegs, (j + 1) / minorSegs], [i / majorSegs, (j + 1) / minorSegs], a.n, b.n, c.n, d.n);
      }
    }
    return new Float32Array(out);
  },

  coilSpring(radius = 0.068, height = 0.34, coils = 6, wireRadius = 0.014, tubularSegs = 48, radialSegs = 7) {
    const out = [];
    const rings = [];
    for (let i = 0; i <= tubularSegs; i++) {
      const t = i / tubularSegs;
      const a = t * coils * Math.PI * 2;
      const y = (t - 0.5) * height;
      const cx = Math.cos(a) * radius;
      const cz = Math.sin(a) * radius;
      const tx = -Math.sin(a) * radius * coils * Math.PI * 2;
      const ty = height;
      const tz = Math.cos(a) * radius * coils * Math.PI * 2;
      const tl = Math.hypot(tx, ty, tz) || 1;
      const T = [tx / tl, ty / tl, tz / tl];
      let rx = Math.cos(a), ry = 0, rz = Math.sin(a);
      const dot = rx * T[0] + ry * T[1] + rz * T[2];
      rx -= dot * T[0]; ry -= dot * T[1]; rz -= dot * T[2];
      const rl = Math.hypot(rx, ry, rz) || 1;
      rx /= rl; ry /= rl; rz /= rl;
      const bx = T[1] * rz - T[2] * ry;
      const by = T[2] * rx - T[0] * rz;
      const bz = T[0] * ry - T[1] * rx;

      const ring = [];
      for (let j = 0; j < radialSegs; j++) {
        const p = (j * Math.PI * 2) / radialSegs;
        const cp = Math.cos(p), sp = Math.sin(p);
        const nx = rx * cp + bx * sp;
        const ny = ry * cp + by * sp;
        const nz = rz * cp + bz * sp;
        ring.push({
          p: [cx + nx * wireRadius, y + ny * wireRadius, cz + nz * wireRadius],
          n: [nx, ny, nz]
        });
      }
      rings.push(ring);
    }
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < radialSegs; j++) {
        const jn = (j + 1) % radialSegs;
        const a = rings[i][j], b = rings[i][jn], c = rings[i + 1][jn], d = rings[i + 1][j];
        this.pushQuad(out, a.p, b.p, c.p, d.p, [i / tubularSegs, j / radialSegs], [i / tubularSegs, (j + 1) / radialSegs], [(i + 1) / tubularSegs, (j + 1) / radialSegs], [(i + 1) / tubularSegs, j / radialSegs], a.n, b.n, c.n, d.n);
      }
    }
    return new Float32Array(out);
  },

  // Curved flared wheel arch eyebrow along X-side (centered at wheel axle Y/Z)
  wheelArchFlare(innerR = 0.455, outerR = 0.545, widthX = 0.068, startDeg = -14, endDeg = 194, segs = 22, sideSign = 1) {
    const loops = [];
    const a0 = (startDeg * Math.PI) / 180;
    const a1 = (endDeg * Math.PI) / 180;
    for (let i = 0; i <= segs; i++) {
      const a = a0 + ((a1 - a0) * i) / segs;
      const cy = Math.sin(a);
      const cz = Math.cos(a);
      const xi = 0;
      const xo = sideSign * widthX;
      const pts = sideSign > 0
        ? [
            [xi, cy * innerR, cz * innerR],
            [xo * 0.92, cy * (innerR + 0.016), cz * (innerR + 0.016)],
            [xo, cy * (innerR + (outerR - innerR) * 0.55), cz * (innerR + (outerR - innerR) * 0.55)],
            [xo * 0.35, cy * outerR, cz * outerR],
            [xi, cy * outerR, cz * outerR]
          ]
        : [
            [xi, cy * outerR, cz * outerR],
            [xo * 0.35, cy * outerR, cz * outerR],
            [xo, cy * (innerR + (outerR - innerR) * 0.55), cz * (innerR + (outerR - innerR) * 0.55)],
            [xo * 0.92, cy * (innerR + 0.016), cz * (innerR + 0.016)],
            [xi, cy * innerR, cz * innerR]
          ];
      loops.push(pts);
    }
    return this.loftLoops(loops, true, true, true);
  }
};
