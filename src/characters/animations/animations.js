import { clamp, damp, Euler, Quaternion } from '../shared/math3dChar.js';
import { SKELETON_SPEC } from '../skeleton/skeletonSpec.js';
import { resetBonesToBindPose } from '../shared/rigSkinningRuntime.js';

export const ANIMATION_MANIFEST = [
  { name: 'Idle', duration: 3.2, loop: true, referenceSpeed: 0, description: 'Respiração natural, micro-ajuste de peso e postura relaxada' },
  { name: 'Walk', duration: 1.0, loop: true, referenceSpeed: 2.2, description: 'Caminhada humana natural calibrada a 2,2 m/s' },
  { name: 'FastWalk', duration: 0.78, loop: true, referenceSpeed: 3.5, description: 'Caminhada rápida urbana calibrada a 3,5 m/s' },
  { name: 'Run', duration: 0.58, loop: true, referenceSpeed: 6.2, description: 'Corrida atlética com fase aérea calibrada a 6,2 m/s' },
  { name: 'Sprint', duration: 0.48, loop: true, referenceSpeed: 9.2, description: 'Sprint de velocidade máxima calibrado a 9,2 m/s' },
  { name: 'WalkBackward', duration: 1.05, loop: true, referenceSpeed: 1.6, description: 'Recuo controlado com apoio calcanhar-ponta' },
  { name: 'StrafeLeft', duration: 0.85, loop: true, referenceSpeed: 1.9, description: 'Deslocamento lateral para a esquerda' },
  { name: 'StrafeRight', duration: 0.85, loop: true, referenceSpeed: 1.9, description: 'Deslocamento lateral para a direita' },
  { name: 'Jump', duration: 0.72, loop: false, referenceSpeed: 0, description: 'Preparação, flexão, impulsão e elevação aérea' },
  { name: 'Fall', duration: 0.75, loop: true, referenceSpeed: 0, description: 'Ciclo de queda no ar com equilíbrio de braços' },
  { name: 'Land', duration: 0.44, loop: false, referenceSpeed: 0, description: 'Contacto com o solo, absorção nos joelhos e recuperação' },
  { name: 'TurnLeft', duration: 0.45, loop: false, referenceSpeed: 0, description: 'Rotação dinâmica do tronco e passo de pivô à esquerda' },
  { name: 'TurnRight', duration: 0.45, loop: false, referenceSpeed: 0, description: 'Rotação dinâmica do tronco e passo de pivô à direita' },
  { name: 'StartWalk', duration: 0.36, loop: false, referenceSpeed: 1.5, description: 'Transição inicial de inércia para o primeiro passo' },
  { name: 'StopWalk', duration: 0.36, loop: false, referenceSpeed: 1.2, description: 'Travagem e assentamento de peso no apoio' }
];

const PELVIS_BIND_Y = SKELETON_SPEC.find((b) => b.name === 'Pelvis')?.position[1] ?? 0.94;
const _euler = new Euler(0, 0, 0, 'XYZ');
const _tmpQuat = new Quaternion();
const _tmpQuatB = new Quaternion();

function buildClipFromKeyframes(name, duration, times, poses, pelvisPositions = null, pelvisBindY = PELVIS_BIND_Y) {
  const boneNames = new Set();
  for (const p of poses) {
    for (const k of Object.keys(p)) boneNames.add(k);
  }

  const tracks = [];
  for (const boneName of boneNames) {
    const quats = [];
    for (let i = 0; i < times.length; i++) {
      const rot = poses[i][boneName] ?? [0, 0, 0];
      _euler.set(rot[0], rot[1], rot[2], 'XYZ');
      const q = new Quaternion().setFromEuler(_euler);
      quats.push(q);
    }
    tracks.push({ type: 'quaternion', boneName, quats });
  }

  let pelvisPosTrack = null;
  if (pelvisPositions) {
    pelvisPosTrack = pelvisPositions.map(([px, py, pz]) => [px, pelvisBindY + py, pz]);
  }

  return { name, duration, times, tracks, pelvisPosTrack };
}

