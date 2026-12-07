export class Vec3 {
  static create(x = 0, y = 0, z = 0) {
    return [x, y, z];
  }

  static copy(out, a) {
    out[0] = a[0];
    out[1] = a[1];
    out[2] = a[2];
    return out;
  }

  static set(out, x, y, z) {
    out[0] = x;
    out[1] = y;
    out[2] = z;
    return out;
  }

  static add(out, a, b) {
    out[0] = a[0] + b[0];
    out[1] = a[1] + b[1];
    out[2] = a[2] + b[2];
    return out;
  }

  static sub(out, a, b) {
    out[0] = a[0] - b[0];
    out[1] = a[1] - b[1];
    out[2] = a[2] - b[2];
    return out;
  }

  static scale(out, a, s) {
    out[0] = a[0] * s;
    out[1] = a[1] * s;
    out[2] = a[2] * s;
    return out;
  }

  static addScaled(out, a, b, s) {
    out[0] = a[0] + b[0] * s;
    out[1] = a[1] + b[1] * s;
    out[2] = a[2] + b[2] * s;
    return out;
  }

  static dot(a, b) {
    return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  }

  static cross(out, a, b) {
    const ax = a[0], ay = a[1], az = a[2];
    const bx = b[0], by = b[1], bz = b[2];
    out[0] = ay * bz - az * by;
    out[1] = az * bx - ax * bz;
    out[2] = ax * by - ay * bx;
    return out;
  }

  static lengthSq(a) {
    return a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
  }

  static length(a) {
    return Math.hypot(a[0], a[1], a[2]);
  }

  static distance(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  }

  static normalize(out, a) {
    const len = Math.hypot(a[0], a[1], a[2]);
    if (len < 1e-8) {
      out[0] = 0;
      out[1] = 0;
      out[2] = 0;
      return out;
    }
    const inv = 1 / len;
    out[0] = a[0] * inv;
    out[1] = a[1] * inv;
    out[2] = a[2] * inv;
    return out;
  }

  static lerp(out, a, b, t) {
    out[0] = a[0] + (b[0] - a[0]) * t;
    out[1] = a[1] + (b[1] - a[1]) * t;
    out[2] = a[2] + (b[2] - a[2]) * t;
    return out;
  }

  static projectOnPlane(out, v, normal) {
    const d = Vec3.dot(v, normal);
    out[0] = v[0] - normal[0] * d;
    out[1] = v[1] - normal[1] * d;
    out[2] = v[2] - normal[2] * d;
    return out;
  }
}
