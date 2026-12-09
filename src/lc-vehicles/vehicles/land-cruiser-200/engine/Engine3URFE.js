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

    this.state = 'off'; // 'off' | 'accessory' | 'cranking' | 'running' | 'fault'
    this.rpm = 0;
    this.throttle = 0;
    this.currentTorqueNm = 0;
    this.currentPowerKw = 0;
    this.coolantTempC = 88;
    this.fuelPct = 92;
    this.mechanicalHealthPct = 100;
    this.faultReason = null;
    this._crankTimer = 0;
    this._starterDuration = 0.56;
    this._startupFlareTimer = 0;

    const perf = spec.performanceProfile ?? {};
    this.powerMultiplier = perf.powerMultiplier ?? 1.0;
    this.accelMultiplier = perf.accelMultiplier ?? 1.0;
    this.topSpeedTargetMps = perf.topSpeedTargetMps ?? (280 / 3.6);
    this.fuelBurnScale = 1.0;
  }

  setPerformanceProfile(profile = {}) {
    if (Number.isFinite(profile.powerMultiplier)) this.powerMultiplier = Math.max(0.4, profile.powerMultiplier);
    if (Number.isFinite(profile.accelMultiplier)) this.accelMultiplier = Math.max(0.4, profile.accelMultiplier);
    if (Number.isFinite(profile.fuelBurnScale)) this.fuelBurnScale = Math.max(0.2, profile.fuelBurnScale);
    if (Number.isFinite(profile.topSpeedTargetKmh)) {
      this.topSpeedTargetMps = Math.max(20, Math.min(520 / 3.6, profile.topSpeedTargetKmh / 3.6));
    } else if (Number.isFinite(profile.topSpeedTargetMps)) {
      this.topSpeedTargetMps = Math.max(20, Math.min(520 / 3.6, profile.topSpeedTargetMps));
    }
  }

  setAccessory() {
    if (this.state === 'off' || this.state === 'fault') {
      this.state = 'accessory';
      this.rpm = 0;
      this.currentTorqueNm = 0;
      this.currentPowerKw = 0;
    }
  }

  refuel(amountPct = 100) {
    this.fuelPct = Math.max(0, Math.min(100, this.fuelPct + amountPct));
    if (this.state === 'fault' && this.fuelPct > 0.5 && this.mechanicalHealthPct > 5) {
      this.state = 'off';
      this.faultReason = null;
    }
    return this.fuelPct;
  }

  repair(amountPct = 45) {
    this.mechanicalHealthPct = Math.max(0, Math.min(100, this.mechanicalHealthPct + amountPct));
    if (this.state === 'fault' && this.fuelPct > 0.5 && this.mechanicalHealthPct > 5) {
      this.state = 'off';
      this.faultReason = null;
    }
    return this.mechanicalHealthPct;
  }

  applyDamage(amountPct = 0) {
    if (!(amountPct > 0)) return this.mechanicalHealthPct;
    this.mechanicalHealthPct = Math.max(0, this.mechanicalHealthPct - amountPct);
    if (this.mechanicalHealthPct <= 5 && this.state === 'running') {
      this.state = 'fault';
      this.faultReason = 'mechanical_failure';
      this.currentTorqueNm = 0;
      this.currentPowerKw = 0;
    }
    return this.mechanicalHealthPct;
  }

  startIgnition() {
    if (this.state === 'running' || this.state === 'cranking') return this.state;
    if (this.fuelPct <= 0.25) {
      this.state = 'fault';
      this.faultReason = 'no_fuel';
      return this.state;
    }
    if (this.mechanicalHealthPct <= 5) {
      this.state = 'fault';
      this.faultReason = 'mechanical_failure';
      return this.state;
    }
    this.faultReason = null;
    this.state = 'cranking';
    this._crankTimer = 0;
    this._startupFlareTimer = 0;
    return this.state;
  }

  stopIgnition() {
    this.state = 'off';
    this._crankTimer = 0;
    this._startupFlareTimer = 0;
    this.throttle = 0;
    this.currentTorqueNm = 0;
    this.currentPowerKw = 0;
  }

  toggleIgnition() {
    if (this.state === 'off' || this.state === 'accessory' || this.state === 'fault') {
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
  step(dt, throttleInput, drivetrainRpm, lockupRatio = 0, vehicleSpeedMps = 0, options = {}) {
    this.throttle = Math.max(0, Math.min(1, throttleInput));
    const clutchFreeRev = Boolean(options?.freeRev || (options?.clutchInput ?? 0) > 0.55);

    if (this.state === 'off' || this.state === 'accessory' || this.state === 'fault') {
      this.rpm = Math.max(0, this.rpm - 1400 * dt);
      this.currentTorqueNm = 0;
      this.currentPowerKw = 0;
      this.coolantTempC += (72 - this.coolantTempC) * Math.min(1, dt * 0.08);
      return 0;
    }

    if (this.state === 'cranking') {
      this._crankTimer += dt;
      this.rpm = 215 + Math.sin(this._crankTimer * 42) * 46;
      this.currentTorqueNm = 0;
      this.currentPowerKw = 0;
      if (this._crankTimer >= this._starterDuration) {
        if (this.fuelPct <= 0.25 || this.mechanicalHealthPct <= 5) {
          this.state = 'fault';
          this.faultReason = this.fuelPct <= 0.25 ? 'no_fuel' : 'mechanical_failure';
        } else {
          this.state = 'running';
          this._startupFlareTimer = 1.10;
          this.rpm = this.idleRpm + 580;
        }
      }
      return 0;
    }

    if (this._startupFlareTimer > 0) {
      this._startupFlareTimer = Math.max(0, this._startupFlareTimer - dt);
    }

    // Realistic fuel consumption (still generous so normal play isn't punishing)
    const loadFactor = 0.0012 + (this.rpm / this.redlineRpm) * 0.0065 + this.throttle * 0.011;
    this.fuelPct = Math.max(0, this.fuelPct - loadFactor * this.fuelBurnScale * dt);
    if (this.fuelPct <= 0.01) {
      this.fuelPct = 0;
      this.state = 'fault';
      this.faultReason = 'no_fuel';
      this.currentTorqueNm = 0;
      this.currentPowerKw = 0;
      return 0;
    }

    // Coolant temperature rises lightly under sustained heavy load, stabilizes around 88-96 C
    const targetTemp = 88 + this.throttle * 9 + Math.max(0, (100 - this.mechanicalHealthPct) * 0.22);
    this.coolantTempC += (targetTemp - this.coolantTempC) * Math.min(1, dt * 0.22);

    // Subtle mechanical wear if holding near redline continuously
    if (this.rpm > this.redlineRpm * 0.99 && this.throttle > 0.85) {
      this.mechanicalHealthPct = Math.max(0, this.mechanicalHealthPct - dt * 0.08);
    }

    const healthScale = this.mechanicalHealthPct >= 45
      ? 1.0
      : Math.max(0.35, 0.35 + 0.65 * (this.mechanicalHealthPct / 45));

    const effThrottle = this.rpm > this.cutoffRpm ? 0 : this.throttle;
    // Soft electronic speed limiter approaching topSpeedTargetMps (default 280 km/h, up to 500 km/h in Sport+)
    const speedAbs = Math.abs(vehicleSpeedMps);
    const limiterMargin = this.topSpeedTargetMps - speedAbs;
    const speedGovernorScale = limiterMargin >= 1.1 ? 1.0 : Math.max(0, Math.min(1, limiterMargin / 1.1));

    const wotBase = this.sampleFullLoadTorqueNm(this.rpm);
    const wotTorque =
      wotBase *
      this.powerMultiplier *
      healthScale *
      (1 + (this.accelMultiplier - 1) * Math.max(0.18, 1 - speedAbs / 120)) *
      speedGovernorScale;

    const engineBrakeNm = -(14 + 0.011 * this.rpm);
    const idleAssist = this.rpm < this.idleRpm + 90
      ? Math.max(0, (this.idleRpm + 30 - this.rpm) * 0.45)
      : 0;

    let netTorque = 0;
    if (effThrottle > 0.015) {
      const pedalMap = Math.pow(effThrottle, 1.08);
      netTorque = engineBrakeNm * (1 - pedalMap) + wotTorque * pedalMap;
    } else {
      netTorque = engineBrakeNm + idleAssist;
    }

    const flareBoost = (this._startupFlareTimer / 1.10) * 520;
    const targetFreeRpm = this.idleRpm + flareBoost + effThrottle * (this.redlineRpm - this.idleRpm);
    const clutchSlip = Math.max(0, 1 - lockupRatio);
    const effDrivetrainRpm = clutchFreeRev ? 0 : drivetrainRpm;
    const launchSlipOffset = clutchSlip * (280 + effThrottle * 1150) + lockupRatio * effThrottle * 320;
    const coupledRpm = Math.max(this.idleRpm + flareBoost, effDrivetrainRpm + launchSlipOffset);
    const desiredRpm = !clutchFreeRev && effDrivetrainRpm > this.idleRpm * 0.65
      ? coupledRpm + (targetFreeRpm - coupledRpm) * clutchSlip * 0.45
      : !clutchFreeRev && lockupRatio > 0.5 && effThrottle > 0.02
        ? Math.max(this.idleRpm + effThrottle * 1450, effDrivetrainRpm + effThrottle * 480)
        : targetFreeRpm;

    const rpmRate = desiredRpm > this.rpm ? (2200 + effThrottle * 2900) : (1250 + lockupRatio * 900);
    const diff = desiredRpm - this.rpm;
    const stepRpm = Math.sign(diff) * Math.min(Math.abs(diff), rpmRate * dt);
    this.rpm = Math.max(this.idleRpm * 0.85, Math.min(this.cutoffRpm + 100, this.rpm + stepRpm));

    this.currentTorqueNm = clutchFreeRev ? 0 : netTorque;
    this.currentPowerKw = this.samplePowerKw(this.rpm, Math.max(0, netTorque));
    return clutchFreeRev ? 0 : netTorque;
  }
}
