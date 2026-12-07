export const FEMALE_CHARACTER_DIMENSIONS = {
  heightMeters: 1.69,
  shoulderWidthMeters: 0.37,
  hipWidthMeters: 0.34,
  eyeHeightMeters: 1.584,
  headLengthMeters: 0.215,
  armSpanMeters: 1.61,
  massKg: 62,
  units: '1 unit = 1 meter (Y-up, +Z forward)'
};

// Complete 26-bone humanoid skeleton sharing identical bone names & index order as SKELETON_SPEC
export const FEMALE_SKELETON_SPEC = [
  { name: 'Root', parent: null, position: [0, 0, 0], worldBindY: 0.0, role: 'Ground contact root pivot' },
  { name: 'Pelvis', parent: 'Root', position: [0, 0.90, 0], worldBindY: 0.90, role: 'Center of mass & hip root' },
  { name: 'Spine', parent: 'Pelvis', position: [0, 0.125, 0.01], worldBindY: 1.025, role: 'Lumbar spine articulation' },
  { name: 'Chest', parent: 'Spine', position: [0, 0.195, 0.0], worldBindY: 1.22, role: 'Thoracic ribcage & breathing' },
  { name: 'Neck', parent: 'Chest', position: [0, 0.195, -0.01], worldBindY: 1.415, role: 'Cervical neck base' },
  { name: 'Head', parent: 'Neck', position: [0, 0.085, 0.01], worldBindY: 1.50, role: 'Skull, face & hair anchor' },

  // Left Arm (+X side)
  { name: 'LeftShoulder', parent: 'Chest', position: [0.048, 0.150, 0.0], worldBindY: 1.37, role: 'Left clavicle' },
  { name: 'LeftUpperArm', parent: 'LeftShoulder', position: [0.122, -0.01, -0.01], worldBindY: 1.36, role: 'Left shoulder joint' },
  { name: 'LeftForearm', parent: 'LeftUpperArm', position: [0.018, -0.260, 0.0], worldBindY: 1.10, role: 'Left elbow joint' },
  { name: 'LeftHand', parent: 'LeftForearm', position: [0.008, -0.235, 0.01], worldBindY: 0.865, role: 'Left wrist & palm' },
  { name: 'LeftFingers', parent: 'LeftHand', position: [0.0, -0.080, 0.01], worldBindY: 0.785, role: 'Left 4-finger curl chain' },
  { name: 'LeftThumb', parent: 'LeftHand', position: [-0.009, -0.032, 0.032], worldBindY: 0.833, role: 'Left thumb articulation' },

  // Right Arm (-X side)
  { name: 'RightShoulder', parent: 'Chest', position: [-0.048, 0.150, 0.0], worldBindY: 1.37, role: 'Right clavicle' },
  { name: 'RightUpperArm', parent: 'RightShoulder', position: [-0.122, -0.01, -0.01], worldBindY: 1.36, role: 'Right shoulder joint' },
  { name: 'RightForearm', parent: 'RightUpperArm', position: [-0.018, -0.260, 0.0], worldBindY: 1.10, role: 'Right elbow joint' },
  { name: 'RightHand', parent: 'RightForearm', position: [-0.008, -0.235, 0.01], worldBindY: 0.865, role: 'Right wrist & palm' },
  { name: 'RightFingers', parent: 'RightHand', position: [0.0, -0.080, 0.01], worldBindY: 0.785, role: 'Right 4-finger curl chain' },
  { name: 'RightThumb', parent: 'RightHand', position: [0.009, -0.032, 0.032], worldBindY: 0.833, role: 'Right thumb articulation' },

  // Left Leg (+X side)
  { name: 'LeftThigh', parent: 'Pelvis', position: [0.090, -0.03, 0.0], worldBindY: 0.87, role: 'Left hip ball joint' },
  { name: 'LeftCalf', parent: 'LeftThigh', position: [0.0, -0.41, 0.0], worldBindY: 0.46, role: 'Left knee hinge' },
  { name: 'LeftFoot', parent: 'LeftCalf', position: [0.0, -0.38, -0.01], worldBindY: 0.08, role: 'Left ankle joint' },
  { name: 'LeftToe', parent: 'LeftFoot', position: [0.0, -0.055, 0.112], worldBindY: 0.025, role: 'Left forefoot & toe push-off' },

  // Right Leg (-X side)
  { name: 'RightThigh', parent: 'Pelvis', position: [-0.090, -0.03, 0.0], worldBindY: 0.87, role: 'Right hip ball joint' },
  { name: 'RightCalf', parent: 'RightThigh', position: [0.0, -0.41, 0.0], worldBindY: 0.46, role: 'Right knee hinge' },
  { name: 'RightFoot', parent: 'RightCalf', position: [0.0, -0.38, -0.01], worldBindY: 0.08, role: 'Right ankle joint' },
  { name: 'RightToe', parent: 'RightFoot', position: [0.0, -0.055, 0.112], worldBindY: 0.025, role: 'Right forefoot & toe push-off' }
];
