/**
 * Hierarchical 3D transform node for LC-VEHICLES.
 * Zero-allocation world matrix propagation compatible with LC ENGINE column-major mat4 layout.
 */
export class VehicleNode {
  constructor(name = 'node') {
    this.name = name;
    this.parent = null;
    this.children = [];
    this.position = new Float32Array([0, 0, 0]);
    this.rotation = new Float32Array([0, 0, 0]); // Euler XYZ applied in Y -> X -> Z order matching Math3D.compose
    this.scale = new Float32Array([1, 1, 1]);
    this.localMatrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    this.worldMatrix = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    this.visible = true;
    this._dirty = true;
  }

  addChild(child) {
    if (!child || child === this) return child;
    if (child.parent && child.parent !== this) {
      const idx = child.parent.children.indexOf(child);
      if (idx >= 0) child.parent.children.splice(idx, 1);
    }
    if (!this.children.includes(child)) {
      this.children.push(child);
    }
    child.parent = this;
    child._dirty = true;
    return child;
  }

  setPosition(x, y, z) {
    this.position[0] = x;
    this.position[1] = y;
    this.position[2] = z;
    this._dirty = true;
  }

  setRotation(rx, ry, rz) {
    this.rotation[0] = rx;
    this.rotation[1] = ry;
    this.rotation[2] = rz;
    this._dirty = true;
  }

  setScale(sx, sy, sz) {
    this.scale[0] = sx;
    this.scale[1] = sy;
    this.scale[2] = sz;
    this._dirty = true;
  }

  _updateLocalMatrix() {
    const px = this.position[0], py = this.position[1], pz = this.position[2];
    const rx = this.rotation[0], ry = this.rotation[1], rz = this.rotation[2];
    const sx = this.scale[0], sy = this.scale[1], sz = this.scale[2];

    const cx = Math.cos(rx), sxr = Math.sin(rx);
    const cy = Math.cos(ry), syr = Math.sin(ry);
    const cz = Math.cos(rz), szr = Math.sin(rz);

    const r00 = cy * cz + syr * sxr * szr;
    const r01 = cx * szr;
    const r02 = -syr * cz + cy * sxr * szr;

    const r10 = -cy * szr + syr * sxr * cz;
    const r11 = cx * cz;
    const r12 = syr * szr + cy * sxr * cz;

    const r20 = syr * cx;
    const r21 = -sxr;
    const r22 = cy * cx;

    const m = this.localMatrix;
    m[0] = r00 * sx; m[1] = r01 * sx; m[2] = r02 * sx; m[3] = 0;
    m[4] = r10 * sy; m[5] = r11 * sy; m[6] = r12 * sy; m[7] = 0;
    m[8] = r20 * sz; m[9] = r21 * sz; m[10] = r22 * sz; m[11] = 0;
    m[12] = px;      m[13] = py;      m[14] = pz;      m[15] = 1;
    this._dirty = false;
  }

  updateWorldMatrix(parentWorld = null, force = false) {
    const needUpdate = force || this._dirty;
    if (this._dirty) this._updateLocalMatrix();
    if (needUpdate) {
      if (parentWorld) {
        const a = parentWorld;
        const b = this.localMatrix;
        const out = this.worldMatrix;
        for (let c = 0; c < 4; c++) {
          const c4 = c * 4;
          const b0 = b[c4], b1 = b[c4 + 1], b2 = b[c4 + 2], b3 = b[c4 + 3];
          out[c4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
          out[c4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
          out[c4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
          out[c4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
        }
      } else {
        this.worldMatrix.set(this.localMatrix);
      }
    }
    for (let i = 0; i < this.children.length; i++) {
      this.children[i].updateWorldMatrix(this.worldMatrix, needUpdate);
    }
  }

  localToWorldPoint(localPt, out = [0, 0, 0]) {
    const m = this.worldMatrix;
    const x = localPt[0], y = localPt[1], z = localPt[2];
    out[0] = m[0] * x + m[4] * y + m[8] * z + m[12];
    out[1] = m[1] * x + m[5] * y + m[9] * z + m[13];
    out[2] = m[2] * x + m[6] * y + m[10] * z + m[14];
    return out;
  }
}