function createGaitClip(name, duration, opts, pelvisBindY = PELVIS_BIND_Y) {
  const dir = opts.backward ? -1 : 1;
  const times = [0, duration * 0.25, duration * 0.5, duration * 0.75, duration];
  const s = opts.strideAngle * dir;
  const a = opts.armSwing * dir;

  const poses = [
    {
      Pelvis: [opts.torsoLean * 0.15, opts.pelvisTwist, -opts.lateralSway],
      Spine: [opts.torsoLean * 0.45, -opts.pelvisTwist * 0.5, opts.lateralSway * 0.5],
      Chest: [opts.torsoLean * 0.4, -opts.chestCounterTwist, 0],
      Neck: [-opts.torsoLean * 0.35, 0, 0],
      Head: [-opts.torsoLean * 0.3, opts.chestCounterTwist * 0.4, 0],
      LeftThigh: [-s * 0.92, 0, 0.02],
      LeftCalf: [opts.kneeFlexStance * 0.4, 0, 0],
      LeftFoot: [-0.22 * dir, 0, 0],
      LeftToe: [0.05, 0, 0],
      RightThigh: [s * 0.78, 0, -0.02],
      RightCalf: [opts.kneeFlexStance + 0.16, 0, 0],
      RightFoot: [opts.anklePush * dir, 0, 0],
      RightToe: [-0.28 * dir, 0, 0],
      LeftUpperArm: [a, 0, 0.09],
      LeftForearm: [-opts.elbowBend * 0.85, 0, 0],
      LeftFingers: [0, 0, -0.25],
      RightUpperArm: [-a, 0, -0.09],
      RightForearm: [-opts.elbowBend * 1.15, 0, 0],
      RightFingers: [0, 0, 0.25]
    },
    {
      Pelvis: [opts.torsoLean * 0.15, 0, 0.025],
      Spine: [opts.torsoLean * 0.45, 0, -0.015],
      Chest: [opts.torsoLean * 0.4, 0, 0],
      Neck: [-opts.torsoLean * 0.35, 0, 0],
      Head: [-opts.torsoLean * 0.3, 0, 0],
      LeftThigh: [-s * 0.12, 0, 0.02],
      LeftCalf: [opts.kneeFlexStance + 0.14, 0, 0],
      LeftFoot: [0.02, 0, 0],
      LeftToe: [0.0, 0, 0],
      RightThigh: [-s * 0.28, 0, -0.02],
      RightCalf: [opts.kneeFlexSwing, 0, 0],
      RightFoot: [0.12, 0, 0],
      RightToe: [0.0, 0, 0],
      LeftUpperArm: [0.04, 0, 0.10],
      LeftForearm: [-opts.elbowBend, 0, 0],
      LeftFingers: [0, 0, -0.28],
      RightUpperArm: [0.04, 0, -0.10],
      RightForearm: [-opts.elbowBend, 0, 0],
      RightFingers: [0, 0, 0.28]
    },
    {
      Pelvis: [opts.torsoLean * 0.15, -opts.pelvisTwist, opts.lateralSway],
      Spine: [opts.torsoLean * 0.45, opts.pelvisTwist * 0.5, -opts.lateralSway * 0.5],
      Chest: [opts.torsoLean * 0.4, opts.chestCounterTwist, 0],
      Neck: [-opts.torsoLean * 0.35, 0, 0],
      Head: [-opts.torsoLean * 0.3, -opts.chestCounterTwist * 0.4, 0],
      LeftThigh: [s * 0.78, 0, 0.02],
      LeftCalf: [opts.kneeFlexStance + 0.16, 0, 0],
      LeftFoot: [opts.anklePush * dir, 0, 0],
      LeftToe: [-0.28 * dir, 0, 0],
      RightThigh: [-s * 0.92, 0, -0.02],
      RightCalf: [opts.kneeFlexStance * 0.4, 0, 0],
      RightFoot: [-0.22 * dir, 0, 0],
      RightToe: [0.05, 0, 0],
      LeftUpperArm: [-a, 0, 0.09],
      LeftForearm: [-opts.elbowBend * 1.15, 0, 0],
      LeftFingers: [0, 0, -0.25],
      RightUpperArm: [a, 0, -0.09],
      RightForearm: [-opts.elbowBend * 0.85, 0, 0],
      RightFingers: [0, 0, 0.25]
    },
    {
      Pelvis: [opts.torsoLean * 0.15, 0, -0.025],
      Spine: [opts.torsoLean * 0.45, 0, 0.015],
      Chest: [opts.torsoLean * 0.4, 0, 0],
      Neck: [-opts.torsoLean * 0.35, 0, 0],
      Head: [-opts.torsoLean * 0.3, 0, 0],
      LeftThigh: [-s * 0.28, 0, 0.02],
      LeftCalf: [opts.kneeFlexSwing, 0, 0],
      LeftFoot: [0.12, 0, 0],
      LeftToe: [0.0, 0, 0],
      RightThigh: [-s * 0.12, 0, -0.02],
      RightCalf: [opts.kneeFlexStance + 0.14, 0, 0],
      RightFoot: [0.02, 0, 0],
      RightToe: [0.0, 0, 0],
      LeftUpperArm: [0.04, 0, 0.10],
      LeftForearm: [-opts.elbowBend, 0, 0],
      LeftFingers: [0, 0, -0.28],
      RightUpperArm: [0.04, 0, -0.10],
      RightForearm: [-opts.elbowBend, 0, 0],
      RightFingers: [0, 0, 0.28]
    }
  ];
  poses.push(poses[0]);

  const b = opts.pelvisBob;
  const pelvisPos = [
    [0, -b * 0.55, 0],
    [0.012, b * 0.45, 0],
    [0, -b * 0.55, 0],
    [-0.012, b * 0.45, 0],
    [0, -b * 0.55, 0]
  ];

  return buildClipFromKeyframes(name, duration, times, poses, pelvisPos, pelvisBindY);
}

