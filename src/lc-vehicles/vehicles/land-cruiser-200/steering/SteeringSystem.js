/**
 * Ackermann Power-Assisted Steering System for LC200:
 * - Positive input = Left turn (+X), Negative input = Right turn (-X)
 * - Speed-sensitive steer angle limiting & progressive hydraulic return-to-center
 * - Differential inner/outer front wheel Ackermann angles
 */
export class SteeringSystem {
  constructor(spec) {
    this.spec = spec;
    this.maxInnerSteer = spec.steering.maxInnerSteerRad; // 0.61 rad (~35 deg)
    this.maxSteeringWheelRad = spec.steering.maxSteeringWheelRad; // ~10.05 rad (3.2 turns lock-to-lock)
    this.ackermannFactor = spec.steering.ackermannFactor; // 0.85
    this.speedSensitivity = spec.steering.speedSensitivityGain; // 0.016

    this.steerInput = 0; // -1..+1 normalized (+1 left, -1 right)
    this.currentSteerRad = 0;
    this.leftWheelAngle = 0;
    this.rightWheelAngle = 0;
    this.steeringWheelAngle = 0;
    this.modeSensitivityScale = 1.0;
  }

  setModeSensitivityScale(scale) {
    if (Number.isFinite(scale)) this.modeSensitivityScale = Math.max(0.6, Math.min(1.5, scale));
  }

  step(dt, targetSteerDir, vehicleSpeedMps) {
    // targetSteerDir: +1 left, -1 right, 0 center
    const clamped = Math.max(-1, Math.min(1, targetSteerDir));
    const speedAbs = Math.abs(vehicleSpeedMps);

    // Snappy, speed-aware steering rate + smooth return-to-center
    const activeTurn = Math.abs(clamped) > 0.04;
    const rate = (activeTurn ? 6.8 : (6.2 + Math.min(5.2, speedAbs * 0.18))) * this.modeSensitivityScale;
    const diff = clamped - this.steerInput;
    const step = Math.sign(diff) * Math.min(Math.abs(diff), rate * dt);
    this.steerInput += step;

    // Progressive speed-sensitive max lock angle (maintains confident cornering at 60 km/h and stability at >150 km/h)
    const speedReduction = 1 / (1 + speedAbs * 0.022 + speedAbs * speedAbs * 0.00055);
    const modeLimitScale = Math.max(0.85, Math.min(1.18, this.modeSensitivityScale));
    const effectiveMaxAngle = Math.max(0.16, this.maxInnerSteer * speedReduction * modeLimitScale);
    this.currentSteerRad = this.steerInput * effectiveMaxAngle;

    // Ackermann geometry (track = 1.650m, wheelbase = 2.850m)
    const wb = this.spec.dimensions.wheelbase;
    const halfTrack = this.spec.dimensions.frontTrack * 0.5;

    if (Math.abs(this.currentSteerRad) < 1e-4) {
      this.leftWheelAngle = 0;
      this.rightWheelAngle = 0;
    } else {
      const sign = Math.sign(this.currentSteerRad);
      const innerAbs = Math.abs(this.currentSteerRad);
      const R = wb / Math.tan(innerAbs) + halfTrack;
      const outerIdeal = Math.atan2(wb, Math.max(0.5, R + halfTrack));
      const outerAbs = innerAbs + (outerIdeal - innerAbs) * this.ackermannFactor;
      if (sign > 0) {
        // Left turn: Left wheel (+X) is INNER, Right wheel (-X) is OUTER
        this.leftWheelAngle = innerAbs;
        this.rightWheelAngle = outerAbs;
      } else {
        // Right turn: Right wheel (-X) is INNER, Left wheel (+X) is OUTER
        this.leftWheelAngle = -outerAbs;
        this.rightWheelAngle = -innerAbs;
      }
    }

    // Steering column rotation matches driver input ratio directly
    this.steeringWheelAngle = this.steerInput * (this.maxSteeringWheelRad * 0.5);

    return {
      leftWheelAngle: this.leftWheelAngle,
      rightWheelAngle: this.rightWheelAngle,
      steeringWheelAngle: this.steeringWheelAngle
    };
  }
}
