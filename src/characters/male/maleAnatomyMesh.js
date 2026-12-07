import { SKELETON_SPEC } from '../skeleton/skeletonSpec.js';
import { createCharacterMaterials } from '../materials/characterMaterials.js';
import { buildHairGeometry } from '../customization/hairStyles.js';
import { mergeGeometries } from '../shared/geometryPrimitives.js';
import {
  attachStaticGeometryToBone,
  buildLoftGeometry,
  makeXZRing
} from '../shared/skinningUtils.js';
import { buildHeadDetailMeshes } from '../shared/eyesMesh.js';
import { buildFootwearGeometries } from '../shared/footwearMesh.js';
import {
  buildRigSkeleton,
  createSkinnedMeshPart,
  updateBonesWorldMatrices
} from '../shared/rigSkinningRuntime.js';

function buildTorsoNeckAndHeadSkin() {
  const segs = 40;
  const torsoRings = [];
  const headRings = [];

  const torsoSlices = [
    { y: 0.87, cz: -0.005, rx: 0.136, rz: 0.096, v: 0.0, w: [['Pelvis', 1.0]] },
    { y: 0.94, cz: 0.0, rx: 0.144, rz: 0.102, v: 0.08, w: [['Pelvis', 0.9], ['Spine', 0.1]] },
    { y: 1.02, cz: 0.006, rx: 0.134, rz: 0.098, v: 0.16, w: [['Pelvis', 0.45], ['Spine', 0.55]] },
    { y: 1.11, cz: 0.01, rx: 0.138, rz: 0.102, v: 0.25, w: [['Spine', 0.75], ['Chest', 0.25]] },
    { y: 1.21, cz: 0.008, rx: 0.150, rz: 0.110, v: 0.34, w: [['Spine', 0.25], ['Chest', 0.75]], chestMod: 0.4 },
    { y: 1.31, cz: 0.005, rx: 0.168, rz: 0.114, v: 0.43, w: [['Chest', 0.92], ['Spine', 0.08]], chestMod: 1.0 },
    { y: 1.40, cz: 0.0, rx: 0.168, rz: 0.102, v: 0.51, w: [['Chest', 0.88], ['LeftShoulder', 0.06], ['RightShoulder', 0.06]], chestMod: 0.8 },
    { y: 1.45, cz: -0.006, rx: 0.120, rz: 0.082, v: 0.56, w: [['Chest', 0.75], ['Neck', 0.25]], shoulderBlend: 1.0 },
    { y: 1.49, cz: -0.008, rx: 0.068, rz: 0.062, v: 0.60, w: [['Chest', 0.3], ['Neck', 0.7]] },
    { y: 1.535, cz: -0.006, rx: 0.056, rz: 0.056, v: 0.64, w: [['Neck', 0.72], ['Head', 0.28]] },
    { y: 1.568, cz: 0.0, rx: 0.055, rz: 0.058, v: 0.67, w: [['Neck', 0.35], ['Head', 0.65]] }
  ];

  for (const s of torsoSlices) {
    const pts = makeXZRing(segs, 0, s.y, s.cz, s.rx, s.rz, (theta) => {
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);
      let dx = 0;
      let dy = 0;
      let dz = 0;

      if (s.chestMod) {
        const pec = Math.max(0, cosT) * Math.pow(Math.sin(Math.abs(sinT) * Math.PI * 0.9), 1.2) * 0.012 * s.chestMod;
        const spineGroove = Math.max(0, -cosT) * Math.exp(-Math.pow(sinT * 4.5, 2)) * 0.008 * s.chestMod;
        dz += pec + spineGroove;
      }
      if (s.shoulderBlend) {
        dy += Math.abs(sinT) * -0.018 * s.shoulderBlend;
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
    { y: 1.582, cz: 0.011, rx: 0.059, rz: 0.068, v: 0.69, chin: 0.45, jaw: 0.45 },
    { y: 1.595, cz: 0.014, rx: 0.064, rz: 0.077, v: 0.71, chin: 0.85, jaw: 0.80 },
    { y: 1.608, cz: 0.012, rx: 0.067, rz: 0.081, v: 0.73, jaw: 0.95, mouth: -0.25 },
    { y: 1.618, cz: 0.010, rx: 0.068, rz: 0.083, v: 0.745, jaw: 0.85, mouth: 0.45 },
    { y: 1.628, cz: 0.010, rx: 0.070, rz: 0.085, v: 0.76, cheeks: 0.5, mouth: 0.25 },
    { y: 1.637, cz: 0.008, rx: 0.072, rz: 0.087, v: 0.78, cheeks: 0.9, noseTip: 0.95 },
    { y: 1.646, cz: 0.006, rx: 0.074, rz: 0.088, v: 0.80, cheeks: 1.0, noseTip: 1.0 },
    { y: 1.656, cz: 0.004, rx: 0.075, rz: 0.089, v: 0.82, cheeks: 0.65, noseBridge: 0.85, eyeSocket: 0.55 },
    { y: 1.667, cz: 0.003, rx: 0.075, rz: 0.091, v: 0.84, noseBridge: 0.95, eyeSocket: 1.0 },
    { y: 1.678, cz: 0.003, rx: 0.075, rz: 0.092, v: 0.86, noseBridge: 0.6, eyeSocket: 0.55, brow: 0.55 },
    { y: 1.688, cz: 0.002, rx: 0.076, rz: 0.093, v: 0.88, brow: 1.0 },
    { y: 1.706, cz: -0.002, rx: 0.076, rz: 0.092, v: 0.91, brow: 0.25 },
    { y: 1.728, cz: -0.007, rx: 0.073, rz: 0.088, v: 0.94 },
    { y: 1.750, cz: -0.011, rx: 0.062, rz: 0.076, v: 0.965 },
    { y: 1.768, cz: -0.014, rx: 0.040, rz: 0.050, v: 0.985 },
    { y: 1.778, cz: -0.015, rx: 0.014, rz: 0.018, v: 1.0 }
  ];

  for (const h of headSlices) {
    const pts = makeXZRing(segs, 0, h.y, h.cz, h.rx, h.rz, (theta) => {
      const absT = Math.abs(Math.atan2(Math.sin(theta), Math.cos(theta)));
      let dx = 0;
      let dy = 0;
      let dz = 0;

      if (h.chin && absT < 0.55) {
        const m = Math.cos((absT / 0.55) * (Math.PI / 2));
        dz += 0.013 * h.chin * m;
      }
      if (h.jaw && absT > 0.6 && absT < 1.55) {
        const g = Math.exp(-Math.pow((absT - 1.12) / 0.3, 2));
        dx += Math.sign(Math.sin(theta)) * 0.007 * h.jaw * g;
      }
      if (h.cheeks && absT > 0.35 && absT < 1.25) {
        const c = Math.exp(-Math.pow((absT - 0.72) / 0.28, 2));
        dx += Math.sign(Math.sin(theta)) * 0.005 * h.cheeks * c;
        dz += 0.006 * h.cheeks * c;
      }
      if (h.eyeSocket) {
        const e = Math.exp(-Math.pow((absT - 0.37) / 0.14, 2));
        dz -= 0.0125 * h.eyeSocket * e;
      }
      if (h.noseTip && absT < 0.28) {
        const noseProfile = Math.exp(-Math.pow(absT / 0.10, 2));
        const nostrilFlare = Math.exp(-Math.pow((absT - 0.145) / 0.055, 2));
        dz += (0.022 * noseProfile + 0.008 * nostrilFlare) * h.noseTip;
      }
      if (h.noseBridge && absT < 0.22) {
        const bridge = Math.exp(-Math.pow(absT / 0.085, 2));
        dz += 0.016 * h.noseBridge * bridge;
      }
      if (h.brow && absT < 0.62) {
        const b = Math.cos((absT / 0.62) * (Math.PI / 2));
        dz += 0.0065 * h.brow * b;
      }
      if (h.mouth !== undefined && absT < 0.38) {
        const m = Math.cos((absT / 0.38) * (Math.PI / 2));
        dz += 0.006 * h.mouth * m;
      }
      if (h.y > 1.67 && h.y < 1.72 && absT > 0.85 && absT < 1.45) {
        const t = Math.exp(-Math.pow((absT - 1.12) / 0.22, 2));
        dx -= Math.sign(Math.sin(theta)) * 0.003 * t;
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

function buildArmAndHandSkin(side) {
  const boneShoulder = side === 1 ? 'LeftShoulder' : 'RightShoulder';
  const boneUpper = side === 1 ? 'LeftUpperArm' : 'RightUpperArm';
  const boneForearm = side === 1 ? 'LeftForearm' : 'RightForearm';
  const boneHand = side === 1 ? 'LeftHand' : 'RightHand';
  const boneFingers = side === 1 ? 'LeftFingers' : 'RightFingers';
  const boneThumb = side === 1 ? 'LeftThumb' : 'RightThumb';

  const parts = [];
  const armSegs = 20;
  const armSlices = [
    { cx: side * 0.242, cy: 0.818, cz: 0.015, rx: 0.013, rz: 0.036, v: 0.0, w: [[boneHand, 0.78], [boneFingers, 0.22]] },
    { cx: side * 0.242, cy: 0.855, cz: 0.012, rx: 0.015, rz: 0.039, v: 0.08, w: [[boneHand, 1.0]] },
    { cx: side * 0.239, cy: 0.898, cz: 0.008, rx: 0.022, rz: 0.030, v: 0.16, w: [[boneHand, 0.55], [boneForearm, 0.45]] },
    { cx: side * 0.236, cy: 0.96, cz: 0.004, rx: 0.028, rz: 0.032, v: 0.28, w: [[boneForearm, 0.92], [boneHand, 0.08]] },
    { cx: side * 0.234, cy: 1.05, cz: 0.0, rx: 0.038, rz: 0.041, v: 0.42, w: [[boneForearm, 1.0]] },
    { cx: side * 0.230, cy: 1.135, cz: -0.005, rx: 0.038, rz: 0.039, v: 0.54, w: [[boneForearm, 0.65], [boneUpper, 0.35]] },
    { cx: side * 0.226, cy: 1.165, cz: -0.006, rx: 0.039, rz: 0.040, v: 0.59, w: [[boneForearm, 0.35], [boneUpper, 0.65]] },
    { cx: side * 0.218, cy: 1.25, cz: -0.004, rx: 0.043, rz: 0.045, v: 0.72, w: [[boneUpper, 0.95], [boneForearm, 0.05]] },
    { cx: side * 0.205, cy: 1.335, cz: -0.004, rx: 0.044, rz: 0.046, v: 0.84, w: [[boneUpper, 0.82], [boneShoulder, 0.18]] },
    { cx: side * 0.182, cy: 1.402, cz: -0.005, rx: 0.042, rz: 0.043, v: 0.93, w: [[boneUpper, 0.48], [boneShoulder, 0.34], ['Chest', 0.18]] },
    { cx: side * 0.145, cy: 1.430, cz: -0.006, rx: 0.038, rz: 0.040, v: 1.0, w: [['Chest', 0.55], [boneShoulder, 0.35], [boneUpper, 0.10]] }
  ];

  const armRings = armSlices.map((s) => ({
    points: makeXZRing(armSegs, s.cx, s.cy, s.cz, s.rx, s.rz),
    vCoord: s.v,
    weights: s.w
  }));
  parts.push(buildLoftGeometry(armRings, true, true));

  const fingerSpecs = [
    { name: 'Index', zOff: 0.025, len: 0.072, r: 0.0085 },
    { name: 'Middle', zOff: 0.008, len: 0.078, r: 0.0088 },
    { name: 'Ring', zOff: -0.009, len: 0.073, r: 0.0082 },
    { name: 'Pinky', zOff: -0.025, len: 0.058, r: 0.0072 }
  ];

  for (const f of fingerSpecs) {
    const fSegs = 10;
    const baseY = 0.822;
    const baseX = side * 0.242;
    const baseZ = 0.015 + f.zOff;
    const fRings = [
      { points: makeXZRing(fSegs, baseX - side * 0.010, baseY - f.len, baseZ, f.r * 0.65, f.r * 0.65), vCoord: 0.0, weights: [[boneFingers, 1.0]] },
      { points: makeXZRing(fSegs, baseX - side * 0.006, baseY - f.len * 0.66, baseZ, f.r * 0.82, f.r * 0.82), vCoord: 0.35, weights: [[boneFingers, 0.85], [boneHand, 0.15]] },
      { points: makeXZRing(fSegs, baseX - side * 0.002, baseY - f.len * 0.33, baseZ, f.r * 0.94, f.r * 0.94), vCoord: 0.7, weights: [[boneFingers, 0.55], [boneHand, 0.45]] },
      { points: makeXZRing(fSegs, baseX, baseY, baseZ, f.r, f.r), vCoord: 1.0, weights: [[boneHand, 0.78], [boneFingers, 0.22]] }
    ];
    parts.push(buildLoftGeometry(fRings, true, true));
  }

  const thumbSegs = 10;
  const thumbRings = [
    { points: makeXZRing(thumbSegs, side * 0.222, 0.808, 0.068, 0.0075, 0.0075), vCoord: 0.0, weights: [[boneThumb, 1.0]] },
    { points: makeXZRing(thumbSegs, side * 0.228, 0.834, 0.058, 0.0092, 0.0092), vCoord: 0.5, weights: [[boneThumb, 0.75], [boneHand, 0.25]] },
    { points: makeXZRing(thumbSegs, side * 0.236, 0.865, 0.044, 0.0115, 0.012), vCoord: 1.0, weights: [[boneHand, 0.85], [boneThumb, 0.15]] }
  ];
  parts.push(buildLoftGeometry(thumbRings, true, true));

  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  return merged;
}

function buildLegsSkin() {
  const parts = [];
  const segs = 18;

  for (const side of [-1, 1]) {
    const boneThigh = side === 1 ? 'LeftThigh' : 'RightThigh';
    const boneCalf = side === 1 ? 'LeftCalf' : 'RightCalf';
    const boneFoot = side === 1 ? 'LeftFoot' : 'RightFoot';
    const hx = side * 0.095;

    const slices = [
      { y: 0.075, rx: 0.036, rz: 0.040, cz: -0.010, w: [[boneFoot, 0.45], [boneCalf, 0.55]] },
      { y: 0.16, rx: 0.042, rz: 0.045, cz: -0.012, w: [[boneCalf, 0.92], [boneFoot, 0.08]] },
      { y: 0.34, rx: 0.054, rz: 0.058, cz: -0.012, w: [[boneCalf, 1.0]] },
      { y: 0.46, rx: 0.052, rz: 0.054, cz: -0.004, w: [[boneCalf, 0.65], [boneThigh, 0.35]] },
      { y: 0.50, rx: 0.054, rz: 0.056, cz: 0.0, w: [[boneCalf, 0.35], [boneThigh, 0.65]] },
      { y: 0.72, rx: 0.068, rz: 0.072, cz: 0.002, w: [[boneThigh, 0.95], [boneCalf, 0.05]] },
      { y: 0.91, rx: 0.074, rz: 0.076, cz: 0.0, w: [[boneThigh, 0.55], ['Pelvis', 0.45]] }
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

function buildShirtGeometry() {
  const parts = [];
  const segs = 32;

  const bodySlices = [
    { y: 0.910, cz: -0.003, rx: 0.148, rz: 0.108, v: 0.0, w: [['Pelvis', 0.95], ['Spine', 0.05]] },
    { y: 0.896, cz: -0.002, rx: 0.160, rz: 0.119, v: 0.04, w: [['Pelvis', 0.92], ['Spine', 0.08]], fold: 0.35 },
    { y: 0.945, cz: 0.001, rx: 0.163, rz: 0.121, v: 0.13, w: [['Pelvis', 0.80], ['Spine', 0.20]], fold: 0.5 },
    { y: 0.992, cz: 0.004, rx: 0.158, rz: 0.118, v: 0.22, w: [['Pelvis', 0.55], ['Spine', 0.45]], fold: 0.5 },
    { y: 1.045, cz: 0.007, rx: 0.148, rz: 0.111, v: 0.30, w: [['Pelvis', 0.28], ['Spine', 0.72]], fold: 0.6 },
    { y: 1.14, cz: 0.010, rx: 0.153, rz: 0.115, v: 0.43, w: [['Spine', 0.68], ['Chest', 0.32]], fold: 0.45 },
    { y: 1.24, cz: 0.008, rx: 0.165, rz: 0.123, v: 0.57, w: [['Spine', 0.20], ['Chest', 0.80]], fold: 0.3 },
    { y: 1.35, cz: 0.005, rx: 0.184, rz: 0.127, v: 0.72, w: [['Chest', 0.92], ['Spine', 0.08]], fold: 0.2 },
    { y: 1.43, cz: 0.0, rx: 0.194, rz: 0.122, v: 0.85, w: [['Chest', 0.84], ['LeftShoulder', 0.08], ['RightShoulder', 0.08]] },
    { y: 1.466, cz: -0.004, rx: 0.162, rz: 0.108, v: 0.92, w: [['Chest', 0.72], ['Neck', 0.28]] },
    { y: 1.484, cz: -0.006, rx: 0.070, rz: 0.066, v: 1.0, w: [['Chest', 0.45], ['Neck', 0.55]] }
  ];

  const bodyRings = bodySlices.map((s) => ({
    points: makeXZRing(segs, 0, s.y, s.cz, s.rx, s.rz, (theta) => {
      const f = s.fold ?? 0;
      const crease = f * (Math.sin(theta * 5 + s.y * 10) * 0.0018 + 0.0018);
      const pec = s.y > 1.25 && s.y < 1.42 ? Math.max(0, Math.cos(theta)) * 0.010 : 0;
      return [Math.sin(theta) * crease, 0, Math.cos(theta) * crease + pec];
    }),
    vCoord: s.v,
    weights: s.w
  }));
  parts.push(buildLoftGeometry(bodyRings, false, false));

  const collarRings = [
    { points: makeXZRing(24, 0, 1.474, -0.006, 0.072, 0.068), vCoord: 0.0, weights: [['Chest', 0.4], ['Neck', 0.6]] },
    { points: makeXZRing(24, 0, 1.494, -0.006, 0.079, 0.076), vCoord: 0.4, weights: [['Chest', 0.35], ['Neck', 0.65]] },
    { points: makeXZRing(24, 0, 1.496, -0.006, 0.068, 0.065), vCoord: 0.8, weights: [['Chest', 0.35], ['Neck', 0.65]] },
    { points: makeXZRing(24, 0, 1.478, -0.006, 0.063, 0.061), vCoord: 1.0, weights: [['Chest', 0.4], ['Neck', 0.6]] }
  ];
  parts.push(buildLoftGeometry(collarRings, false, false));

  for (const side of [-1, 1]) {
    const boneShoulder = side === 1 ? 'LeftShoulder' : 'RightShoulder';
    const boneUpper = side === 1 ? 'LeftUpperArm' : 'RightUpperArm';
    const sleeveSegs = 22;

    const sleeveSlices = [
      { cx: side * 0.214, cy: 1.280, cz: -0.004, rx: 0.049, rz: 0.051, v: 0.0, w: [[boneUpper, 0.94], [boneShoulder, 0.06]] },
      { cx: side * 0.215, cy: 1.268, cz: -0.004, rx: 0.055, rz: 0.057, v: 0.1, w: [[boneUpper, 0.94], [boneShoulder, 0.06]] },
      { cx: side * 0.207, cy: 1.335, cz: -0.004, rx: 0.058, rz: 0.060, v: 0.42, w: [[boneUpper, 0.85], [boneShoulder, 0.15]] },
      { cx: side * 0.188, cy: 1.402, cz: -0.005, rx: 0.060, rz: 0.062, v: 0.74, w: [[boneUpper, 0.52], [boneShoulder, 0.32], ['Chest', 0.16]] },
      { cx: side * 0.158, cy: 1.442, cz: -0.005, rx: 0.061, rz: 0.063, v: 0.90, w: [[boneShoulder, 0.48], ['Chest', 0.38], [boneUpper, 0.14]] },
      { cx: side * 0.118, cy: 1.458, cz: -0.006, rx: 0.058, rz: 0.060, v: 1.0, w: [['Chest', 0.75], [boneShoulder, 0.25]] }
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

function buildJeansGeometry() {
  const parts = [];

  const pelvisSegs = 28;
  const pelvisSlices = [
    { y: 0.82, cz: -0.004, rx: 0.146, rz: 0.104, v: 0.0, w: [['Pelvis', 1.0]] },
    { y: 0.89, cz: -0.003, rx: 0.153, rz: 0.110, v: 0.45, w: [['Pelvis', 0.96], ['Spine', 0.04]] },
    { y: 0.945, cz: 0.0, rx: 0.149, rz: 0.108, v: 0.76, w: [['Pelvis', 0.88], ['Spine', 0.12]] },
    { y: 0.985, cz: 0.002, rx: 0.146, rz: 0.106, v: 0.92, w: [['Pelvis', 0.72], ['Spine', 0.28]] },
    { y: 0.985, cz: 0.002, rx: 0.138, rz: 0.098, v: 1.0, w: [['Pelvis', 0.72], ['Spine', 0.28]] }
  ];
  parts.push(
    buildLoftGeometry(
      pelvisSlices.map((s) => ({
        points: makeXZRing(pelvisSegs, 0, s.y, s.cz, s.rx, s.rz, (theta) => {
          if (s.y > 0.84 && s.y < 0.94 && Math.cos(theta) < -0.55 && Math.abs(Math.sin(theta)) > 0.18) {
            return [0, 0, -0.005];
          }
          return [0, 0, 0];
        }),
        vCoord: s.v,
        weights: s.w
      })),
      true,
      false
    )
  );

  const legSegs = 22;
  for (const side of [-1, 1]) {
    const boneThigh = side === 1 ? 'LeftThigh' : 'RightThigh';
    const boneCalf = side === 1 ? 'LeftCalf' : 'RightCalf';
    const boneFoot = side === 1 ? 'LeftFoot' : 'RightFoot';
    const hx = side * 0.094;

    const legSlices = [
      { y: 0.145, rx: 0.046, rz: 0.049, cz: -0.010, v: 0.0, w: [[boneCalf, 0.85], [boneFoot, 0.15]] },
      { y: 0.125, rx: 0.056, rz: 0.059, cz: -0.010, v: 0.05, w: [[boneCalf, 0.85], [boneFoot, 0.15]] },
      { y: 0.24, rx: 0.062, rz: 0.065, cz: -0.011, v: 0.20, w: [[boneCalf, 0.98], [boneFoot, 0.02]] },
      { y: 0.39, rx: 0.066, rz: 0.070, cz: -0.009, v: 0.38, w: [[boneCalf, 0.95], [boneThigh, 0.05]] },
      { y: 0.465, rx: 0.065, rz: 0.067, cz: -0.003, v: 0.48, w: [[boneCalf, 0.62], [boneThigh, 0.38]] },
      { y: 0.505, rx: 0.068, rz: 0.071, cz: 0.001, v: 0.53, w: [[boneCalf, 0.35], [boneThigh, 0.65]] },
      { y: 0.68, rx: 0.079, rz: 0.083, cz: 0.002, v: 0.74, w: [[boneThigh, 0.95], [boneCalf, 0.05]] },
      { y: 0.86, rx: 0.086, rz: 0.089, cz: -0.001, v: 0.92, w: [[boneThigh, 0.68], ['Pelvis', 0.32]] },
      { y: 0.92, rx: 0.084, rz: 0.088, cz: -0.002, v: 1.0, w: [['Pelvis', 0.72], [boneThigh, 0.28]] }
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

const MAX_CACHED_HAIR_STYLES = 4;

export function createMaleCharacterRig(
  initialHair = 'afro',
  initialColor = 'preto_natural',
  initialSkin = 'castanho_medio',
  sharedAtlas = null
) {
  const { bones, boneMap } = buildRigSkeleton(SKELETON_SPEC);
  const materials = createCharacterMaterials('male', sharedAtlas, initialSkin, initialColor);

  const skinnedMeshes = [];
  const disposableGeometries = [];

  const registerSkinned = (name, geometry, material, group = 'body') => {
    disposableGeometries.push(geometry);
    const part = createSkinnedMeshPart(name, geometry, material, group);
    skinnedMeshes.push(part);
    return part;
  };

  const { torsoNeckGeo, headSkinGeo } = buildTorsoNeckAndHeadSkin();
  const leftArmGeo = buildArmAndHandSkin(1);
  const rightArmGeo = buildArmAndHandSkin(-1);
  const legsSkinGeo = buildLegsSkin();
  const { skinDetails, scleraGeo, irisGeo, lipGeo, browsGeo } = buildHeadDetailMeshes();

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

  const shirtGeo = buildShirtGeometry();
  const jeansGeo = buildJeansGeometry();
  const { socksGeo, upperGeo, soleGeo } = buildFootwearGeometries();

  registerSkinned('Mesh_Clothing_Shirt', shirtGeo, materials.shirt, 'body');
  registerSkinned('Mesh_Clothing_Jeans', jeansGeo, materials.jeans, 'body');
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
    const raw = buildHairGeometry(style, 'male');
    raw.translate(0, 1.58, 0.01);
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
    variant: 'male',
    name: 'Kairo',
    heightMeters: 1.78,
    pelvisBindY: 0.94,
    faceFocusY: 1.695,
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
