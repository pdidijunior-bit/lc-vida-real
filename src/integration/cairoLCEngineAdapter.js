import { Math3D } from '../core/Math3D.js';
import { attachStaticGeometryToBone } from '../characters/shared/skinningUtils.js';
import { createSkinnedMeshPart } from '../characters/shared/rigSkinningRuntime.js';

/**
 * Bridges CAIRO 3D skinned character rigs (Male Kairo / Female Maya) into
 * LC ENGINE's native WebGL 1.0 `dynamicObjects` pipeline using zero-allocation
 * 4-bone CPU Linear Blend Skinning (LBS).
 */
export class CairoLCEngineAdapter {
  constructor(engine, rigOrManager) {
    this.engine = engine ?? null;
    if (rigOrManager && typeof rigOrManager.setGender === 'function') {
      this.characterManager = rigOrManager;
      this.rig = rigOrManager.activeRig;
    } else {
      this.characterManager = null;
      this.rig = rigOrManager ?? null;
    }

    this.modelMatrix = Math3D.identity();
    this.dynamicObjects = [];
    this._attached = false;
    this._partEntries = [];
    this._footPos = [0, 0, 0];
    this._facingYaw = 0;

    this._rebuildDynamicEntries();
  }

  get variant() {
    return this.rig?.variant ?? 'male';
  }

  get name() {
    return this.rig?.name ?? 'Kairo';
  }

  get heightMeters() {
    return this.rig?.heightMeters ?? 1.78;
  }

  get bones() {
    return this.rig?.bones ?? [];
  }

  get boneMap() {
    return this.rig?.boneMap ?? {};
  }

  get headVisible() {
    return this.rig?.headVisible ?? true;
  }

  getTriangleCount() {
    return this.rig?.getTriangleCount?.() ?? 0;
  }

  setRig(nextRig) {
    if (!nextRig) return;
    const wasAttached = this._attached;
    const prevHeadVisible = this.headVisible;
    if (wasAttached) this.detachFromEngine();
    this.rig = nextRig;
    this._rebuildDynamicEntries();
    this.setHeadVisible(prevHeadVisible);
    this.updateTransform(this._footPos, this._facingYaw);
    this.updateSkinning();
    if (wasAttached) this.attachToEngine();
  }

  syncRigParts() {
    if (!this.rig) return;
    if (this._partEntries.length !== this.rig.skinnedMeshes.length) {
      const wasAttached = this._attached;
      if (wasAttached) this.detachFromEngine();
      this._rebuildDynamicEntries();
      if (wasAttached) this.attachToEngine();
    } else {
      for (let i = 0; i < this._partEntries.length; i++) {
        const entry = this._partEntries[i];
        const part = this.rig.skinnedMeshes[i];
        if (entry.part !== part) {
          entry.part = part;
        }
        const neededFloats = part.vertexCount * 8;
        if (!entry.dyn.geometry || entry.dyn.geometry.length !== neededFloats) {
          entry.dyn.geometry = new Float32Array(neededFloats);
        }
        entry.dyn.colors = part.colors ?? null;
        entry.dyn.material = part.material;
        entry.dyn.visible = part.visible !== false;
        part._dirtyGeometry = false;
      }
    }
    this.updateSkinning();
  }

  _rebuildDynamicEntries() {
    this._partEntries = [];
    this.dynamicObjects = [];
    if (!this.rig?.skinnedMeshes) return;

    for (let i = 0; i < this.rig.skinnedMeshes.length; i++) {
      const part = this.rig.skinnedMeshes[i];
      const dyn = {
        name: part.name,
        geometry: new Float32Array(part.vertexCount * 8),
        colors: part.colors ?? null,
        material: part.material,
        model: this.modelMatrix,
        visible: part.visible !== false
      };
      part._dirtyGeometry = false;
      this._partEntries.push({ part, dyn });
      this.dynamicObjects.push(dyn);
    }
  }

  attachToEngine() {
    if (!this.engine || this._attached) return;
    for (let i = 0; i < this.dynamicObjects.length; i++) {
      this.engine.addDynamicObject(this.dynamicObjects[i]);
    }
    this._attached = true;
  }

  detachFromEngine() {
    if (!this.engine || !this._attached) return;
    for (let i = 0; i < this.dynamicObjects.length; i++) {
      this.engine.removeDynamicObject(this.dynamicObjects[i]);
    }
    this._attached = false;
  }

