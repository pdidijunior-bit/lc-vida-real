/**
 * Driving mode profiles for Toyota Land Cruiser 200 V8 — 70th Anniversary.
 * Note: 'Comfort' preserves the nominal 280 km/h baseline calibration.
 * 'Sport+' unlocks full experimental 500 km/h performance, stiff suspension & high-power brakes.
 * 'SUV' raises suspension +8.5 cm for curbs, sidewalks, ramps & off-road terrain.
 */
export const VEHICLE_DRIVE_MODES = Object.freeze({
  'Sport-': Object.freeze({
    id: 'Sport-',
    label: 'Sport-',
    shortLabel: 'SP-',
    topSpeedCapKmh: 240,
    powerMultiplier: 1.42,
    accelMultiplier: 1.15,
    aeroDragScale: 0.42,
    shiftBiasRpm: -250,
    rideHeightOffsetM: 0.0,
    suspensionStiffnessScale: 1.05,
    brakeForceScale: 1.02,
    steeringSensitivityScale: 0.94,
    fuelBurnScale: 0.85
  }),
  Comfort: Object.freeze({
    id: 'Comfort',
    label: 'Comfort',
    shortLabel: 'CMF',
    topSpeedCapKmh: 280,
    powerMultiplier: 1.72,
    accelMultiplier: 1.38,
    aeroDragScale: 0.36,
    shiftBiasRpm: 0,
    rideHeightOffsetM: 0.0,
    suspensionStiffnessScale: 1.0,
    brakeForceScale: 1.0,
    steeringSensitivityScale: 1.0,
    fuelBurnScale: 1.0
  }),
  'Sport+': Object.freeze({
    id: 'Sport+',
    label: 'Sport+',
    shortLabel: 'SP+',
    topSpeedCapKmh: 500,
    powerMultiplier: 3.65,
    accelMultiplier: 2.35,
    aeroDragScale: 0.20,
    shiftBiasRpm: 520,
    rideHeightOffsetM: -0.025,
    suspensionStiffnessScale: 1.32,
    brakeForceScale: 1.48,
    steeringSensitivityScale: 1.12,
    fuelBurnScale: 1.45
  }),
  SUV: Object.freeze({
    id: 'SUV',
    label: 'SUV',
    shortLabel: 'SUV',
    topSpeedCapKmh: 215,
    powerMultiplier: 1.92,
    accelMultiplier: 1.52,
    aeroDragScale: 0.44,
    shiftBiasRpm: -120,
    rideHeightOffsetM: 0.085,
    suspensionStiffnessScale: 0.90,
    brakeForceScale: 1.12,
    steeringSensitivityScale: 1.06,
    fuelBurnScale: 1.15
  })
});

export const VEHICLE_DRIVE_MODE_ORDER = Object.freeze(['Sport-', 'Comfort', 'Sport+', 'SUV']);

export function getVehicleDriveMode(modeId) {
  return VEHICLE_DRIVE_MODES[modeId] ?? VEHICLE_DRIVE_MODES.Comfort;
}
