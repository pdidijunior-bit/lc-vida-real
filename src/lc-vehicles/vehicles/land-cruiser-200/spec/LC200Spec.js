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
    tireSpec: '285/55R22 114V TUBELESS RADIAL M+S',
    sectionWidth: 0.285,
    rimDiameter: 0.508, // Nominal 20 inches
    rimRadius: 0.254,
    sidewallHeight: 0.1425,
    outerRadius: 0.3965,
    outerDiameter: 0.793,
    // Upgraded full-size rugged SUV wheel & tire stance
    visualSectionWidth: 0.308,
    visualRimRadius: 0.280,     // 22-inch luxury SUV alloy rim
    visualOuterRadius: 0.448,   // 89.6 cm tall chunky all-terrain SUV tire
    wheelMassKg: 34,
    brakeRotorRadiusFront: 0.195,
    brakeRotorRadiusRear: 0.186
  }),

  visualDimensions: Object.freeze({
    length: 5.10,
    width: 2.08,
    height: 2.04,
    roofRailsTop: 2.09,
    sillHeight: 0.44,
    runningBoardY: 0.365,
    floorY: 0.56,
    archRadius: 0.545,
    yAxle: 0.448
  }),

  massAndInertia: Object.freeze({
    curbMassKg: 2640,
    driverMassKg: 75,
    centerOfMassLocal: [0, 0.78, 0.06],
    inertiaDiagonal: [1720, 5650, 5200],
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
    code: 'H6-V8-M',
    type: '6-Speed Manual (H-Pattern) + Reverse',
    gears: Object.freeze([4.15, 2.48, 1.68, 1.24, 0.96, 0.68]),
    reverseRatio: 3.785,
    finalDrive: 2.85,
    transferHigh: 1.000,
    transferLow: 2.618,
    torqueConverterStallRatio: 1.0,
    shiftDurationSec: 0.16,
    clutchRequiredRatio: 0.65
  }),

  drivetrain: Object.freeze({
    type: 'Rear-Wheel Drive (RWD)',
    centerDiff: 'Rear Mechanical LSD (Lockable)',
    frontSplitNominal: 0.0,
    rearSplitNominal: 1.0,
    drivetrainEfficiency: 0.89
  }),

  suspension: Object.freeze({
    frontType: 'Independent Double-Wishbone Coil-Over',
    rearType: '4-Link Rigid Axle + Panhard Rod Coil Springs',
    restCompression: 0.095,
    maxTravel: 0.240,
    frontSpringK: 72000,
    rearSpringK: 66500,
    frontDamperBump: 4900,
    frontDamperRebound: 6500,
    rearDamperBump: 4500,
    rearDamperRebound: 6000,
    frontAntiRollK: 20500,
    rearAntiRollK: 15000
  }),

  steering: Object.freeze({
    maxInnerSteerRad: 0.68, // ~39 deg inner front wheel for crisp urban turning
    lockToLockTurns: 3.0,
    maxSteeringWheelRad: (3.0 * Math.PI),
    ackermannFactor: 0.88,
    speedSensitivityGain: 0.012
  }),

  brakes: Object.freeze({
    maxTotalBrakeForceN: 46500, // High-performance 6-piston ventilated SUV discs
    frontBias: 0.65,
    rearBias: 0.35,
    parkingBrakeForceN: 16500,
    absSlipThreshold: 0.19
  }),

  interiorAndSeats: Object.freeze({
    driverSeatBase: [0.46, 0.88, 0.04],   // Tall commanding SUV H-point (LHD +X)
    passengerSeatBase: [-0.46, 0.88, 0.04],
    steeringWheelPos: [0.46, 1.24, 0.56],
    steeringColumnTiltRad: -0.36,
    entryStandOffsetLeft: [1.44, 0, 0.08], // Ground stand point beside raised SUV running board
    entryStandOffsetRight: [-1.44, 0, 0.08],
    driverEyeLocal: [0.46, 1.54, -0.02]
  }),

  performanceProfile: Object.freeze({
    mode: 'experimental_280',
    topSpeedTargetKmh: 280,
    topSpeedTargetMps: 280 / 3.6,
    powerMultiplier: 1.72,
    accelMultiplier: 1.38,
    aeroDragScale: 0.36
  }),

  cullRadius: 3.9
});
