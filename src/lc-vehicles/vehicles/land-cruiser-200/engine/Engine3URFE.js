/**
 * 3UR-FE 5.7L DOHC 32V Dual VVT-i V8 Engine Model (2021 US-Spec Reference):
 * - 381 hp (284.1 kW) @ 5600 RPM
 * - 401 lb-ft (543.7 N*m) @ 3600 RPM
 * - Idle 640 RPM, Redline 5900 RPM, Soft Cut 6050 RPM
 * - Supports ignition states: 'off' | 'cranking' | 'running'
 */
const TORQUE_CURVE_POINTS = [
  [0, 0],
  [500, 260],
  [640, 305],
  [1200, 405],
  [1800, 470],
  [2400, 512],
  [3000, 532],
  [3600, 543.7], // Peak 401 lb-ft
  [4400, 530],
  [5000, 512],
  [5600, 484.4], // Peak 381 hp (284.1 kW)
  [5900, 452],
  [6050, 120],
  [6200, 0]
];

export class Engine3URFE {
  constructor(spec) {
    this.spec = spec;
    this.idleRpm = spec.engine.idleRpm; // 640
    this.redlineRpm = spec.engine.redlineRpm; // 5900
    this.cutoffRpm = spec.engine.cutoffRpm; // 6050
    this.flywheelInertia = spec.engine.flywheelInertia; // 0.42

    this.state = 'off'; // 'off' | 'cranking' | 'running'
    this.rpm = 0;
    this.throttle = 0;
    this.currentTorqueNm = 0;
    this.currentPowerKw = 0;
    this.coolantTempC = 88;
    this._crankTimer = 0;
    this._starterDuration = 0.48;

    const perf = spec.performanceProfile ?? {};
    this.powerMultiplier = perf.powerMultiplier ?? 1.0;
    this.accelMultiplier = perf.accelMultiplier ?? 1.0;
    this.topSpeedTargetMps = perf.topSpeedTargetMps ?? (215 / 3.6);
  }

  setPerformanceProfile(profile = {}) {
    if (Number.isFinite(profile.powerMultiplier)) this.powerMultiplier = Math.max(0.4, profile.powerMultiplier);
    if (Number.isFinite(profile.accelMultiplier)) this.accelMultiplier = Math.max(0.4, profile.accelMultiplier);
    if (Number.isFinite(profile.topSpeedTargetKmh)) {
      this.topSpeedTargetMps = Math.max(20, profile.topSpeedTargetKmh / 3.6);
    } else if (Number.isFinite(profile.topSpeedTargetMps)) {
      this.topSpeedTargetMps = Math.max(20, profile.topSpeedTargetMps);
    }
  }

  startIgnition() {
    if (this.state === 'running' || this.state === 'cranking') return;
    this.state = 'cranking';
    this._crankTimer = 0;
  }

  stopIgnition() {
    this.state = 'off';
    this._crankTimer = 0;
    this.throttle = 0;
    this.currentTorqueNm = 0;
    this.currentPowerKw = 0;
  }

  toggleIgnition() {
    if (this.state === 'off') {
      this.startIgnition();
    } else {
      this.stopIgnition();
    }
    return this.state;
  }

  /**
   * Returns full-load wide-open-throttle (WOT) net torque in N*m at the given RPM.
   */
  sampleFullLoadTorqueNm(rpm) {
    if (rpm <= 0) return 0;
    const pts = TORQUE_CURVE_POINTS;
    if (rpm >= pts[pts.length - 1][0]) return 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [r0, t0] = pts[i];
      const [r1, t1] = pts[i + 1];
      if (rpm >= r0 && rpm <= r1) {
        const u = (rpm - r0) / (r1 - r0 || 1);
        const s = u * u * (3 - 2 * u);
        return t0 + (t1 - t0) * s;
      }
    }
    return 0;
  }

  samplePowerKw(rpm, torqueNm) {
    return (torqueNm * rpm * Math.PI) / 30000;
  }

  /**
   * Step engine dynamics against drivetrain reaction speed & return output shaft torque (N*m).
   */
  step(dt, throttleInput, drivetrainRpm, lockupRatio = 0, vehicleSpeedMps = 0) {
    this.throttle = Math.max(0, Math.min(1, throttleInput));

    if (this.state === 'off') {
      this.rpm = Math.max(0, this.rpm - 1400 * dt);
      this.currentTorqueNm = 0;
      this.currentPowerKw = 0;
      return 0;
    }

    if (this.state === 'cranking') {
      this._crankTimer += dt;
      this.rpm = 240 + Math.sin(this._crankTimer * 36) * 35;
      this.currentTorqueNm = 0;
      this.currentPowerKw = 0;
      if (this._crankTimer >= this._starterDuration) {
        this.state = 'running';
        this.rpm = this.idleRpm + 420;
      }
      return 0;
    }

    const effThrottle = this.rpm > this.cutoffRpm ? 0 : this.throttle;
    // Soft electronic speed limiter approaching topSpeedTargetMps (280 km/h)
    const speedAbs = Math.abs(vehicleSpeedMps);
    const limiterMargin = this.topSpeedTargetMps - speedAbs;
    const speedGovernorScale = limiterMargin >= 1.1 ? 1.0 : Math.max(0, Math.min(1, limiterMargin / 1.1));

    const wotBase = this.sampleFullLoadTorqueNm(this.rpm);
    const wotTorque = wotBase * this.powerMultiplier * (1 + (this.accelMultiplier - 1) * Math.max(0.15, 1 - speedAbs / 85)) * speedGovernorScale;

    const engineBrakeNm = -(14 + 0.011 * this.rpm);
    const idleAssist = this.rpm < this.idleRpm + 90
      ? Math.max(0, (this.idleRpm + 30 - this.rpm) * 0.45)
      : 0;

    let netTorque = 0;
    if (effThrottle > 0.015) {
      const pedalMap = Math.pow(effThrottle, 1.10);
      netTorque = engineBrakeNm * (1 - pedalMap) + wotTorque * pedalMap;
    } else {
      netTorque = engineBrakeNm + idleAssist;
    }

    const targetFreeRpm = this.idleRpm + effThrottle * (this.redlineRpm - this.idleRpm);
    const stallSlip = (1 - lockupRatio) * (420 + effThrottle * 1450);
    const coupledRpm = Math.max(this.idleRpm, drivetrainRpm + stallSlip * effThrottle);
    const desiredRpm = drivetrainRpm > this.idleRpm * 0.8
      ? coupledRpm + (targetFreeRpm - coupledRpm) * (1 - lockupRatio) * 0.35
      : targetFreeRpm;

    const rpmRate = desiredRpm > this.rpm ? (1950 + effThrottle * 2600) : 1350;
    const diff = desiredRpm - this.rpm;
    const stepRpm = Math.sign(diff) * Math.min(Math.abs(diff), rpmRate * dt);
    this.rpm = Math.max(this.idleRpm * 0.85, Math.min(this.cutoffRpm + 100, this.rpm + stepRpm));

    this.currentTorqueNm = netTorque;
    this.currentPowerKw = this.samplePowerKw(this.rpm, Math.max(0, netTorque));
    return netTorque;
  }
}