function createStrafeClip(name, duration, side, pelvisBindY = PELVIS_BIND_Y) {
  const times = [0, duration * 0.25, duration * 0.5, duration * 0.75, duration];
  const lead = side;
  const poses = [
    {
      Pelvis: [0.06, 0, lead * 0.04],
      Spine: [0.06, -lead * 0.05, -lead * 0.04],
      Chest: [0.05, 0, 0],
      LeftThigh: [-0.14, 0, 0.28 * lead + 0.14],
      LeftCalf: [0.22, 0, 0],
      RightThigh: [-0.14, 0, 0.28 * lead - 0.14],
      RightCalf: [0.22, 0, 0],
      LeftUpperArm: [0.08, 0, 0.22],
      LeftForearm: [-0.45, 0, 0],
      RightUpperArm: [0.08, 0, -0.22],
      RightForearm: [-0.45, 0, 0]
    },
    {
      Pelvis: [0.08, 0, 0],
      Spine: [0.06, 0, 0],
      Chest: [0.06, 0, 0],
      LeftThigh: [-0.18, 0, 0.06],
      LeftCalf: [0.35, 0, 0],
      RightThigh: [-0.18, 0, -0.06],
      RightCalf: [0.35, 0, 0],
      LeftUpperArm: [0.12, 0, 0.18],
      LeftForearm: [-0.52, 0, 0],
      RightUpperArm: [0.12, 0, -0.18],
      RightForearm: [-0.52, 0, 0]
    },
    {
      Pelvis: [0.06, 0, -lead * 0.03],
      Spine: [0.06, lead * 0.05, lead * 0.03],
      Chest: [0.05, 0, 0],
      LeftThigh: [-0.12, 0, 0.18],
      LeftCalf: [0.18, 0, 0],
      RightThigh: [-0.12, 0, -0.18],
      RightCalf: [0.18, 0, 0],
      LeftUpperArm: [0.08, 0, 0.24],
      LeftForearm: [-0.42, 0, 0],
      RightUpperArm: [0.08, 0, -0.24],
      RightForearm: [-0.42, 0, 0]
    },
    {
      Pelvis: [0.08, 0, 0],
      Spine: [0.06, 0, 0],
      Chest: [0.06, 0, 0],
      LeftThigh: [-0.16, 0, 0.05],
      LeftCalf: [0.28, 0, 0],
      RightThigh: [-0.16, 0, -0.05],
      RightCalf: [0.28, 0, 0],
      LeftUpperArm: [0.12, 0, 0.18],
      LeftForearm: [-0.48, 0, 0],
      RightUpperArm: [0.12, 0, -0.18],
      RightForearm: [-0.48, 0, 0]
    }
  ];
  poses.push(poses[0]);
  return buildClipFromKeyframes(
    name,
    duration,
    times,
    poses,
    [
      [0, -0.025, 0],
      [0, 0.015, 0],
      [0, -0.02, 0],
      [0, 0.012, 0],
      [0, -0.025, 0]
    ],
    pelvisBindY
  );
}

const CLIP_CACHE_BY_PELVIS_Y = new Map();

