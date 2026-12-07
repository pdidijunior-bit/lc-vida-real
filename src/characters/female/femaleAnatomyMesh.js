import { FEMALE_SKELETON_SPEC } from '../skeleton/femaleSkeletonSpec.js';
import { createCharacterMaterials } from '../materials/characterMaterials.js';
import { buildHairGeometry } from '../customization/hairStyles.js';
import { mergeGeometries } from '../shared/geometryPrimitives.js';
import {
  attachStaticGeometryToBone,
  buildLoftGeometry,
  makeXZRing
} from '../shared/skinningUtils.js';
import { buildFemaleHeadDetailMeshes } from '../shared/femaleEyesMesh.js';
import { buildFootwearGeometries } from '../shared/footwearMesh.js';
import {
  buildRigSkeleton,
  createSkinnedMeshPart,
  updateBonesWorldMatrices
} from '../shared/rigSkinningRuntime.js';

const MAX_CACHED_HAIR_STYLES = 4;

function buildFemaleTorsoNeckAndHeadSkin() {
  const segs = 40;
  const torsoRings = [];
  const headRings = [];

  const torsoSlices = [
    { y: 0.83, cz: -0.008, rx: 0.138, rz: 0.092, v: 0.0, w: [['Pelvis', 1.0]], hipCurve: 0.35 },
    { y: 0.90, cz: -0.006, rx: 0.142, rz: 0.094, v: 0.08, w: [['Pelvis', 0.90], ['Spine', 0.10]], hipCurve: 0.40 },
    { y: 0.97, cz: 0.002, rx: 0.128, rz: 0.088, v: 0.16, w: [['Pelvis', 0.45], ['Spine', 0.55]], hipCurve: 0.20 },
    { y: 1.04, cz: 0.008, rx: 0.114, rz: 0.086, v: 0.24, w: [['Spine', 0.78], ['Chest', 0.22]], waistCurve: 1.0 },
    { y: 1.115, cz: 0.009, rx: 0.122, rz: 0.090, v: 0.32, w: [['Spine', 0.38], ['Chest', 0.62]] },
    { y: 1.155, cz: 0.008, rx: 0.129, rz: 0.094, v: 0.37, w: [['Chest', 0.78], ['Spine', 0.22]], bustMod: 0.48, bustDrop: -0.005 },
    { y: 1.198, cz: 0.007, rx: 0.136, rz: 0.098, v: 0.42, w: [['Chest', 0.92], ['Spine', 0.08]], bustMod: 0.96, bustDrop: -0.004 },
    { y: 1.242, cz: 0.006, rx: 0.139, rz: 0.097, v: 0.47, w: [['Chest', 0.95], ['Spine', 0.05]], bustMod: 0.78, bustDrop: -0.001 },
    { y: 1.292, cz: 0.003, rx: 0.141, rz: 0.091, v: 0.52, w: [['Chest', 0.92], ['LeftShoulder', 0.04], ['RightShoulder', 0.04]], bustMod: 0.30 },
    { y: 1.345, cz: -0.001, rx: 0.138, rz: 0.084, v: 0.57, w: [['Chest', 0.88], ['LeftShoulder', 0.06], ['RightShoulder', 0.06]] },
    { y: 1.385, cz: -0.006, rx: 0.102, rz: 0.068, v: 0.61, w: [['Chest', 0.74], ['Neck', 0.26]], shoulderBlend: 1.0 },
    { y: 1.420, cz: -0.007, rx: 0.052, rz: 0.050, v: 0.64, w: [['Chest', 0.28], ['Neck', 0.72]] },
    { y: 1.458, cz: -0.005, rx: 0.045, rz: 0.046, v: 0.67, w: [['Neck', 0.72], ['Head', 0.28]] },
    { y: 1.488, cz: 0.000, rx: 0.047, rz: 0.050, v: 0.69, w: [['Neck', 0.35], ['Head', 0.65]] }
  ];

  for (const s of torsoSlices) {
    const pts = makeXZRing(segs, 0, s.y, s.cz, s.rx, s.rz, (theta) => {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const absT = Math.abs(Math.atan2(sinT, cosT));
      let dx = 0;
      let dy = 0;
      let dz = 0;

      if (s.hipCurve) {
        const backGlute = Math.max(0, -cosT) * (0.45 + 0.55 * Math.sin(Math.min(1, Math.abs(sinT) * 1.15) * Math.PI));
        dz -= backGlute * 0.017 * s.hipCurve;
      }
      if (s.waistCurve) {
        const lumbar = Math.max(0, -cosT) * Math.exp(-Math.pow(sinT * 3.5, 2)) * 0.011 * s.waistCurve;
        dz += lumbar;
      }
      if (s.bustMod && absT < 1.18) {
        const bilateral = Math.exp(-Math.pow((absT - 0.44) / 0.29, 2));
        const proj = bilateral * 0.029 * s.bustMod;
        dz += proj;
        dx += Math.sign(sinT) * bilateral * 0.004 * s.bustMod;
        if (s.bustDrop) {
          dy += bilateral * s.bustDrop;
        }
      }
      if (s.bustMod && cosT < -0.2) {
        const spineGroove = Math.max(0, -cosT) * Math.exp(-Math.pow(sinT * 4.5, 2)) * 0.006 * s.bustMod;
        dz += spineGroove;
      }
      if (s.shoulderBlend) {
        dy += Math.abs(sinT) * -0.016 * s.shoulderBlend;
      }

      return [dx, dy, dz];
    });
    torsoRings.push({ points: pts, vCoord: s.v, weights: s.w });
  }

  const seamRing = torsoRings[torsoRings.length - 1];
  headRings.push({
    points: seamRing.points.map((p) => ({ ...p })),
    vCoord: seamRing.vCoord,
    weights: seamRing.weights
  });

  const headSlices = [
    { y: 1.502, cz: 0.006, rx: 0.050, rz: 0.057, v: 0.71, chin: 0.32, jaw: 0.18 },
    { y: 1.515, cz: 0.010, rx: 0.055, rz: 0.065, v: 0.73, chin: 0.50, jaw: 0.35 },
    { y: 1.528, cz: 0.010, rx: 0.059, rz: 0.071, v: 0.745, jaw: 0.40, mouth: -0.18 },
    { y: 1.538, cz: 0.009, rx: 0.061, rz: 0.074, v: 0.76, jaw: 0.35, mouth: 0.38 },
    { y: 1.548, cz: 0.009, rx: 0.064, rz: 0.078, v: 0.775, cheeks: 0.58, mouth: 0.22 },
    { y: 1.557, cz: 0.007, rx: 0.066, rz: 0.080, v: 0.79, cheeks: 0.95, noseTip: 0.90 },
    { y: 1.566, cz: 0.005, rx: 0.068, rz: 0.082, v: 0.81, cheeks: 1.0, noseTip: 1.0 },
    { y: 1.576, cz: 0.004, rx: 0.069, rz: 0.083, v: 0.83, cheeks: 0.75, noseBridge: 0.80, eyeSocket: 0.55 },
    { y: 1.586, cz: 0.003, rx: 0.070, rz: 0.084, v: 0.85, noseBridge: 0.90, eyeSocket: 1.0 },
    { y: 1.596, cz: 0.002, rx: 0.070, rz: 0.085, v: 0.87, noseBridge: 0.55, eyeSocket: 0.55, brow: 0.45 },
    { y: 1.606, cz: 0.001, rx: 0.071, rz: 0.086, v: 0.89, brow: 0.85 },
    { y: 1.624, cz: -0.003, rx: 0.070, rz: 0.085, v: 0.92, brow: 0.15 },
    { y: 1.645, cz: -0.008, rx: 0.067, rz: 0.081, v: 0.95 },
    { y: 1.665, cz: -0.012, rx: 0.057, rz: 0.070, v: 0.975 },
    { y: 1.681, cz: -0.014, rx: 0.036, rz: 0.045, v: 0.99 },
    { y: 1.690, cz: -0.015, rx: 0.013, rz: 0.016, v: 1.0 }
  ];

  for (const h of headSlices) {
    const pts = makeXZRing(segs, 0, h.y, h.cz, h.rx, h.rz, (theta) => {
      const absT = Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta)));
      let dx = 0;
      let dy = 0;
      let dz = 0;

      if (h.chin && absT < 0.46) {
        const m = Math.cos((absT / 0.46) * (Math.PI / 2));
        dz += 0.010 * h.chin * m;
      }
      if (h.jaw && absT > 0.65 && absT < 1.50) {
        const g = Math.exp(-Math.pow((absT - 1.12) / 0.32, 2));
        dx += Math.sign(Math.sin(theta)) * 0.0038 * h.jaw * g;
      }
      if (h.cheeks && absT > 0.34 && absT < 1.24) {
        const c = Math.exp(-Math.pow((absT - 0.70) / 0.28, 2));
        dx += Math.sign(Math.sin(theta)) * 0.0055 * h.cheeks * c;
        dz += 0.0068 * h.cheeks * c;
      }
      if (h.eyeSocket) {
        const e = Math.exp(-Math.pow((absT - 0.37) / 0.14, 2));
        dz -= 0.0120 * h.eyeSocket * e;
      }
      if (h.noseTip && absT < 0.24) {
        const noseProfile = Math.exp(-Math.pow(absT / 0.088, 2));
        const nostrilFlare = Math.exp(-Math.pow((absT - 0.132) / 0.048, 2));
        dz += (0.0175 * noseProfile + 0.006 * nostrilFlare) * h.noseTip;
      }
      if (h.noseBridge && absT < 0.20) {
        const bridge = Math.exp(-Math.pow(absT / 0.075, 2));
        dz += 0.0135 * h.noseBridge * bridge;
      }
      if (h.brow && absT < 0.58) {
        const b = Math.cos((absT / 0.58) * (Math.PI / 2));
        dz += 0.0042 * h.brow * b;
      }
      if (h.mouth !== undefined && absT < 0.36) {
        const m = Math.cos((absT / 0.36) * (Math.PI / 2));
        dz += 0.0055 * h.mouth * m;
      }

      return [dx, dy, dz];
    });

    headRings.push({
      points: pts,
      vCoord: h.v,
      weights: [['Head', 0.94], ['Neck', 0.06]]
    });
  }

  return {
    torsoNeckGeo: buildLoftGeometry(torsoRings, true, false),
    headSkinGeo: buildLoftGeometry(headRings, false, true)
  };
}

