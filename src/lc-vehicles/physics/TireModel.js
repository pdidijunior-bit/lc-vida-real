/**
 * Combined-Slip Brush / Pacejka-Inspired Tire Model for Heavy 4x4 SUV (285/50R20).
 * Computes longitudinal traction, lateral cornering grip, slip ratios, and tire mark triggers.
 */
export class TireModel {
  constructor(spec) {
    this.wheelRadius = spec.wheels.visualOuterRadius ?? spec.wheels.outerRadius; // 0.448 m
    this.wheelInertia = Math.max(5.8, spec.wheels.wheelMassKg * this.wheelRadius * this.wheelRadius * 0.85);
    this.peakMuLong = 1.34;
    this.peakMuLat = 1.32;
    this.longStiffness = 14.5;
    this.latStiffness = 24.0;
  }

  /**
   * Solves single wheel longitudinal + lateral forces in wheel-local frame (+Z forward, +X left).
   * Writes result into `out` (zero allocation). Uses 4 rotational sub-steps to prevent Euler spin chatter.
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
    out.lockedSlide = false;
    if (loadN <= 5) {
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

    const staticRollThresholdTorque = loadN * Math.max(0.014, surfaceProfile.rollingResistance) * r * 1.85;
    // Strict static rest equilibrium: wheels remain completely still (angularVel = 0) when stopped
    if (
      Math.abs(vzWheel) < 0.14 &&
      Math.abs(vxWheel) < 0.14 &&
      Math.abs(angularVel) < 0.45 &&
      Math.abs(driveTorqueNm) <= (brakeTorqueNm + staticRollThresholdTorque)
    ) {
      out.forceLong = -vzWheel * loadN * 0.18;
      out.forceLat = -vxWheel * loadN * 0.18;
      out.angularVel = 0;
      out.slipRatio = 0;
      out.slipAngle = 0;
      out.totalSlip = 0;
      return out;
    }

    const rollDir = Math.abs(vzWheel) > 0.04 ? Math.sign(vzWheel) : Math.sign(angularVel);
    const rollResistTorque = loadN * surfaceProfile.rollingResistance * r * rollDir;
    const speedRef = Math.max(0.85, Math.abs(vzWheel));

    // Coherent low-speed & high-speed lateral slip angle (never artificially suppressed at < 15 km/h)
    const vxActive = Math.abs(vxWheel) < 0.008 && Math.abs(vzWheel) < 0.08 ? 0 : vxWheel;
    const slipAngle = Math.abs(vzWheel) < 0.12 && Math.abs(vxActive) < 0.12
      ? 0
      : Math.atan2(vxActive, Math.max(0.45, Math.abs(vzWheel)));
    const rawLat = -Math.tanh(Math.tan(slipAngle) * this.latStiffness * 0.48) * maxLatF;
    const fyNorm = rawLat / (maxLatF || 1);

    const subSteps = 4;
    const subDt = dt / subSteps;
    let w = angularVel;
    let avgForceLong = 0;
    let avgForceLat = 0;
    let lastSlipRatio = 0;

    for (let s = 0; s < subSteps; s++) {
      const vTire = w * r;
      const slipRatio = Math.max(-1.0, Math.min(1.0, (vTire - vzWheel) / speedRef));
      lastSlipRatio = slipRatio;

      const rawLong = Math.tanh(slipRatio * this.longStiffness) * maxLongF;
      const fxNorm = rawLong / (maxLongF || 1);
      const comb = Math.hypot(fxNorm, fyNorm);
      const circleScale = comb > 1 ? 1 / comb : 1;

      const forceLong = rawLong * circleScale;
      const forceLat = rawLat * Math.max(0.72, circleScale);
      avgForceLong += forceLong;
      avgForceLat += forceLat;

      const netTorque = driveTorqueNm - forceLong * r - rollResistTorque;
      w += (netTorque / this.wheelInertia) * subDt;
      if (brakeTorqueNm > 0) {
        const maxBrakeDeltaW = (brakeTorqueNm / this.wheelInertia) * subDt;
        if (Math.abs(w) <= maxBrakeDeltaW) {
          w = 0;
        } else {
          w -= Math.sign(w) * maxBrakeDeltaW;
        }
      }
    }

    const forceLong = avgForceLong / subSteps;
    let forceLat = avgForceLat / subSteps;
    w = Math.max(-110, Math.min(460, w));

    // Locked-wheel sliding behavior: wheel angular velocity is 0 while hub is still moving > 0.45 m/s
    const lockedSliding = Math.abs(w) < 0.05 && brakeTorqueNm > 120 && Math.abs(vzWheel) > 0.45;
    if (lockedSliding) {
      w = 0;
      lastSlipRatio = -Math.sign(vzWheel);
      // Kinetic sliding friction reduces lateral steering bite when front wheel locks
      forceLat *= 0.62;
      out.lockedSlide = true;
    }

    out.forceLong = forceLong;
    out.forceLat = forceLat;
    out.angularVel = w;
    out.slipRatio = lastSlipRatio;
    out.slipAngle = slipAngle;
    out.totalSlip = Math.hypot(lastSlipRatio, Math.sin(slipAngle) * 1.35);
    return out;
  }
}