export function buildCharacterAnimationClips(pelvisBindY = PELVIS_BIND_Y) {
  const key = Math.round(pelvisBindY * 1000);
  const cached = CLIP_CACHE_BY_PELVIS_Y.get(key);
  if (cached) return cached;

  const clips = {};

  clips.Idle = buildClipFromKeyframes(
    'Idle',
    3.2,
    [0, 0.8, 1.6, 2.4, 3.2],
    [
      {
        Pelvis: [0.02, 0.03, 0.01],
        Spine: [-0.01, -0.02, 0],
        Chest: [0.01, -0.02, 0],
        Neck: [0.02, 0.01, 0],
        Head: [0.01, 0.04, 0.01],
        LeftUpperArm: [0.04, 0.0, 0.085],
        LeftForearm: [-0.18, 0, 0],
        LeftHand: [0, 0, -0.05],
        LeftFingers: [0, 0, -0.26],
        LeftThumb: [0.15, 0, -0.1],
        RightUpperArm: [0.03, 0.0, -0.085],
        RightForearm: [-0.16, 0, 0],
        RightHand: [0, 0, 0.05],
        RightFingers: [0, 0, 0.26],
        RightThumb: [0.15, 0, 0.1],
        LeftThigh: [-0.03, 0.02, 0.025],
        LeftCalf: [0.05, 0, 0],
        RightThigh: [-0.01, -0.02, -0.025],
        RightCalf: [0.03, 0, 0]
      },
      {
        Pelvis: [0.025, 0.0, 0.015],
        Spine: [-0.02, 0.0, -0.01],
        Chest: [-0.018, 0.0, 0],
        Neck: [0.025, -0.02, 0],
        Head: [0.0, -0.03, 0],
        LeftUpperArm: [0.055, 0.0, 0.098],
        LeftForearm: [-0.21, 0, 0],
        LeftFingers: [0, 0, -0.3],
        RightUpperArm: [0.045, 0.0, -0.095],
        RightForearm: [-0.19, 0, 0],
        RightFingers: [0, 0, 0.3],
        LeftThigh: [-0.035, 0.02, 0.025],
        LeftCalf: [0.06, 0, 0],
        RightThigh: [-0.015, -0.02, -0.025],
        RightCalf: [0.035, 0, 0]
      },
      {
        Pelvis: [0.02, -0.03, -0.01],
        Spine: [-0.01, 0.02, 0.01],
        Chest: [0.015, 0.02, 0],
        Neck: [0.02, 0.01, 0],
        Head: [0.02, -0.05, -0.01],
        LeftUpperArm: [0.03, 0.0, 0.088],
        LeftForearm: [-0.17, 0, 0],
        LeftFingers: [0, 0, -0.25],
        RightUpperArm: [0.05, 0.0, -0.088],
        RightForearm: [-0.20, 0, 0],
        RightFingers: [0, 0, 0.25],
        LeftThigh: [-0.015, 0.02, 0.025],
        LeftCalf: [0.03, 0, 0],
        RightThigh: [-0.035, -0.02, -0.025],
        RightCalf: [0.06, 0, 0]
      },
      {
        Pelvis: [0.022, 0.0, 0.0],
        Spine: [-0.015, 0.0, 0.0],
        Chest: [-0.01, 0.0, 0],
        Neck: [0.02, 0.02, 0],
        Head: [0.005, 0.03, 0],
        LeftUpperArm: [0.045, 0.0, 0.092],
        LeftForearm: [-0.19, 0, 0],
        LeftFingers: [0, 0, -0.28],
        RightUpperArm: [0.04, 0.0, -0.092],
        RightForearm: [-0.18, 0, 0],
        RightFingers: [0, 0, 0.28],
        LeftThigh: [-0.025, 0.02, 0.025],
        LeftCalf: [0.04, 0, 0],
        RightThigh: [-0.025, -0.02, -0.025],
        RightCalf: [0.045, 0, 0]
      },
      {
        Pelvis: [0.02, 0.03, 0.01],
        Spine: [-0.01, -0.02, 0],
        Chest: [0.01, -0.02, 0],
        Neck: [0.02, 0.01, 0],
        Head: [0.01, 0.04, 0.01],
        LeftUpperArm: [0.04, 0.0, 0.085],
        LeftForearm: [-0.18, 0, 0],
        LeftHand: [0, 0, -0.05],
        LeftFingers: [0, 0, -0.26],
        LeftThumb: [0.15, 0, -0.1],
        RightUpperArm: [0.03, 0.0, -0.085],
        RightForearm: [-0.16, 0, 0],
        RightHand: [0, 0, 0.05],
        RightFingers: [0, 0, 0.26],
        RightThumb: [0.15, 0, 0.1],
        LeftThigh: [-0.03, 0.02, 0.025],
        LeftCalf: [0.05, 0, 0],
        RightThigh: [-0.01, -0.02, -0.025],
        RightCalf: [0.03, 0, 0]
      }
    ],
    [
      [0.008, -0.004, 0],
      [0.004, 0.002, 0],
      [-0.008, -0.004, 0],
      [0.0, 0.002, 0],
      [0.008, -0.004, 0]
    ],
    pelvisBindY
  );

  clips.Walk = createGaitClip('Walk', 1.0, {
    strideAngle: 0.46,
    kneeFlexSwing: 0.72,
    kneeFlexStance: 0.12,
    armSwing: 0.38,
    elbowBend: 0.34,
    torsoLean: 0.06,
    pelvisBob: 0.028,
    pelvisTwist: 0.09,
    chestCounterTwist: 0.11,
    anklePush: 0.28,
    lateralSway: 0.035
  }, pelvisBindY);

  clips.FastWalk = createGaitClip('FastWalk', 0.78, {
    strideAngle: 0.58,
    kneeFlexSwing: 0.92,
    kneeFlexStance: 0.16,
    armSwing: 0.56,
    elbowBend: 0.62,
    torsoLean: 0.11,
    pelvisBob: 0.038,
    pelvisTwist: 0.12,
    chestCounterTwist: 0.14,
    anklePush: 0.35,
    lateralSway: 0.03
  }, pelvisBindY);

  clips.Run = createGaitClip('Run', 0.58, {
    strideAngle: 0.88,
    kneeFlexSwing: 1.38,
    kneeFlexStance: 0.25,
    armSwing: 0.92,
    elbowBend: 1.22,
    torsoLean: 0.22,
    pelvisBob: 0.062,
    pelvisTwist: 0.17,
    chestCounterTwist: 0.21,
    anklePush: 0.46,
    lateralSway: 0.024
  }, pelvisBindY);

  clips.Sprint = createGaitClip('Sprint', 0.48, {
    strideAngle: 1.08,
    kneeFlexSwing: 1.60,
    kneeFlexStance: 0.28,
    armSwing: 1.14,
    elbowBend: 1.44,
    torsoLean: 0.30,
    pelvisBob: 0.074,
    pelvisTwist: 0.20,
    chestCounterTwist: 0.25,
    anklePush: 0.54,
    lateralSway: 0.018
  }, pelvisBindY);

  clips.WalkBackward = createGaitClip('WalkBackward', 1.05, {
    strideAngle: 0.38,
    kneeFlexSwing: 0.62,
    kneeFlexStance: 0.14,
    armSwing: 0.26,
    elbowBend: 0.32,
    torsoLean: -0.04,
    pelvisBob: 0.022,
    pelvisTwist: 0.07,
    chestCounterTwist: 0.08,
    anklePush: 0.20,
    lateralSway: 0.025,
    backward: true
  }, pelvisBindY);

  clips.StrafeLeft = createStrafeClip('StrafeLeft', 0.85, 1, pelvisBindY);
  clips.StrafeRight = createStrafeClip('StrafeRight', 0.85, -1, pelvisBindY);

  clips.Jump = buildClipFromKeyframes(
    'Jump',
    0.72,
    [0.0, 0.13, 0.28, 0.50, 0.72],
    [
      {
        Pelvis: [0.16, 0, 0],
        Spine: [0.18, 0, 0],
        Chest: [0.12, 0, 0],
        Head: [-0.22, 0, 0],
        LeftThigh: [-0.55, 0, 0.05],
        LeftCalf: [0.95, 0, 0],
        LeftFoot: [-0.38, 0, 0],
        RightThigh: [-0.55, 0, -0.05],
        RightCalf: [0.95, 0, 0],
        RightFoot: [-0.38, 0, 0],
        LeftUpperArm: [0.55, 0, 0.18],
        LeftForearm: [-0.55, 0, 0],
        RightUpperArm: [0.55, 0, -0.18],
        RightForearm: [-0.55, 0, 0]
      },
      {
        Pelvis: [-0.04, 0, 0],
        Spine: [-0.04, 0, 0],
        Chest: [-0.05, 0, 0],
        Head: [0.06, 0, 0],
        LeftThigh: [-0.15, 0, 0.03],
        LeftCalf: [0.22, 0, 0],
        LeftFoot: [0.35, 0, 0],
        RightThigh: [-0.05, 0, -0.03],
        RightCalf: [0.12, 0, 0],
        RightFoot: [0.42, 0, 0],
        LeftUpperArm: [-0.95, 0, 0.35],
        LeftForearm: [-0.65, 0, 0],
        LeftFingers: [0, 0, -0.45],
        RightUpperArm: [-0.85, 0, -0.35],
        RightForearm: [-0.65, 0, 0],
        RightFingers: [0, 0, 0.45]
      },
      {
        Pelvis: [0.05, 0.05, 0],
        Spine: [0.06, -0.04, 0],
        Chest: [0.04, -0.03, 0],
        Head: [-0.08, 0, 0],
        LeftThigh: [-0.68, 0, 0.06],
        LeftCalf: [1.10, 0, 0],
        LeftFoot: [0.18, 0, 0],
        RightThigh: [-0.22, 0, -0.06],
        RightCalf: [0.55, 0, 0],
        RightFoot: [0.28, 0, 0],
        LeftUpperArm: [-0.45, 0, 0.48],
        LeftForearm: [-0.82, 0, 0],
        RightUpperArm: [-0.65, 0, -0.52],
        RightForearm: [-0.72, 0, 0]
      },
      {
        Pelvis: [0.06, 0, 0],
        Spine: [0.05, 0, 0],
        Chest: [0.05, 0, 0],
        Head: [0.04, 0, 0],
        LeftThigh: [-0.46, 0, 0.06],
        LeftCalf: [0.78, 0, 0],
        LeftFoot: [0.12, 0, 0],
        RightThigh: [-0.32, 0, -0.06],
        RightCalf: [0.62, 0, 0],
        RightFoot: [0.16, 0, 0],
        LeftUpperArm: [-0.22, 0, 0.56],
        LeftForearm: [-0.68, 0, 0],
        RightUpperArm: [-0.32, 0, -0.58],
        RightForearm: [-0.68, 0, 0]
      },
      {
        Pelvis: [0.08, 0, 0],
        Spine: [0.08, 0, 0],
        Chest: [0.06, 0, 0],
        Head: [0.06, 0, 0],
        LeftThigh: [-0.36, 0, 0.07],
        LeftCalf: [0.62, 0, 0],
        LeftFoot: [0.08, 0, 0],
        RightThigh: [-0.28, 0, -0.07],
        RightCalf: [0.54, 0, 0],
        RightFoot: [0.10, 0, 0],
        LeftUpperArm: [-0.15, 0, 0.62],
        LeftForearm: [-0.60, 0, 0],
        RightUpperArm: [-0.18, 0, -0.62],
        RightForearm: [-0.60, 0, 0]
      }
    ],
    [
      [0, -0.14, 0],
      [0, 0.05, 0],
      [0, 0.06, 0],
      [0, 0.03, 0],
      [0, 0.0, 0]
    ],
    pelvisBindY
  );

  clips.Fall = buildClipFromKeyframes(
    'Fall',
    0.75,
    [0, 0.375, 0.75],
    [
      {
        Pelvis: [0.08, 0.02, 0],
        Spine: [0.08, 0, 0],
        Chest: [0.06, 0, 0],
        Head: [0.08, 0, 0],
        LeftThigh: [-0.36, 0, 0.07],
        LeftCalf: [0.62, 0, 0],
        LeftFoot: [0.14, 0, 0],
        RightThigh: [-0.26, 0, -0.07],
        RightCalf: [0.52, 0, 0],
        RightFoot: [0.18, 0, 0],
        LeftUpperArm: [-0.20, 0, 0.68],
        LeftForearm: [-0.55, 0, 0],
        RightUpperArm: [-0.26, 0, -0.66],
        RightForearm: [-0.55, 0, 0]
      },
      {
        Pelvis: [0.10, -0.02, 0],
        Spine: [0.09, 0, 0],
        Chest: [0.07, 0, 0],
        Head: [0.10, 0, 0],
        LeftThigh: [-0.28, 0, 0.07],
        LeftCalf: [0.52, 0, 0],
        LeftFoot: [0.18, 0, 0],
        RightThigh: [-0.34, 0, -0.07],
        RightCalf: [0.62, 0, 0],
        RightFoot: [0.14, 0, 0],
        LeftUpperArm: [-0.30, 0, 0.76],
        LeftForearm: [-0.62, 0, 0],
        RightUpperArm: [-0.18, 0, -0.74],
        RightForearm: [-0.62, 0, 0]
      },
      {
        Pelvis: [0.08, 0.02, 0],
        Spine: [0.08, 0, 0],
        Chest: [0.06, 0, 0],
        Head: [0.08, 0, 0],
        LeftThigh: [-0.36, 0, 0.07],
        LeftCalf: [0.62, 0, 0],
        LeftFoot: [0.14, 0, 0],
        RightThigh: [-0.26, 0, -0.07],
        RightCalf: [0.52, 0, 0],
        RightFoot: [0.18, 0, 0],
        LeftUpperArm: [-0.20, 0, 0.68],
        LeftForearm: [-0.55, 0, 0],
        RightUpperArm: [-0.26, 0, -0.66],
        RightForearm: [-0.55, 0, 0]
      }
    ],
    [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0]
    ],
    pelvisBindY
  );

  clips.Land = buildClipFromKeyframes(
    'Land',
    0.44,
    [0, 0.12, 0.28, 0.44],
    [
      {
        Pelvis: [0.10, 0, 0],
        Spine: [0.14, 0, 0],
        Chest: [0.10, 0, 0],
        LeftThigh: [-0.34, 0, 0.04],
        LeftCalf: [0.62, 0, 0],
        LeftFoot: [-0.24, 0, 0],
        RightThigh: [-0.34, 0, -0.04],
        RightCalf: [0.62, 0, 0],
        RightFoot: [-0.24, 0, 0],
        LeftUpperArm: [0.16, 0, 0.34],
        LeftForearm: [-0.45, 0, 0],
        RightUpperArm: [0.16, 0, -0.34],
        RightForearm: [-0.45, 0, 0]
      },
      {
        Pelvis: [0.16, 0, 0],
        Spine: [0.20, 0, 0],
        Chest: [0.14, 0, 0],
        Head: [-0.24, 0, 0],
        LeftThigh: [-0.64, 0, 0.05],
        LeftCalf: [1.14, 0, 0],
        LeftFoot: [-0.44, 0, 0],
        RightThigh: [-0.64, 0, -0.05],
        RightCalf: [1.14, 0, 0],
        RightFoot: [-0.44, 0, 0],
        LeftUpperArm: [0.35, 0, 0.28],
        LeftForearm: [-0.62, 0, 0],
        RightUpperArm: [0.35, 0, -0.28],
        RightForearm: [-0.62, 0, 0]
      },
      {
        Pelvis: [0.06, 0, 0],
        Spine: [0.06, 0, 0],
        Chest: [0.04, 0, 0],
        Head: [-0.08, 0, 0],
        LeftThigh: [-0.22, 0, 0.03],
        LeftCalf: [0.40, 0, 0],
        LeftFoot: [-0.14, 0, 0],
        RightThigh: [-0.22, 0, -0.03],
        RightCalf: [0.40, 0, 0],
        RightFoot: [-0.14, 0, 0],
        LeftUpperArm: [0.12, 0, 0.14],
        LeftForearm: [-0.30, 0, 0],
        RightUpperArm: [0.12, 0, -0.14],
        RightForearm: [-0.30, 0, 0]
      },
      {
        Pelvis: [0.02, 0, 0],
        Spine: [0, 0, 0],
        Chest: [0, 0, 0],
        Head: [0, 0, 0],
        LeftThigh: [-0.03, 0, 0.025],
        LeftCalf: [0.05, 0, 0],
        LeftFoot: [0, 0, 0],
        RightThigh: [-0.01, 0, -0.025],
        RightCalf: [0.03, 0, 0],
        RightFoot: [0, 0, 0],
        LeftUpperArm: [0.04, 0, 0.09],
        LeftForearm: [-0.18, 0, 0],
        RightUpperArm: [0.04, 0, -0.09],
        RightForearm: [-0.18, 0, 0]
      }
    ],
    [
      [0, -0.06, 0],
      [0, -0.18, 0],
      [0, -0.05, 0],
      [0, 0.0, 0]
    ],
    pelvisBindY
  );

  for (const [clipName, sign] of [['TurnLeft', 1], ['TurnRight', -1]]) {
    clips[clipName] = buildClipFromKeyframes(
      clipName,
      0.45,
      [0, 0.22, 0.45],
      [
        { Pelvis: [0, 0, 0], Chest: [0, sign * 0.14, 0], Head: [0, sign * 0.22, 0] },
        {
          Pelvis: [0.04, sign * 0.18, 0],
          Chest: [0.04, sign * 0.12, 0],
          Head: [0, sign * 0.14, 0],
          LeftThigh: [-0.16, 0, 0.03],
          LeftCalf: [0.34, 0, 0],
          RightThigh: [-0.06, 0, -0.03],
          RightCalf: [0.14, 0, 0]
        },
        { Pelvis: [0, 0, 0], Chest: [0, 0, 0], Head: [0, 0, 0], LeftThigh: [0, 0, 0.025], LeftCalf: [0.04, 0, 0], RightThigh: [0, 0, -0.025], RightCalf: [0.04, 0, 0] }
      ],
      null,
      pelvisBindY
    );
  }

  clips.StartWalk = buildClipFromKeyframes(
    'StartWalk',
    0.36,
    [0, 0.18, 0.36],
    [
      { Pelvis: [0.02, 0, 0], Spine: [0.04, 0, 0], LeftThigh: [-0.03, 0, 0.02], LeftCalf: [0.05, 0, 0] },
      { Pelvis: [0.05, 0.04, 0], Spine: [0.08, -0.04, 0], LeftThigh: [-0.38, 0, 0.02], LeftCalf: [0.58, 0, 0], RightUpperArm: [-0.25, 0, -0.09] },
      { Pelvis: [0.03, 0.08, 0], Spine: [0.05, -0.06, 0], LeftThigh: [-0.42, 0, 0.02], LeftCalf: [0.12, 0, 0], RightUpperArm: [-0.34, 0, -0.09] }
    ],
    null,
    pelvisBindY
  );
  clips.StopWalk = buildClipFromKeyframes(
    'StopWalk',
    0.36,
    [0, 0.18, 0.36],
    [
      { Pelvis: [0.04, -0.06, 0], LeftThigh: [-0.25, 0, 0.02], LeftCalf: [0.32, 0, 0], RightThigh: [0.16, 0, -0.02], RightCalf: [0.18, 0, 0] },
      { Pelvis: [0.03, 0, 0], Spine: [0.02, 0, 0], LeftThigh: [-0.12, 0, 0.02], LeftCalf: [0.20, 0, 0], RightThigh: [-0.08, 0, -0.02], RightCalf: [0.16, 0, 0] },
      { Pelvis: [0.02, 0, 0], Spine: [0, 0, 0], LeftThigh: [-0.03, 0, 0.025], LeftCalf: [0.05, 0, 0], RightThigh: [-0.01, 0, -0.025], RightCalf: [0.03, 0, 0] }
    ],
    null,
    pelvisBindY
  );

  CLIP_CACHE_BY_PELVIS_Y.set(key, clips);
  return clips;
}

