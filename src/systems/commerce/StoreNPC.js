import { SpatialTransform } from '../../core/WorldSpace.js';
import { Math3D } from '../../core/Math3D.js';
import { createSharedTextureAtlas } from '../../characters/textures/characterTextures.js';
import { createMaleCharacterRig } from '../../characters/male/maleAnatomyMesh.js';
import { createFemaleCharacterRig } from '../../characters/female/femaleAnatomyMesh.js';
import { CharacterAnimator } from '../../characters/animations/animations.js';

/**
 * NPC Atendente CAIRO 3D posicionado atrás do balcão dos estabelecimentos comerciais.
 * - Camisa verde uniforme do estabelecimento
 * - Rótulo flutuante azul "ATENDENTE" projetado para o ecrã
 * - Skinning otimizado apenas quando o jogador está próximo (<= 34m)
 */
export class StoreNPC {
  constructor(engine, options = {}) {
    this.engine = engine ?? null;
    this.gl = engine?.gl ?? null;
    this.atlas = options.atlas ?? createSharedTextureAtlas(this.gl);
    this._ownsAtlas = !options.atlas;
    this.attendants = [];
    this._labelLayer = null;
    this._scratchVec = [0, 0, 0];

    if (typeof document !== 'undefined' && typeof document.getElementById === 'function') {
      const existingLayer = document.getElementById('npc-labels-layer');
      if (existingLayer) {
        this._labelLayer = existingLayer;
      } else {
        const container = document.getElementById('game-container');
        if (container && typeof document.createElement === 'function') {
          const layer = document.createElement('div');
          layer.id = 'npc-labels-layer';
          layer.className = 'npc-labels-layer';
          layer.setAttribute('aria-hidden', 'true');
          container.appendChild(layer);
          this._labelLayer = layer;
        }
      }
    }
  }

  registerFromFacility(facility) {
    const spec = facility?.npcAttendantSpec;
    if (!spec) return null;

    const tf = new SpatialTransform(
      [facility.position.x, facility.position.y ?? 0, facility.position.z],
      [0, facility.rotationY ?? 0, 0],
      [1, 1, 1]
    );
    const worldPos = tf.localToWorld([spec.localX, spec.floorY, spec.localZ]);
    const worldYaw = (facility.rotationY ?? 0) + (spec.localYaw ?? Math.PI);

    const variant = spec.variant === 'female' ? 'female' : 'male';
    const hairStyle = variant === 'female' ? 'boxBraidsMediasF' : 'afro';
    const skinTone = spec.skinTone ?? 'castanho_medio';
    const rig = variant === 'female'
      ? createFemaleCharacterRig(hairStyle, 'preto_natural', skinTone, this.atlas)
      : createMaleCharacterRig(hairStyle, 'preto_natural', skinTone, this.atlas);

    // Uniforme verde do atendente (camisa verde profissional com textura desacoplada para cor nítida)
    if (rig.materials?.shirt) {
      rig.materials.shirt.texture = null;
      rig.materials.shirt.color = [0.09, 0.56, 0.30];
      rig.materials.shirt.sheenColor = [0.18, 0.78, 0.46];
      rig.materials.shirt.roughness = 0.78;
    }

    const animator = new CharacterAnimator(rig);
    const modelMatrix = Math3D.identity();
    const c = Math.cos(worldYaw);
    const s = Math.sin(worldYaw);
    modelMatrix[0] = c;  modelMatrix[1] = 0; modelMatrix[2] = -s; modelMatrix[3] = 0;
    modelMatrix[4] = 0;  modelMatrix[5] = 1; modelMatrix[6] = 0;  modelMatrix[7] = 0;
    modelMatrix[8] = s;  modelMatrix[9] = 0; modelMatrix[10] = c; modelMatrix[11] = 0;
    modelMatrix[12] = worldPos[0];
    modelMatrix[13] = worldPos[1];
    modelMatrix[14] = worldPos[2];
    modelMatrix[15] = 1;

    const dynEntries = [];
    for (let i = 0; i < rig.skinnedMeshes.length; i++) {
      const part = rig.skinnedMeshes[i];
      if (!part.visible) continue;
      const dyn = {
        name: `NPC_${facility.id}_${part.name}`,
        geometry: new Float32Array(part.vertexCount * 8),
        colors: part.colors ?? null,
        material: part.material,
        model: modelMatrix,
        visible: true,
        cullGroup: { center: [worldPos[0], worldPos[1] + 0.95, worldPos[2]], radius: 1.5 },
        maxDistSq: 56 * 56
      };
      dynEntries.push({ part, dyn });
      this.engine?.addWorldDynamicObject?.(dyn);
    }

    let labelEl = null;
    if (this._labelLayer && typeof document !== 'undefined') {
      labelEl = document.createElement('div');
      labelEl.className = 'npc-attendant-label';
      labelEl.textContent = 'ATENDENTE';
      labelEl.hidden = true;
      this._labelLayer.appendChild(labelEl);
    }

    const entry = {
      id: `${facility.id}_attendant`,
      facilityId: facility.id,
      facilityName: facility.name,
      category: facility.category,
      type: facility.type,
      position: [worldPos[0], worldPos[1], worldPos[2]],
      yaw: worldYaw,
      rig,
      animator,
      dynEntries,
      labelEl,
      _skinnedOnce: false
    };

    // Pose idle inicial
    animator.update(0.016, { state: 'idle' });
    this._updateSkinningForEntry(entry);
    entry._skinnedOnce = true;

    this.attendants.push(entry);
    return entry;
  }

