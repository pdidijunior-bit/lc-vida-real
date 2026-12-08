/**
 * Combined-Slip Brush / Pacejka-Inspired Tire Model for Heavy 4x4 SUV (285/50R20).
 * Computes longitudinal traction, lateral cornering grip, slip ratios, and tire mark triggers.
 */
export class TireModel {
  constructor(spec) {
    this.wheelRadius = spec.wheels.outerRadius; // 0.3965 m
    this.wheelInertia = spec.wheels.wheelMassKg * this.wheelRadius * this.wheelRadius * 0.55; // ~2.94 kg*m^2
    this.peakMuLong = 1.06;
    this.peakMuLat = 0.98;
    this.longStiffness = 14.5;
    this.latStiffness = 12.2;
  }

  /**
   * Solves single wheel longitudinal + lateral forces in wheel-local frame (+Z forward, +X left).
   * Writes result into `out` (zero allocation).
   */
  solveWheel(dt, {
    loadN,
    surfaceProfile,
    driveTorqueNm,
    brakeTorqueNm,
    vxWheel,   // lateral velocity of hub in wheel-local frame (+X left)
    vzWheel,   // forward velocity of hub in wheel-local frame (+Z forward)
    angularVel
  }, out) {
    if (loadN <= 5) {
      // Airborne wheel spins freely
      const totalT = driveTorqueNm - Math.sign(angularVel) * brakeTorqueNm;
      const wNew = angularVel + (totalT / this.wheelInertia) * dt;
      out.forceLong = 0;
      out.forceLat = 0;
      out.angularVel = Math.abs(brakeTorqueNm) > 50 && Math.abs(wNew) < 0.8 ? 0 : wNew;
      out.slipRatio = 0;
      out.slipAngle = 0;
      out.totalSlip = 0;
      return out;
    }

    const grip = surfaceProfile.grip;
    const r = this.wheelRadius;
    const maxLongF = loadN * this.peakMuLong * grip;
    const maxLatF = loadN * this.peakMuLat * grip;

    // 1. Apply drive & rolling resistance torque first to evaluate wheel hub velocity vs ground
    const rollResistTorque = loadN * surfaceProfile.rollingResistance * r * Math.sign(vzWheel || angularVel);
    const roadReactionTorque = 0; // Computed below via tire force

    // Semi-implicit step on wheel angular velocity against traction force
    const speedRef = Math.max(0.75, Math.abs(vzWheel));
    const vTire = angularVel * r;
    const slipRatio = Math.max(-1.0, Math.min(1.0, (vTire - vzWheel) / speedRef));
    const slipAngle = Math.atan2(vxWheel, Math.max(0.8, Math.abs(vzWheel)));

    // Normalized nonlinear saturation curves
    const rawLong = Math.tanh(slipRatio * this.longStiffness) * maxLongF;
    const rawLat = -Math.tanh(Math.tan(slipAngle) * this.latStiffness * 0.36) * maxLatF;

    // Friction circle (combined slip budget)
    const fxNorm = rawLong / (maxLongF || 1);
    const fyNorm = rawLat / (maxLatF || 1);
    const comb = Math.hypot(fxNorm, fyNorm);
    const circleScale = comb > 1 ? 1 / comb : 1;

    const forceLong = rawLong * circleScale;
    const forceLat = rawLat * circleScale;

    // Net torque acting on wheel rotational inertia
    const tireGroundTorque = forceLong * r;
    let netTorque = driveTorqueNm - tireGroundTorque - rollResistTorque;

    // Static/dynamic brake torque strictly opposes current wheel rotation without flipping sign
    let nextW = angularVel + (netTorque / this.wheelInertia) * dt;
    if (brakeTorqueNm > 0) {
      const maxBrakeDeltaW = (brakeTorqueNm / this.wheelInertia) * dt;
      if (Math.abs(nextW) <= maxBrakeDeltaW) {
        nextW = 0;
      } else {
        nextW -= Math.sign(nextW) * maxBrakeDeltaW;
      }
    }

    // Clamp excess wheelspin while permitting 500 km/h Sport+ target speed (~350 rad/s)
    nextW = Math.max(-110, Math.min(460, nextW));

    out.forceLong = forceLong;
    out.forceLat = forceLat + roadReactionTorque;
    out.angularVel = nextW;
    out.slipRatio = slipRatio;
    out.slipAngle = slipAngle;
    out.totalSlip = Math.hypot(slipRatio, Math.sin(slipAngle) * 1.4);
    return out;
  }
}