function sampleClipPose(clip, timeSec, outSample = null) {
  const times = clip.times;
  const dur = Math.max(1e-5, clip.duration);
  const t = clamp(timeSec, 0, dur);

  let k0 = 0;
  let k1 = 0;
  let alpha = 0;
  for (let i = 0; i < times.length - 1; i++) {
    if (t >= times[i] && t <= times[i + 1]) {
      k0 = i;
      k1 = i + 1;
      const span = times[k1] - times[k0];
      alpha = span > 1e-6 ? (t - times[k0]) / span : 0;
      break;
    }
  }

  const quats = outSample ? outSample.quats : {};
  for (let i = 0; i < clip.tracks.length; i++) {
    const tr = clip.tracks[i];
    let q = quats[tr.boneName];
    if (!q) {
      q = new Quaternion();
      quats[tr.boneName] = q;
    }
    q.slerpQuaternions(tr.quats[k0], tr.quats[k1], alpha);
  }

  let pelvisPos = null;
  if (clip.pelvisPosTrack) {
    const p0 = clip.pelvisPosTrack[k0];
    const p1 = clip.pelvisPosTrack[k1];
    if (outSample) {
      outSample.pelvisPos[0] = p0[0] + (p1[0] - p0[0]) * alpha;
      outSample.pelvisPos[1] = p0[1] + (p1[1] - p0[1]) * alpha;
      outSample.pelvisPos[2] = p0[2] + (p1[2] - p0[2]) * alpha;
      outSample.hasPelvisPos = true;
      pelvisPos = outSample.pelvisPos;
    } else {
      pelvisPos = [
        p0[0] + (p1[0] - p0[0]) * alpha,
        p0[1] + (p1[1] - p0[1]) * alpha,
        p0[2] + (p1[2] - p0[2]) * alpha
      ];
    }
  } else if (outSample) {
    outSample.hasPelvisPos = false;
  }

  if (outSample) return outSample;
  return { quats, pelvisPos };
}

