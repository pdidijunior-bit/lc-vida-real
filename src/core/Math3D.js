export class Math3D {
  static identity() {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  static multiply(a, b) {
    return this.multiplyInto(a, b, new Float32Array(16));
  }

  static multiplyInto(a, b, out) {
    for (let c = 0; c < 4; c++) {
      const c4 = c * 4;
      const b0 = b[c4];
      const b1 = b[c4 + 1];
      const b2 = b[c4 + 2];
      const b3 = b[c4 + 3];
      for (let r = 0; r < 4; r++) {
        out[c4 + r] =
          a[r] * b0 +
          a[4 + r] * b1 +
          a[8 + r] * b2 +
          a[12 + r] * b3;
      }
    }
    return out;
  }

  static perspective(fov, aspect, near, far) {
    const f = 1 / Math.tan(fov / 2);
    const q = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * q, -1,
      0, 0, 2 * far * near * q, 0
    ]);
  }

  static translation(x, y, z) {
    const m = this.identity();
    m[12] = x;
    m[13] = y;
    m[14] = z;
    return m;
  }

  static scale(x, y, z) {
    const m = this.identity();
    m[0] = x;
    m[5] = y;
    m[10] = z;
    return m;
  }

  static rotationX(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
  }

  static rotationY(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
  }

  static rotationZ(a) {
    const c = Math.cos(a), s = Math.sin(a);
    return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  }

  static composeInto(position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], out = new Float32Array(16)) {
    const px = position[0], py = position[1], pz = position[2];
    const rx = rotation[0], ry = rotation[1], rz = rotation[2];
    const sx = scale[0], sy = scale[1], sz = scale[2];

    if (rx === 0 && ry === 0 && rz === 0) {
      out[0] = sx; out[1] = 0; out[2] = 0; out[3] = 0;
      out[4] = 0; out[5] = sy; out[6] = 0; out[7] = 0;
      out[8] = 0; out[9] = 0; out[10] = sz; out[11] = 0;
      out[12] = px; out[13] = py; out[14] = pz; out[15] = 1;
      return out;
    }

    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cz = Math.cos(rz), szr = Math.sin(rz);

    // Exact column-major expansion of T(pos) * Ry(ry) * Rx(rx) * Rz(rz) * S(scale)
    out[0] = (cy * cz + syr * sxr * szr) * sx;
    out[1] = (cx * szr) * sx;
    out[2] = (-syr * cz + cy * sxr * szr) * sx;
    out[3] = 0;

    out[4] = (-cy * szr + syr * sxr * cz) * sy;
    out[5] = (cx * cz) * sy;
    out[6] = (syr * szr + cy * sxr * cz) * sy;
    out[7] = 0;

    out[8] = (syr * cx) * sz;
    out[9] = -sxr * sz;
    out[10] = (cy * cx) * sz;
    out[11] = 0;

    out[12] = px;
    out[13] = py;
    out[14] = pz;
    out[15] = 1;
    return out;
  }

  static compose(position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
    return this.composeInto(position, rotation, scale, new Float32Array(16));
  }

  static lookAt(eye, target, up = [0, 1, 0]) {
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0]
    ];
    const norm = v => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    };
    const z = norm(sub(eye, target));
    const x = norm(cross(up, z));
    const y = cross(z, x);
    return new Float32Array([
      x[0], y[0], z[0], 0,
      x[1], y[1], z[1], 0,
      x[2], y[2], z[2], 0,
      -(x[0] * eye[0] + x[1] * eye[1] + x[2] * eye[2]),
      -(y[0] * eye[0] + y[1] * eye[1] + y[2] * eye[2]),
      -(z[0] * eye[0] + z[1] * eye[1] + z[2] * eye[2]),
      1
    ]);
  }

  static normalize(v) {
    const l = Math.hypot(...v) || 1;
    return v.map(n => n / l);
  }
}