  _updateSkinningForEntry(entry) {
    const rig = entry.rig;
    rig.updateWorldMatrices();
    const bones = rig.bones;
    for (let p = 0; p < entry.dynEntries.length; p++) {
      const { part, dyn } = entry.dynEntries[p];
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
        const px = pos[i3], py = pos[i3 + 1], pz = pos[i3 + 2];
        const nx = norm[i3], ny = norm[i3 + 1], nz = norm[i3 + 2];

        const w0 = sWgt[i4], w1 = sWgt[i4 + 1], w2 = sWgt[i4 + 2], w3 = sWgt[i4 + 3];
        let ox = 0, oy = 0, oz = 0, onx = 0, ony = 0, onz = 0;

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
          let wsum = 0;
          const weights = [w0, w1, w2, w3];
          for (let k = 0; k < 4; k++) {
            const wk = weights[k];
            if (wk <= 1e-5) continue;
            const e = bones[sIdx[i4 + k]].skinMatrix.elements;
            ox += (e[0] * px + e[4] * py + e[8] * pz + e[12]) * wk;
            oy += (e[1] * px + e[5] * py + e[9] * pz + e[13]) * wk;
            oz += (e[2] * px + e[6] * py + e[10] * pz + e[14]) * wk;
            onx += (e[0] * nx + e[4] * ny + e[8] * nz) * wk;
            ony += (e[1] * nx + e[5] * ny + e[9] * nz) * wk;
            onz += (e[2] * nx + e[6] * ny + e[10] * nz) * wk;
            wsum += wk;
          }
          if (wsum < 1e-5) {
            ox = px; oy = py; oz = pz;
            onx = nx; ony = ny; onz = nz;
          }
        }
        const nLen = Math.hypot(onx, ony, onz) || 1;
        dst[o8] = ox; dst[o8 + 1] = oy; dst[o8 + 2] = oz;
        dst[o8 + 3] = onx / nLen; dst[o8 + 4] = ony / nLen; dst[o8 + 5] = onz / nLen;
        dst[o8 + 6] = uvs[i2]; dst[o8 + 7] = uvs[i2 + 1];
      }
    }
  }

  getNearestAttendant(playerPos, maxDistM = 4.6) {
    if (!playerPos) return null;
    let best = null;
    let bestDistSq = maxDistM * maxDistM;
    for (let i = 0; i < this.attendants.length; i++) {
      const a = this.attendants[i];
      const dx = playerPos[0] - a.position[0];
      const dz = playerPos[2] - a.position[2];
      const dy = Math.abs(playerPos[1] - a.position[1]);
      if (dy > 2.4) continue;
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = { attendant: a, distance: Math.sqrt(dSq) };
      }
    }
    return best;
  }

  setInteriorOcclusionPaused(paused) {
    const hide = Boolean(paused);
    if (this._occludedByInterior === hide) return;
    this._occludedByInterior = hide;
    for (let i = 0; i < this.attendants.length; i++) {
      const a = this.attendants[i];
      for (let d = 0; d < a.dynEntries.length; d++) {
        a.dynEntries[d].dyn.visible = !hide;
      }
      if (hide && a.labelEl) {
        a.labelEl.hidden = true;
      }
    }
  }

  update(dt, playerPos, modalOpen = false, insideInterior = false) {
    this.setInteriorOcclusionPaused(insideInterior);
    if (insideInterior) return;

    const vp = this.engine?._vpMatrix;
    const canvas = this.engine?.canvas;
    const rect = canvas?.getBoundingClientRect?.();
    const px = playerPos?.[0] ?? 99999;
    const pz = playerPos?.[2] ?? 99999;

    for (let i = 0; i < this.attendants.length; i++) {
      const a = this.attendants[i];
      const dx = px - a.position[0];
      const dz = pz - a.position[2];
      const distSq = dx * dx + dz * dz;

      if (distSq <= 34 * 34) {
        a.animator.update(dt, { state: 'idle' });
        this._updateSkinningForEntry(a);
      }

      if (a.labelEl) {
        if (modalOpen || !vp || !rect || rect.width < 2 || distSq > 26 * 26) {
          a.labelEl.hidden = true;
          continue;
        }
        const hx = a.position[0];
        const hy = a.position[1] + 2.04;
        const hz = a.position[2];
        const cw = vp[3] * hx + vp[7] * hy + vp[11] * hz + vp[15];
        if (cw <= 0.15) {
          a.labelEl.hidden = true;
          continue;
        }
        const ndcX = (vp[0] * hx + vp[4] * hy + vp[8] * hz + vp[12]) / cw;
        const ndcY = (vp[1] * hx + vp[5] * hy + vp[9] * hz + vp[13]) / cw;
        if (Math.abs(ndcX) > 1.05 || Math.abs(ndcY) > 1.05) {
          a.labelEl.hidden = true;
          continue;
        }
        const screenX = (ndcX * 0.5 + 0.5) * rect.width;
        const screenY = (0.5 - ndcY * 0.5) * rect.height;
        a.labelEl.hidden = false;
        a.labelEl.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    }
  }

  dispose() {
    for (const a of this.attendants) {
      for (const { dyn } of a.dynEntries) {
        this.engine?.removeWorldDynamicObject?.(dyn);
      }
      a.rig?.dispose?.();
      a.labelEl?.remove?.();
    }
    this.attendants.length = 0;
    this._labelLayer?.remove?.();
    this._labelLayer = null;
    if (this._ownsAtlas) {
      this.atlas?.dispose?.();
    }
  }
}