export class CharacterAnimator {
  constructor(rig) {
    this.rig = rig;
    this.boneMap = rig.boneMap;
    this.bones = rig.bones;
    this.pelvisBindY = rig.pelvisBindY ?? PELVIS_BIND_Y;
    this.clips = buildCharacterAnimationClips(this.pelvisBindY);

    this.metaByName = new Map();
    for (const meta of ANIMATION_MANIFEST) {
      this.metaByName.set(meta.name, meta);
    }

    this.activeName = 'Idle';
    this.activeTime = 0;
    this.activeSpeed = 1.0;

    this.prevName = null;
    this.prevTime = 0;
    this.prevSpeed = 1.0;
    this.blendAlpha = 1.0;
    this.blendDuration = 0.18;

    this.poseOverride = null;
    this.currentTurnLean = 0;
    this.landingCompression = 0;
    this.windPhase = 0;
    this._activeSampleScratch = { quats: {}, pelvisPos: [0, this.pelvisBindY, 0], hasPelvisPos: false };
    this._prevSampleScratch = { quats: {}, pelvisPos: [0, this.pelvisBindY, 0], hasPelvisPos: false };
    this._defaultPelvisPos = [0, this.pelvisBindY, 0];
  }

  setRig(rig) {
    this.rig = rig;
    this.boneMap = rig.boneMap;
    this.bones = rig.bones;
    this.pelvisBindY = rig.pelvisBindY ?? PELVIS_BIND_Y;
    this.clips = buildCharacterAnimationClips(this.pelvisBindY);
  }