function buildFemaleArmAndHandSkin(side) {
  const boneShoulder = side === 1 ? 'LeftShoulder' : 'RightShoulder';
  const boneUpper = side === 1 ? 'LeftUpperArm' : 'RightUpperArm';
  const boneForearm = side === 1 ? 'LeftForearm' : 'RightForearm';
  const boneHand = side === 1 ? 'LeftHand' : 'RightHand';
  const boneFingers = side === 1 ? 'LeftFingers' : 'RightFingers';
  const boneThumb = side === 1 ? 'LeftThumb' : 'RightThumb';

  const parts = [];
  const armSegs = 20;

  const armSlices = [
    { cx: side * 0.200, cy: 0.788, cz: 0.012, rx: 0.011, rz: 0.032, v: 0.0, w: [[boneHand, 0.78], [boneFingers, 0.22]] },
    { cx: side * 0.200, cy: 0.822, cz: 0.010, rx: 0.013, rz: 0.034, v: 0.08, w: [[boneHand, 1.0]] },
    { cx: side * 0.196, cy: 0.865, cz: 0.006, rx: 0.019, rz: 0.025, v: 0.16, w: [[boneHand, 0.55], [boneForearm, 0.45]] },
    { cx: side * 0.193, cy: 0.925, cz: 0.002, rx: 0.024, rz: 0.027, v: 0.28, w: [[boneForearm, 0.92], [boneHand, 0.08]] },
    { cx: side * 0.191, cy: 1.015, cz: -0.002, rx: 0.031, rz: 0.033, v: 0.42, w: [[boneForearm, 1.0]] },
    { cx: side * 0.188, cy: 1.090, cz: -0.006, rx: 0.031, rz: 0.032, v: 0.54, w: [[boneForearm, 0.65], [boneUpper, 0.35]] },
    { cx: side * 0.186, cy: 1.120, cz: -0.008, rx: 0.032, rz: 0.033, v: 0.59, w: [[boneForearm, 0.35], [boneUpper, 0.65]] },
    { cx: side * 0.180, cy: 1.205, cz: -0.008, rx: 0.035, rz: 0.037, v: 0.73, w: [[boneUpper, 0.95], [boneForearm, 0.05]] },
    { cx: side * 0.172, cy: 1.290, cz: -0.008, rx: 0.036, rz: 0.038, v: 0.85, w: [[boneUpper, 0.82], [boneShoulder, 0.18]] },
    { cx: side * 0.155, cy: 1.345, cz: -0.007, rx: 0.034, rz: 0.036, v: 0.94, w: [[boneUpper, 0.48], [boneShoulder, 0.34], ['Chest', 0.18]] },
    { cx: side * 0.120, cy: 1.365, cz: -0.006, rx: 0.031, rz: 0.033, v: 1.0, w: [['Chest', 0.55], [boneShoulder, 0.35], [boneUpper, 0.10]] }
  ];

  const armRings = armSlices.map((s) => ({
    points: makeXZRing(armSegs, s.cx, s.cy, s.cz, s.rx, s.rz),
    vCoord: s.v,
    weights: s.w
  }));
  parts.push(buildLoftGeometry(armRings, true, true));

  const fingerSpecs = [
    { zOff: 0.022, len: 0.068, r: 0.0074 },
    { zOff: 0.007, len: 0.074, r: 0.0076 },
    { zOff: -0.008, len: 0.069, r: 0.0071 },
    { zOff: -0.022, len: 0.055, r: 0.0063 }
  ];

  for (const f of fingerSpecs) {
    const fSegs = 10;
    const baseY = 0.792;
    const baseX = side * 0.200;
    const baseZ = 0.012 + f.zOff;
    const fRings = [
      { points: makeXZRing(fSegs, baseX - side * 0.009, baseY - f.len, baseZ, f.r * 0.62, f.r * 0.62), vCoord: 0.0, weights: [[boneFingers, 1.0]] },
      { points: makeXZRing(fSegs, baseX - side * 0.005, baseY - f.len * 0.66, baseZ, f.r * 0.80, f.r * 0.80), vCoord: 0.35, weights: [[boneFingers, 0.85], [boneHand, 0.15]] },
      { points: makeXZRing(fSegs, baseX - side * 0.002, baseY - f.len * 0.33, baseZ, f.r * 0.93, f.r * 0.93), vCoord: 0.7, weights: [[boneFingers, 0.55], [boneHand, 0.45]] },
      { points: makeXZRing(fSegs, baseX, baseY, baseZ, f.r, f.r), vCoord: 1.0, weights: [[boneHand, 0.78], [boneFingers, 0.22]] }
    ];
    parts.push(buildLoftGeometry(fRings, true, true));
  }

  const thumbSegs = 10;
  const thumbRings = [
    { points: makeXZRing(thumbSegs, side * 0.183, 0.780, 0.060, 0.0066, 0.0066), vCoord: 0.0, weights: [[boneThumb, 1.0]] },
    { points: makeXZRing(thumbSegs, side * 0.188, 0.804, 0.050, 0.0080, 0.0080), vCoord: 0.5, weights: [[boneThumb, 0.75], [boneHand, 0.25]] },
    { points: makeXZRing(thumbSegs, side * 0.195, 0.834, 0.038, 0.0098, 0.0102), vCoord: 1.0, weights: [[boneHand, 0.85], [boneThumb, 0.15]] }
  ];
  parts.push(buildLoftGeometry(thumbRings, true, true));

  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

function buildFemaleLegsSkin() {
  const parts = [];
  const segs = 18;

  for (const side of [-1, 1]) {
    const boneThigh = side === 1 ? 'LeftThigh' : 'RightThigh';
    const boneCalf = side === 1 ? 'LeftCalf' : 'RightCalf';
    const boneFoot = side === 1 ? 'LeftFoot' : 'RightFoot';
    const hx = side * 0.087;

    const slices = [
      { y: 0.075, rx: 0.032, rz: 0.036, cz: -0.010, w: [[boneFoot, 0.45], [boneCalf, 0.55]] },
      { y: 0.16, rx: 0.036, rz: 0.039, cz: -0.011, w: [[boneCalf, 0.92], [boneFoot, 0.08]] },
      { y: 0.32, rx: 0.046, rz: 0.049, cz: -0.011, w: [[boneCalf, 1.0]] },
      { y: 0.44, rx: 0.044, rz: 0.046, cz: -0.003, w: [[boneCalf, 0.65], [boneThigh, 0.35]] },
      { y: 0.48, rx: 0.046, rz: 0.048, cz: 0.000, w: [[boneCalf, 0.35], [boneThigh, 0.65]] },
      { y: 0.69, rx: 0.060, rz: 0.063, cz: 0.001, w: [[boneThigh, 0.95], [boneCalf, 0.05]] },
      { y: 0.87, rx: 0.062, rz: 0.065, cz: -0.004, w: [[boneThigh, 0.55], ['Pelvis', 0.45]] }
    ];

    const rings = slices.map((s, idx) => ({
      points: makeXZRing(segs, hx, s.y, s.cz, s.rx, s.rz),
      vCoord: idx / (slices.length - 1),
      weights: s.w
    }));
    parts.push(buildLoftGeometry(rings, true, true));
  }
  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

function buildFemaleTopGeometry() {
  const parts = [];
  const segs = 34;

  const bodySlices = [
    { y: 1.005, cz: 0.006, rx: 0.119, rz: 0.090, v: 0.0, w: [['Pelvis', 0.25], ['Spine', 0.75]] },
    { y: 0.992, cz: 0.006, rx: 0.128, rz: 0.098, v: 0.04, w: [['Pelvis', 0.25], ['Spine', 0.75]], fold: 0.35 },
    { y: 1.045, cz: 0.008, rx: 0.123, rz: 0.095, v: 0.16, w: [['Spine', 0.78], ['Chest', 0.22]], fold: 0.45 },
    { y: 1.115, cz: 0.009, rx: 0.130, rz: 0.098, v: 0.30, w: [['Spine', 0.38], ['Chest', 0.62]], fold: 0.35 },
    { y: 1.155, cz: 0.008, rx: 0.137, rz: 0.102, v: 0.40, w: [['Chest', 0.78], ['Spine', 0.22]], bustMod: 0.50 },
    { y: 1.198, cz: 0.007, rx: 0.144, rz: 0.106, v: 0.51, w: [['Chest', 0.92], ['Spine', 0.08]], bustMod: 0.98 },
    { y: 1.242, cz: 0.006, rx: 0.147, rz: 0.105, v: 0.62, w: [['Chest', 0.95], ['Spine', 0.05]], bustMod: 0.80 },
    { y: 1.292, cz: 0.003, rx: 0.149, rz: 0.099, v: 0.74, w: [['Chest', 0.92], ['LeftShoulder', 0.04], ['RightShoulder', 0.04]], bustMod: 0.32 },
    { y: 1.350, cz: -0.001, rx: 0.148, rz: 0.093, v: 0.86, w: [['Chest', 0.86], ['LeftShoulder', 0.07], ['RightShoulder', 0.07]] },
    { y: 1.388, cz: -0.005, rx: 0.122, rz: 0.082, v: 0.94, w: [['Chest', 0.74], ['Neck', 0.26]] },
    { y: 1.404, cz: -0.006, rx: 0.064, rz: 0.060, v: 1.0, w: [['Chest', 0.45], ['Neck', 0.55]] }
  ];

  const bodyRings = bodySlices.map((s) => ({
    points: makeXZRing(segs, 0, s.y, s.cz, s.rx, s.rz, (theta) => {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      const absT = Math.abs(Math.atan2(sinT, cosT));
      const f = s.fold ?? 0;
      const crease = f * (Math.sin(theta * 5 + s.y * 10) * 0.0015 + 0.0015);
      let dz = Math.cos(theta) * crease;

      if (s.bustMod && absT < 1.18) {
        const bilateral = Math.exp(-Math.pow((absT - 0.44) / 0.30, 2));
        const sternumBridge = Math.exp(-Math.pow(absT / 0.24, 2)) * 0.011;
        dz += (bilateral * 0.030 + sternumBridge) * s.bustMod;
      }
      return [Math.sin(theta) * crease, 0, dz];
    }),
    vCoord: s.v,
    weights: s.w
  }));
  parts.push(buildLoftGeometry(bodyRings, false, false));

  const collarRings = [
    {
      points: makeXZRing(24, 0, 1.394, -0.005, 0.066, 0.064, (t) => [0, Math.max(0, Math.cos(t)) * -0.014, 0]),
      vCoord: 0.0,
      weights: [['Chest', 0.4], ['Neck', 0.6]]
    },
    {
      points: makeXZRing(24, 0, 1.408, -0.005, 0.070, 0.068, (t) => [0, Math.max(0, Math.cos(t)) * -0.014, 0]),
      vCoord: 0.45,
      weights: [['Chest', 0.35], ['Neck', 0.65]]
    },
    {
      points: makeXZRing(24, 0, 1.410, -0.005, 0.061, 0.060, (t) => [0, Math.max(0, Math.cos(t)) * -0.014, 0]),
      vCoord: 0.82,
      weights: [['Chest', 0.35], ['Neck', 0.65]]
    },
    {
      points: makeXZRing(24, 0, 1.396, -0.005, 0.055, 0.056, (t) => [0, Math.max(0, Math.cos(t)) * -0.014, 0]),
      vCoord: 1.0,
      weights: [['Chest', 0.4], ['Neck', 0.6]]
    }
  ];
  parts.push(buildLoftGeometry(collarRings, false, false));

  for (const side of [-1, 1]) {
    const boneShoulder = side === 1 ? 'LeftShoulder' : 'RightShoulder';
    const boneUpper = side === 1 ? 'LeftUpperArm' : 'RightUpperArm';
    const sleeveSegs = 22;

    const sleeveSlices = [
      { cx: side * 0.178, cy: 1.242, cz: -0.008, rx: 0.039, rz: 0.041, v: 0.0, w: [[boneUpper, 0.94], [boneShoulder, 0.06]] },
      { cx: side * 0.179, cy: 1.232, cz: -0.008, rx: 0.045, rz: 0.047, v: 0.1, w: [[boneUpper, 0.94], [boneShoulder, 0.06]] },
      { cx: side * 0.173, cy: 1.290, cz: -0.008, rx: 0.048, rz: 0.050, v: 0.44, w: [[boneUpper, 0.84], [boneShoulder, 0.16]] },
      { cx: side * 0.158, cy: 1.345, cz: -0.007, rx: 0.050, rz: 0.052, v: 0.76, w: [[boneUpper, 0.50], [boneShoulder, 0.32], ['Chest', 0.18]] },
      { cx: side * 0.132, cy: 1.375, cz: -0.006, rx: 0.050, rz: 0.052, v: 0.92, w: [[boneShoulder, 0.48], ['Chest', 0.38], [boneUpper, 0.14]] },
      { cx: side * 0.098, cy: 1.385, cz: -0.006, rx: 0.048, rz: 0.050, v: 1.0, w: [['Chest', 0.75], [boneShoulder, 0.25]] }
    ];

    const sleeveRings = sleeveSlices.map((s) => ({
      points: makeXZRing(sleeveSegs, s.cx, s.cy, s.cz, s.rx, s.rz),
      vCoord: s.v,
      weights: s.w
    }));
    parts.push(buildLoftGeometry(sleeveRings, false, false));
  }

  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

function buildFemaleBottomGeometry() {
  const parts = [];

  const pelvisSegs = 34;
  const pelvisSlices = [
    { y: 0.785, cz: -0.005, rx: 0.156, rz: 0.100, v: 0.0, w: [['Pelvis', 1.0]], hipCurve: 0.55 },
    { y: 0.822, cz: -0.006, rx: 0.165, rz: 0.110, v: 0.18, w: [['Pelvis', 0.98], ['Spine', 0.02]], hipCurve: 0.85 },
    { y: 0.868, cz: -0.006, rx: 0.167, rz: 0.114, v: 0.38, w: [['Pelvis', 0.95], ['Spine', 0.05]], hipCurve: 1.0 },
    { y: 0.924, cz: -0.003, rx: 0.156, rz: 0.107, v: 0.64, w: [['Pelvis', 0.84], ['Spine', 0.16]], hipCurve: 0.68 },
    { y: 0.982, cz: 0.004, rx: 0.132, rz: 0.094, v: 0.86, w: [['Pelvis', 0.55], ['Spine', 0.45]], hipCurve: 0.20 },
    { y: 1.016, cz: 0.006, rx: 0.124, rz: 0.091, v: 0.95, w: [['Pelvis', 0.35], ['Spine', 0.65]] },
    { y: 1.016, cz: 0.006, rx: 0.114, rz: 0.085, v: 1.0, w: [['Pelvis', 0.35], ['Spine', 0.65]] }
  ];
  parts.push(
    buildLoftGeometry(
      pelvisSlices.map((s) => ({
        points: makeXZRing(pelvisSegs, 0, s.y, s.cz, s.rx, s.rz, (theta) => {
          const cosT = Math.cos(theta);
          const sinT = Math.sin(theta);
          let dz = 0;
          if (s.hipCurve) {
            const backGlute = Math.max(0, -cosT) * (0.45 + 0.55 * Math.sin(Math.min(1, Math.abs(sinT) * 1.15) * Math.PI));
            dz -= backGlute * 0.017 * s.hipCurve;
          }
          return [0, 0, dz];
        }),
        vCoord: s.v,
        weights: s.w
      })),
      true,
      false
    )
  );

  const legSegs = 24;
  for (const side of [-1, 1]) {
    const boneThigh = side === 1 ? 'LeftThigh' : 'RightThigh';
    const boneCalf = side === 1 ? 'LeftCalf' : 'RightCalf';
    const boneFoot = side === 1 ? 'LeftFoot' : 'RightFoot';
    const hx = side * 0.087;

    const legSlices = [
      { y: 0.145, rx: 0.042, rz: 0.045, cz: -0.010, v: 0.0, w: [[boneCalf, 0.85], [boneFoot, 0.15]] },
      { y: 0.128, rx: 0.050, rz: 0.053, cz: -0.010, v: 0.05, w: [[boneCalf, 0.85], [boneFoot, 0.15]] },
      { y: 0.24, rx: 0.057, rz: 0.060, cz: -0.011, v: 0.20, w: [[boneCalf, 0.98], [boneFoot, 0.02]] },
      { y: 0.36, rx: 0.062, rz: 0.066, cz: -0.009, v: 0.38, w: [[boneCalf, 0.95], [boneThigh, 0.05]] },
      { y: 0.445, rx: 0.059, rz: 0.062, cz: -0.003, v: 0.48, w: [[boneCalf, 0.62], [boneThigh, 0.38]] },
      { y: 0.485, rx: 0.062, rz: 0.065, cz: 0.000, v: 0.53, w: [[boneCalf, 0.35], [boneThigh, 0.65]] },
      { y: 0.67, rx: 0.078, rz: 0.082, cz: 0.001, v: 0.74, w: [[boneThigh, 0.95], [boneCalf, 0.05]] },
      { y: 0.805, rx: 0.079, rz: 0.085, cz: -0.003, v: 0.90, w: [[boneThigh, 0.68], ['Pelvis', 0.32]] },
      { y: 0.868, rx: 0.074, rz: 0.079, cz: -0.005, v: 0.96, w: [['Pelvis', 0.75], [boneThigh, 0.25]] },
      { y: 0.920, rx: 0.064, rz: 0.069, cz: -0.005, v: 1.0, w: [['Pelvis', 0.92], [boneThigh, 0.08]] }
    ];

    parts.push(
      buildLoftGeometry(
        legSlices.map((s) => ({
          points: makeXZRing(legSegs, hx, s.y, s.cz, s.rx, s.rz),
          vCoord: s.v,
          weights: s.w
        })),
        false,
        true
      )
    );
  }

  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

export function createFemaleCharacterRig(
  initialHair = 'boxBraidsMediasF',
  initialColor = 'preto_natural',
  initialSkin = 'castanho_medio',
  sharedAtlas = null
) {
  const { bones, boneMap } = buildRigSkeleton(FEMALE_SKELETON_SPEC);
  const materials = createCharacterMaterials('female', sharedAtlas, initialSkin, initialColor);

  const skinnedMeshes = [];
  const disposableGeometries = [];

  const registerSkinned = (name, geometry, material, group = 'body') => {
    disposableGeometries.push(geometry);
    const part = createSkinnedMeshPart(name, geometry, material, group);
    skinnedMeshes.push(part);
    return part;
  };

  const { torsoNeckGeo, headSkinGeo } = buildFemaleTorsoNeckAndHeadSkin();
  const leftArmGeo = buildFemaleArmAndHandSkin(1);
  const rightArmGeo = buildFemaleArmAndHandSkin(-1);
  const legsSkinGeo = buildFemaleLegsSkin();
  const { skinDetails, scleraGeo, irisGeo, lipGeo, browsGeo, lashGeo } = buildFemaleHeadDetailMeshes();

  const bodySkinGeo = mergeGeometries([torsoNeckGeo, leftArmGeo, rightArmGeo, legsSkinGeo]);
  torsoNeckGeo.dispose();
  leftArmGeo.dispose();
  rightArmGeo.dispose();
  legsSkinGeo.dispose();

  registerSkinned('Mesh_Body_Skin', bodySkinGeo, materials.skin, 'body');
  registerSkinned('Mesh_Head_Skin', headSkinGeo, materials.skin, 'head');
  registerSkinned('Mesh_Face_Details', skinDetails, materials.skin, 'head');
  registerSkinned('Mesh_Eyes_Sclera', scleraGeo, materials.sclera, 'head');
  registerSkinned('Mesh_Eyes_Iris', irisGeo, materials.iris, 'head');
  registerSkinned('Mesh_Lips', lipGeo, materials.lip, 'head');
  registerSkinned('Mesh_Eyebrows', browsGeo, materials.eyebrow, 'head');
  registerSkinned('Mesh_Eyelashes', lashGeo, materials.lash, 'head');

  const topGeo = buildFemaleTopGeometry();
  const bottomGeo = buildFemaleBottomGeometry();
  const { socksGeo, upperGeo, soleGeo } = buildFootwearGeometries({
    stanceX: 0.090,
    scaleX: 0.90,
    scaleZ: 0.93
  });

  registerSkinned('Mesh_Clothing_Top', topGeo, materials.femaleTop, 'body');
  registerSkinned('Mesh_Clothing_Bottom', bottomGeo, materials.femaleBottom, 'body');
  registerSkinned('Mesh_Clothing_Socks', socksGeo, materials.socks, 'body');
  registerSkinned('Mesh_Footwear_Upper', upperGeo, materials.sneakerUpper, 'body');
  registerSkinned('Mesh_Footwear_Sole', soleGeo, materials.sneakerSole, 'body');

  const hairGeoCache = new Map();
  const touchLRU = (style, geo) => {
    if (hairGeoCache.has(style)) hairGeoCache.delete(style);
    hairGeoCache.set(style, geo);
    while (hairGeoCache.size > MAX_CACHED_HAIR_STYLES) {
      const oldestKey = hairGeoCache.keys().next().value;
      if (!oldestKey || oldestKey === style) break;
      const oldestGeo = hairGeoCache.get(oldestKey);
      hairGeoCache.delete(oldestKey);
      oldestGeo?.dispose();
    }
  };

  const getOrCreateSkinnedHairGeo = (style) => {
    const existing = hairGeoCache.get(style);
    if (existing) {
      touchLRU(style, existing);
      return existing;
    }
    const raw = buildHairGeometry(style, 'female');
    raw.translate(0, 1.50, 0.01);
    const skinned = attachStaticGeometryToBone(raw, 'Head');
    raw.dispose();
    touchLRU(style, skinned);
    return skinned;
  };

  let activeHairStyle = initialHair;
  const hairMesh = createSkinnedMeshPart('Mesh_Hair', getOrCreateSkinnedHairGeo(initialHair), materials.hair, 'head');
  skinnedMeshes.push(hairMesh);

  let headVisible = true;

  const setHairStyle = (style) => {
    if (style === activeHairStyle) return 0;
    const t0 = performance.now();
    activeHairStyle = style;
    hairMesh.setGeometry(getOrCreateSkinnedHairGeo(style));
    return Math.round((performance.now() - t0) * 100) / 100;
  };

  const setHairColor = (colorId) => {
    materials.setHairColor(colorId);
  };

  const setSkinTone = (toneId) => {
    materials.setSkinTone(toneId);
  };

  const setHeadVisible = (visible) => {
    headVisible = visible;
    for (const m of skinnedMeshes) {
      if (m.group === 'head') m.visible = visible;
    }
  };

  const updateWorldMatrices = () => {
    updateBonesWorldMatrices(bones);
  };

  const getTriangleCount = () => {
    let tris = 0;
    for (const m of skinnedMeshes) {
      tris += m.vertexCount / 3;
    }
    return Math.round(tris);
  };

  const dispose = () => {
    for (const g of disposableGeometries) g.dispose();
    for (const g of hairGeoCache.values()) g.dispose();
    hairGeoCache.clear();
    materials.dispose();
  };

  return {
    variant: 'female',
    name: 'Maya',
    heightMeters: 1.69,
    pelvisBindY: 0.90,
    faceFocusY: 1.595,
    bones,
    boneMap,
    skinnedMeshes,
    hairMesh,
    materials,
    get headVisible() { return headVisible; },
    setHairStyle,
    setHairColor,
    setSkinTone,
    setHeadVisible,
    updateWorldMatrices,
    getTriangleCount,
    getCachedHairCount: () => hairGeoCache.size,
    dispose
  };
}
