/**
 * Authoritative technical specification for the 2021 US-Spec
 * Toyota Land Cruiser 200 V8 (URJ200 / VX-R Late Facelift Exterior Reference).
 * Units: SI (meters, kilograms, seconds, radians, Newtons, N*m, Watts).
 * Coordinate frame: +Z forward, +Y up, +X vehicle-left (LHD driver side).
 */
export const LC200_SPEC = Object.freeze({
  id: 'toyota_land_cruiser_200_v8_2021',
  brand: 'Toyota',
  model: 'Land Cruiser 200 V8 VX-R (URJ200 2021 US-Spec)',

  dimensions: Object.freeze({
    length: 4.950,
    width: 1.980,
    height: 1.880,
    roofRailsTop: 1.930,
    wheelbase: 2.850,
    frontOverhang: 0.990,
    rearOverhang: 1.110,
    frontAxleZ: 1.425,
    rearAxleZ: -1.425,
    frontTrack: 1.650,
    rearTrack: 1.645,
    groundClearance: 0.226,
    approachAngleDeg: 32,
    departureAngleDeg: 24,
    breakoverAngleDeg: 21,
    sillHeight: 0.420,
    runningBoardY: 0.295,
    floorY: 0.470
  }),

  wheels: Object.freeze({
    tireSpec: '285/50R20 112V TUBELESS RADIAL M+S',
    sectionWidth: 0.285,
    rimDiameter: 0.508, // 20 inches
    rimRadius: 0.254,
    sidewallHeight: 0.1425,
    outerRadius: 0.3965,
    outerDiameter: 0.793,
    wheelMassKg: 34,
    brakeRotorRadiusFront: 0.177, // 354mm ventilated front discs
    brakeRotorRadiusRear: 0.172   // 345mm ventilated rear discs
  }),

  massAndInertia: Object.freeze({
    curbMassKg: 2640,
    driverMassKg: 75,
    centerOfMassLocal: [0, 0.74, 0.06], // Slightly forward bias ~52/48 F/R, realistic ladder-frame SUV CoM
    inertiaDiagonal: [1720, 5650, 5200], // [Ixx pitch, Iyy yaw, Izz roll] kg*m^2
    dragCoefficient: 0.38,
    frontalArea: 3.18
  }),

  engine: Object.freeze({
    code: '3UR-FE',
    displacementLiters: 5.7,
    cylinders: 8,
    configuration: 'V8 DOHC 32V Dual VVT-i',
    maxPowerHp: 381,
    maxPowerKw: 284.1,
    maxPowerRpm: 5600,
    maxTorqueLbFt: 401,
    maxTorqueNm: 543.7,
    maxTorqueRpm: 3600,
    idleRpm: 640,
    redlineRpm: 5900,
    cutoffRpm: 6050,
    flywheelInertia: 0.42
  }),

  transmission: Object.freeze({
    code: 'AE80F',
    type: '8-Speed ECT-i Automatic',
    gears: Object.freeze([4.795, 2.811, 1.844, 1.429, 1.213, 1.000, 0.817, 0.672]),
    reverseRatio: 3.785,
    finalDrive: 3.307,
    transferHigh: 1.000,
    transferLow: 2.618,
    torqueConverterStallRatio: 1.95,
    shiftDurationSec: 0.26
  }),

  drivetrain: Object.freeze({
    type: 'Full-Time 4WD',
    centerDiff: 'Torsen LSD (Lockable)',
    frontSplitNominal: 0.40,
    rearSplitNominal: 0.60,
    drivetrainEfficiency: 0.87
  }),

  suspension: Object.freeze({
    frontType: 'Independent Double-Wishbone Coil-Over',
    rearType: '4-Link Rigid Axle + Panhard Rod Coil Springs',
    restCompression: 0.095,
    maxTravel: 0.230,
    frontSpringK: 71000, // N/m per front corner (~52% weight share at 0.095m static sag)
    rearSpringK: 65500,  // N/m per rear corner (~48% weight share at 0.095m static sag)
    frontDamperBump: 4800,
    frontDamperRebound: 6400,
    rearDamperBump: 4400,
    rearDamperRebound: 5900,
    frontAntiRollK: 18500,
    rearAntiRollK: 13200
  }),

  steering: Object.freeze({
    maxInnerSteerRad: 0.61, // ~35 deg inner front wheel -> ~11.8 m turning circle
    lockToLockTurns: 3.2,
    maxSteeringWheelRad: (3.2 * Math.PI), // 1.6 turns each way (~576 deg)
    ackermannFactor: 0.85,
    speedSensitivityGain: 0.016
  }),

  brakes: Object.freeze({
    maxTotalBrakeForceN: 28500,
    frontBias: 0.64,
    rearBias: 0.36,
    parkingBrakeForceN: 12000,
    absSlipThreshold: 0.16
  }),

  interiorAndSeats: Object.freeze({
    driverSeatBase: [0.43, 0.72, 0.04],   // Driver H-point / cushion reference (LHD +X)
    passengerSeatBase: [-0.43, 0.72, 0.04],
    steeringWheelPos: [0.43, 1.12, 0.56],
    steeringColumnTiltRad: -0.38,
    entryStandOffsetLeft: [1.34, 0, 0.08], // Ground stand point beside driver door
    entryStandOffsetRight: [-1.34, 0, 0.08],
    driverEyeLocal: [0.43, 1.38, -0.02]
  }),

  performanceProfile: Object.freeze({
    mode: 'experimental_280',
    topSpeedTargetKmh: 280,
    topSpeedTargetMps: 280 / 3.6,
    powerMultiplier: 1.72,
    accelMultiplier: 1.38,
    aeroDragScale: 0.36
  }),

  cullRadius: 3.6
});
