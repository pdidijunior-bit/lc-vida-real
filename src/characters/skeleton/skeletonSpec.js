export const CHARACTER_DIMENSIONS = {
  heightMeters: 1.78,
  shoulderWidthMeters: 0.44,
  hipWidthMeters: 0.31,
  eyeHeightMeters: 1.63,
  headLengthMeters: 0.23,
  armSpanMeters: 1.74,
  massKg: 74,
  units: '1 unit = 1 meter (Y-up, +Z forward)'
};

// Complete 26-bone humanoid skeleton hierarchy
// Facing +Z in bind pose; Left is +X, Right is -X.
export const SKELETON_SPEC = [
  { name: 'Root', parent: null, position: [0, 0, 0], worldBindY: 0.0, role: 'Ground contact root pivot' },
  { name: 'Pelvis', parent: 'Root', position: [0, 0.94, 0], worldBindY: 0.94, role: 'Center of mass & hip root' },
  { name: 'Spine', parent: 'Pelvis', position: [0, 0.13, 0.01], worldBindY: 1.07, role: 'Lumbar spine articulation' },
  { name: 'Chest', parent: 'Spine', position: [0, 0.21, 0.0], worldBindY: 1.28, role: 'Thoracic ribcage & breathing' },
  { name: 'Neck', parent: 'Chest', position: [0, 0.21, -0.01], worldBindY: 1.49, role: 'Cervical neck base' },
  { name: 'Head', parent: 'Neck', position: [0, 0.09, 0.01], worldBindY: 1.58, role: 'Skull, face & hair anchor' },

  // Left Arm (+X side)
  { name: 'LeftShoulder', parent: 'Chest', position: [0.06, 0.16, 0.0], worldBindY: 1.44, role: 'Left clavicle' },
  { name: 'LeftUpperArm', parent: 'LeftShoulder', position: [0.145, -0.01, -0.01], worldBindY: 1.43, role: 'Left shoulder joint' },
  { name: 'LeftForearm', parent: 'LeftUpperArm', position: [0.02, -0.28, 0.0], worldBindY: 1.15, role: 'Left elbow joint' },
  { name: 'LeftHand', parent: 'LeftForearm', position: [0.01, -0.25, 0.01], worldBindY: 0.90, role: 'Left wrist & palm' },
  { name: 'LeftFingers', parent: 'LeftHand', position: [0.0, -0.085, 0.01], worldBindY: 0.815, role: 'Left 4-finger curl chain' },
  { name: 'LeftThumb', parent: 'LeftHand', position: [-0.01, -0.035, 0.035], worldBindY: 0.865, role: 'Left thumb articulation' },

  // Right Arm (-X side)
  { name: 'RightShoulder', parent: 'Chest', position: [-0.06, 0.16, 0.0], worldBindY: 1.44, role: 'Right clavicle' },
  { name: 'RightUpperArm', parent: 'RightShoulder', position: [-0.145, -0.01, -0.01], worldBindY: 1.43, role: 'Right shoulder joint' },
  { name: 'RightForearm', parent: 'RightUpperArm', position: [-0.02, -0.28, 0.0], worldBindY: 1.15, role: 'Right elbow joint' },
  { name: 'RightHand', parent: 'RightForearm', position: [-0.01, -0.25, 0.01], worldBindY: 0.90, role: 'Right wrist & palm' },
  { name: 'RightFingers', parent: 'RightHand', position: [0.0, -0.085, 0.01], worldBindY: 0.815, role: 'Right 4-finger curl chain' },
  { name: 'RightThumb', parent: 'RightHand', position: [0.01, -0.035, 0.035], worldBindY: 0.865, role: 'Right thumb articulation' },

  // Left Leg (+X side)
  { name: 'LeftThigh', parent: 'Pelvis', position: [0.095, -0.03, 0.0], worldBindY: 0.91, role: 'Left hip ball joint' },
  { name: 'LeftCalf', parent: 'LeftThigh', position: [0.0, -0.43, 0.0], worldBindY: 0.48, role: 'Left knee hinge' },
  { name: 'LeftFoot', parent: 'LeftCalf', position: [0.0, -0.40, -0.01], worldBindY: 0.08, role: 'Left ankle joint' },
  { name: 'LeftToe', parent: 'LeftFoot', position: [0.0, -0.055, 0.12], worldBindY: 0.025, role: 'Left forefoot & toe push-off' },

  // Right Leg (-X side)
  { name: 'RightThigh', parent: 'Pelvis', position: [-0.095, -0.03, 0.0], worldBindY: 0.91, role: 'Right hip ball joint' },
  { name: 'RightCalf', parent: 'RightThigh', position: [0.0, -0.43, 0.0], worldBindY: 0.48, role: 'Right knee hinge' },
  { name: 'RightFoot', parent: 'RightCalf', position: [0.0, -0.40, -0.01], worldBindY: 0.08, role: 'Right ankle joint' },
  { name: 'RightToe', parent: 'RightFoot', position: [0.0, -0.055, 0.12], worldBindY: 0.025, role: 'Right forefoot & toe push-off' }
];

export const BONE_INDEX_BY_NAME = Object.fromEntries(
  SKELETON_SPEC.map((b, i) => [b.name, i])
);