  /**
   * Future-proof hook to attach custom clothing or accessories to a skeleton bone
   * without touching core anatomical mesh generation.
   */
  attachCustomMeshPart(name, geometry, boneName = 'Chest', material, group = 'clothing') {
    if (!this.rig) return null;
    const skinned = attachStaticGeometryToBone(geometry, boneName);
    const part = createSkinnedMeshPart(name, skinned, material, group);
    this.rig.skinnedMeshes.push(part);
    const dyn = {
      name: part.name,
      geometry: new Float32Array(part.vertexCount * 8),
      colors: part.colors ?? null,
      material: part.material,
      model: this.modelMatrix,
      visible: part.visible !== false
    };
    this._partEntries.push({ part, dyn });
    this.dynamicObjects.push(dyn);
    if (this._attached && this.engine) {
      this.engine.addDynamicObject(dyn);
    }
    this.updateSkinning();
    return part;
  }

  setHeadVisible(visible) {
    let becameVisible = false;
    this.rig?.setHeadVisible?.(visible);
    for (let i = 0; i < this._partEntries.length; i++) {
      const entry = this._partEntries[i];
      const nextVis = entry.part.visible !== false;
      if (nextVis && !entry.dyn.visible) {
        becameVisible = true;
      }
      entry.dyn.visible = nextVis;
    }
    if (becameVisible) {
      this.updateSkinning();
    }
  }

  updateWorldMatrices() {
    this.rig?.updateWorldMatrices?.();
  }

  updateTransform(footPosition, facingYaw = 0) {
    if (footPosition) {
      this._footPos[0] = footPosition[0];
      this._footPos[1] = footPosition[1];
      this._footPos[2] = footPosition[2];
    }
    this._facingYaw = facingYaw;

    const c = Math.cos(facingYaw);
    const s = Math.sin(facingYaw);
    const m = this.modelMatrix;
    m[0] = c;   m[1] = 0;  m[2] = -s;  m[3] = 0;
    m[4] = 0;   m[5] = 1;  m[6] = 0;   m[7] = 0;
    m[8] = s;   m[9] = 0;  m[10] = c;  m[11] = 0;
    m[12] = this._footPos[0];
    m[13] = this._footPos[1];
    m[14] = this._footPos[2];
    m[15] = 1;
  }

  updateTransformMatrix(mat4) {
    if (!mat4 || mat4.length < 16) return;
    this.modelMatrix.set(mat4);
    this._footPos[0] = mat4[12];
    this._footPos[1] = mat4[13];
    this._footPos[2] = mat4[14];
  }