  setPoseOverride(clipName) {
    this.poseOverride = clipName;
    if (clipName && this.clips[clipName]) {
      this._transitionTo(clipName, 0.18, 1.0);
    }
  }

  triggerLandingImpact(impactSpeed) {
    this.landingCompression = Math.min(0.24, Math.max(0.06, impactSpeed * 0.022));
  }

  _transitionTo(name, fadeSec, timeScale) {
    if (!this.clips[name]) return;
    if (this.activeName !== name) {
      this.prevName = this.activeName;
      this.prevTime = this.activeTime;
      this.prevSpeed = this.activeSpeed;
      this.activeName = name;
      this.activeTime = 0;
      this.activeSpeed = timeScale;
      this.blendDuration = Math.max(0.04, fadeSec);
      this.blendAlpha = 0.0;
    } else {
      this.activeSpeed = timeScale;
    }
  }

  _advanceClipTime(name, currentTime, dt, speed) {
    const meta = this.metaByName.get(name);
    const clip = this.clips[name];
    if (!clip) return 0;
    const next = currentTime + dt * speed;
    if (!meta || meta.loop) {
      return next % clip.duration;
    }
    return Math.min(clip.duration, next);
  }

  update(dt, locomotionState, horizontalSpeed, turnDelta = 0, windSpeed = 0, windAngle = 0) {
    let clipName = 'Idle';
    let fadeSec = 0.18;
    let timeScale = 1.0;

    if (this.poseOverride && this.clips[this.poseOverride]) {
      clipName = this.poseOverride;
      fadeSec = 0.16;
      timeScale = 1.0;
    } else {
      switch (locomotionState) {
        case 'idle':
          clipName = 'Idle';
          fadeSec = 0.24;
          break;
        case 'walk':
          clipName = 'Walk';
          fadeSec = 0.16;
          timeScale = clamp(horizontalSpeed / 2.2, 0.55, 1.4);
          break;
        case 'fastWalk':
          clipName = 'FastWalk';
          fadeSec = 0.14;
          timeScale = clamp(horizontalSpeed / 3.5, 0.75, 1.35);
          break;
        case 'run':
          clipName = 'Run';
          fadeSec = 0.11;
          timeScale = clamp(horizontalSpeed / 6.2, 0.78, 1.32);
          break;
        case 'sprint':
          clipName = 'Sprint';
          fadeSec = 0.11;
          timeScale = clamp(horizontalSpeed / 9.2, 0.85, 1.28);
          break;
        case 'walkBackward':
          clipName = 'WalkBackward';
          fadeSec = 0.16;
          timeScale = clamp(horizontalSpeed / 1.6, 0.6, 1.3);
          break;
        case 'strafeLeft':
          clipName = 'StrafeLeft';
          fadeSec = 0.16;
          timeScale = clamp(horizontalSpeed / 1.9, 0.6, 1.3);
          break;
        case 'strafeRight':
          clipName = 'StrafeRight';
          fadeSec = 0.16;
          timeScale = clamp(horizontalSpeed / 1.9, 0.6, 1.3);
          break;
        case 'jump':
          clipName = 'Jump';
          fadeSec = 0.08;
          break;
        case 'fall':
          clipName = 'Fall';
          fadeSec = 0.20;
          break;
        case 'land':
          clipName = 'Land';
          fadeSec = 0.07;
          break;
        default:
          clipName = 'Idle';
      }
    }

    this._transitionTo(clipName, fadeSec, timeScale);
    this.activeTime = this._advanceClipTime(this.activeName, this.activeTime, dt, this.activeSpeed);

    if (this.prevName && this.blendAlpha < 1.0) {
      this.prevTime = this._advanceClipTime(this.prevName, this.prevTime, dt, this.prevSpeed);
      this.blendAlpha = Math.min(1.0, this.blendAlpha + dt / this.blendDuration);
      if (this.blendAlpha >= 1.0) {
        this.prevName = null;
      }
    }

    // Reset skeleton to clean bind pose before applying sampled animations + procedural offsets
    resetBonesToBindPose(this.bones);

    const activeSample = sampleClipPose(this.clips[this.activeName], this.activeTime, this._activeSampleScratch);
    const prevSample = this.prevName && this.blendAlpha < 1.0
      ? sampleClipPose(this.clips[this.prevName], this.prevTime, this._prevSampleScratch)
      : null;

    const w = prevSample ? this.blendAlpha : 1.0;

    for (let i = 0; i < this.bones.length; i++) {
      const bone = this.bones[i];
      const qTarget = activeSample.quats[bone.name];
      const qPrev = prevSample ? prevSample.quats[bone.name] : null;
      if (qTarget && qPrev) {
        bone.quaternion.slerpQuaternions(qPrev, qTarget, w);
      } else if (qTarget) {
        bone.quaternion.slerpQuaternions(_tmpQuat.set(0, 0, 0, 1), qTarget, w);
      } else if (qPrev) {
        bone.quaternion.slerpQuaternions(qPrev, _tmpQuat.set(0, 0, 0, 1), w);
      }
    }

    const pelvis = this.boneMap.Pelvis;
    if (pelvis) {
      this._defaultPelvisPos[1] = this.pelvisBindY;
      const pTarget = activeSample.hasPelvisPos ? activeSample.pelvisPos : this._defaultPelvisPos;
      const pPrev = prevSample
        ? (prevSample.hasPelvisPos ? prevSample.pelvisPos : this._defaultPelvisPos)
        : pTarget;
      pelvis.position.x = pPrev[0] + (pTarget[0] - pPrev[0]) * w;
      pelvis.position.y = pPrev[1] + (pTarget[1] - pPrev[1]) * w;
      pelvis.position.z = pPrev[2] + (pTarget[2] - pPrev[2]) * w;
    }

    // Procedural Balance & Environmental Wind Layer (skip when previewing explicit pose override)
    if (!this.poseOverride) {
      const targetLean = clamp(-turnDelta * 0.032, -0.14, 0.14);
      this.currentTurnLean = damp(this.currentTurnLean, targetLean, 9, dt);
      this.landingCompression = damp(this.landingCompression, 0, 14, dt);

      const spine = this.boneMap.Spine;
      if (spine && Math.abs(this.currentTurnLean) > 1e-4) {
        _euler.set(0, 0, this.currentTurnLean * 0.7, 'XYZ');
        _tmpQuatB.setFromEuler(_euler);
        spine.quaternion.multiply(_tmpQuatB);
      }
      if (pelvis) {
        if (Math.abs(this.currentTurnLean) > 1e-4) {
          _euler.set(0, 0, this.currentTurnLean * 0.35, 'XYZ');
          _tmpQuatB.setFromEuler(_euler);
          pelvis.quaternion.multiply(_tmpQuatB);
        }
        pelvis.position.y -= this.landingCompression * 0.45;
      }

      if (windSpeed > 0.05) {
        this.windPhase += dt * (2.2 + windSpeed * 1.4);
        const gust = (Math.sin(this.windPhase) * 0.5 + Math.sin(this.windPhase * 2.3) * 0.5) * windSpeed * 0.012;
        const head = this.boneMap.Head;
        if (head) {
          _euler.set(Math.cos(windAngle) * gust * 0.35, 0, Math.sin(windAngle) * gust * 0.5, 'XYZ');
          _tmpQuatB.setFromEuler(_euler);
          head.quaternion.multiply(_tmpQuatB);
        }
      }
    }

    this.rig.updateWorldMatrices();
    return clipName;
  }

  getAllClips() {
    return Object.values(this.clips);
  }
}