  updateSkinning() {
    const rig = this.rig;
    if (!rig) return;

    rig.updateWorldMatrices();
    const bones = rig.bones;

    for (let p = 0; p < this._partEntries.length; p++) {
      const entry = this._partEntries[p];
      const part = entry.part;
      const dyn = entry.dyn;
      dyn.visible = part.visible !== false;
      dyn.material = part.material;
      dyn.colors = part.colors ?? null;

      if (part._dirtyGeometry || dyn.geometry.length !== part.vertexCount * 8) {
        dyn.geometry = new Float32Array(part.vertexCount * 8);
        part._dirtyGeometry = false;
      }

      if (!dyn.visible) continue;

      const vCount = part.vertexCount;
      const pos = part.positions;
      const norm = part.normals;
      const uvs = part.uvs;
      const sIdx = part.skinIndices;
      const sWgt = part.skinWeights;
      const dst = dyn.geometry;

      for (let v = 0; v < vCount; v++) {
        const i3 = v * 3;
        const i2 = v * 2;
        const i4 = v * 4;
        const o8 = v * 8;

        const px = pos[i3];
        const py = pos[i3 + 1];
        const pz = pos[i3 + 2];
        const nx = norm[i3];
        const ny = norm[i3 + 1];
        const nz = norm[i3 + 2];

        const w0 = sWgt[i4];
        const w1 = sWgt[i4 + 1];
        const w2 = sWgt[i4 + 2];
        const w3 = sWgt[i4 + 3];

        let ox = 0, oy = 0, oz = 0;
        let onx = 0, ony = 0, onz = 0;

        if (w1 <= 1e-5 && w2 <= 1e-5 && w3 <= 1e-5) {
          if (w0 > 1e-5) {
            const e = bones[sIdx[i4]].skinMatrix.elements;
            ox = (e[0] * px + e[4] * py + e[8] * pz + e[12]) * w0;
            oy = (e[1] * px + e[5] * py + e[9] * pz + e[13]) * w0;
            oz = (e[2] * px + e[6] * py + e[10] * pz + e[14]) * w0;
            onx = e[0] * nx + e[4] * ny + e[8] * nz;
            ony = e[1] * nx + e[5] * ny + e[9] * nz;
            onz = e[2] * nx + e[6] * ny + e[10] * nz;
          } else {
            ox = px; oy = py; oz = pz;
            onx = nx; ony = ny; onz = nz;
          }
        } else {
          let weightSum = 0;
          if (w0 > 1e-5) {
            const e = bones[sIdx[i4]].skinMatrix.elements;
            ox += (e[0] * px + e[4] * py + e[8] * pz + e[12]) * w0;
            oy += (e[1] * px + e[5] * py + e[9] * pz + e[13]) * w0;
            oz += (e[2] * px + e[6] * py + e[10] * pz + e[14]) * w0;
            onx += (e[0] * nx + e[4] * ny + e[8] * nz) * w0;
            ony += (e[1] * nx + e[5] * ny + e[9] * nz) * w0;
            onz += (e[2] * nx + e[6] * ny + e[10] * nz) * w0;
            weightSum += w0;
          }
          if (w1 > 1e-5) {
            const e = bones[sIdx[i4 + 1]].skinMatrix.elements;
            ox += (e[0] * px + e[4] * py + e[8] * pz + e[12]) * w1;
            oy += (e[1] * px + e[5] * py + e[9] * pz + e[13]) * w1;
            oz += (e[2] * px + e[6] * py + e[10] * pz + e[14]) * w1;
            onx += (e[0] * nx + e[4] * ny + e[8] * nz) * w1;
            ony += (e[1] * nx + e[5] * ny + e[9] * nz) * w1;
            onz += (e[2] * nx + e[6] * ny + e[10] * nz) * w1;
            weightSum += w1;
          }
          if (w2 > 1e-5) {
            const e = bones[sIdx[i4 + 2]].skinMatrix.elements;
            ox += (e[0] * px + e[4] * py + e[8] * pz + e[12]) * w2;
            oy += (e[1] * px + e[5] * py + e[9] * pz + e[13]) * w2;
            oz += (e[2] * px + e[6] * py + e[10] * pz + e[14]) * w2;
            onx += (e[0] * nx + e[4] * ny + e[8] * nz) * w2;
            ony += (e[1] * nx + e[5] * ny + e[9] * nz) * w2;
            onz += (e[2] * nx + e[6] * ny + e[10] * nz) * w2;
            weightSum += w2;
          }
          if (w3 > 1e-5) {
            const e = bones[sIdx[i4 + 3]].skinMatrix.elements;
            ox += (e[0] * px + e[4] * py + e[8] * pz + e[12]) * w3;
            oy += (e[1] * px + e[5] * py + e[9] * pz + e[13]) * w3;
            oz += (e[2] * px + e[6] * py + e[10] * pz + e[14]) * w3;
            onx += (e[0] * nx + e[4] * ny + e[8] * nz) * w3;
            ony += (e[1] * nx + e[5] * ny + e[9] * nz) * w3;
            onz += (e[2] * nx + e[6] * ny + e[10] * nz) * w3;
            weightSum += w3;
          }
          if (weightSum < 1e-5) {
            ox = px; oy = py; oz = pz;
            onx = nx; ony = ny; onz = nz;
          }
        }

        const nLen = Math.sqrt(onx * onx + ony * ony + onz * onz) || 1;
        dst[o8] = ox;
        dst[o8 + 1] = oy;
        dst[o8 + 2] = oz;
        dst[o8 + 3] = onx / nLen;
        dst[o8 + 4] = ony / nLen;
        dst[o8 + 5] = onz / nLen;
        dst[o8 + 6] = uvs[i2];
        dst[o8 + 7] = uvs[i2 + 1];
      }
    }
  }

  dispose() {
    this.detachFromEngine();
    this._partEntries = [];
    this.dynamicObjects = [];
  }
}
