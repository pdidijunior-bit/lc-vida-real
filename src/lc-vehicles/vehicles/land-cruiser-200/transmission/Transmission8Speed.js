/**
 * AE80F 8-Speed ECT-i Automatic Transmission Model (2021 US-Spec LC200):
 * - Ratios: [4.795, 2.811, 1.844, 1.429, 1.213, 1.000, 0.817, 0.672]
 * - Reverse: 3.785 | Final Drive: 3.307 | Low Range: 2.618
 * - Modes: 'P' | 'R' | 'N' | 'D' | 'S'
 * - Includes fluid torque converter multiplication & lockup clutch above 2nd gear
 */
export class Transmission8Speed {
  constructor(spec) {
    this.spec = spec;
    this.gears = spec.transmission.gears;
    this.reverseRatio = spec.transmission.reverseRatio;
    this.finalDrive = spec.transmission.finalDrive;
    this.transferHigh = spec.transmission.transferHigh;
    this.transferLow = spec.transmission.transferLow;
    this.stallRatio = spec.transmission.torqueConverterStallRatio;
    this.shiftDuration = spec.transmission.shiftDurationSec;

    this.mode = 'P'; // 'P' | 'R' | 'N' | 'D' | 'S' | 'M'
    this.lowRange = false;
    this.gear = 1; // 1..8
    this.isShifting = false;
    this.shiftTimer = 0;
    this.lockupRatio = 0;
    this._shiftCooldown = 0;
    this.shiftBiasRpm = 0;
    this.lastShiftBlockedReason = null;
  }

  setMode(mode, forwardSpeedMps = null) {
    if (!['P', 'R', 'N', 'D', 'S', 'M'].includes(mode)) return false;
    if (Number.isFinite(forwardSpeedMps)) {
      if (mode === 'R' && forwardSpeedMps > 2.5) {
        this.lastShiftBlockedReason = 'shift_blocked_speed_reverse';
        return false;
      }
      if ((mode === 'D' || mode === 'S' || mode === 'M') && forwardSpeedMps < -2.5) {
        this.lastShiftBlockedReason = 'shift_blocked_speed_forward';
        return false;
      }
      if (mode === 'P' && Math.abs(forwardSpeedMps) > 2.0) {
        this.lastShiftBlockedReason = 'shift_blocked_speed_park';
        return false;
      }
    }
    this.lastShiftBlockedReason = null;
    if (this.mode !== mode) {
      this.mode = mode;
      if (mode === 'D' || mode === 'S' || mode === 'M') {
        this.gear = Math.max(1, Math.min(8, this.gear));
      }
    }
    return true;
  }

  shiftUp() {
    if (this.mode !== 'M') return false;
    if (this.gear >= 8) return false;
    this.gear++;
    this.isShifting = true;
    this.shiftTimer = 0;
    this._shiftCooldown = 0.22;
    return true;
  }

  shiftDown(engineRpm = 2000) {
    if (this.mode !== 'M') return false;
    if (this.gear <= 1) return false;
    const ratioRatio = this.gears[this.gear - 2] / this.gears[this.gear - 1];
    if (engineRpm * ratioRatio > 6050) {
      this.lastShiftBlockedReason = 'downshift_overrev';
      return false;
    }
    this.gear--;
    this.isShifting = true;
    this.shiftTimer = 0;
    this._shiftCooldown = 0.22;
    return true;
  }

  setShiftBiasRpm(bias) {
    if (Number.isFinite(bias)) this.shiftBiasRpm = bias;
  }

  toggleLowRange() {
    this.lowRange = !this.lowRange;
    return this.lowRange;
  }

  getTransferRatio() {
    return this.lowRange ? this.transferLow : this.transferHigh;
  }

  getActiveGearRatio() {
    if (this.mode === 'P' || this.mode === 'N') return 0;
    if (this.mode === 'R') return -this.reverseRatio;
    return this.gears[this.gear - 1] ?? 1.0;
  }

  getTotalRatio() {
    return this.getActiveGearRatio() * this.getTransferRatio() * this.finalDrive;
  }

  getGearLabel() {
    if (this.mode === 'P' || this.mode === 'R' || this.mode === 'N') return this.mode;
    return `${this.mode}${this.gear}`;
  }

  /**
   * Computes automatic upshift/downshift schedule, lockup clutch & multiplied output torque.
   */
  step(dt, { engineRpm, engineTorqueNm, throttle, wheelAvgAngularVel, vehicleSpeedMps, clutchInput = 0 }) {
    if (this._shiftCooldown > 0) this._shiftCooldown = Math.max(0, this._shiftCooldown - dt);

    if (this.isShifting) {
      this.shiftTimer += dt;
      if (this.shiftTimer >= this.shiftDuration) {
        this.isShifting = false;
        this.shiftTimer = 0;
      }
    }

    const totalRatio = this.getTotalRatio();
    // Estimate theoretical engine RPM if directly coupled to wheel rotation speed
    const wheelRpm = (wheelAvgAngularVel * 60) / (Math.PI * 2);
    const coupledEngineRpm = Math.abs(wheelRpm * totalRatio);

    // Automatic shift logic in Drive / Sport (Manual 'M' holds gear unless driver shifts)
    if ((this.mode === 'D' || this.mode === 'S') && !this.isShifting && this._shiftCooldown <= 0 && clutchInput < 0.35) {
      const sportBias = (this.mode === 'S' ? 450 : 0) + this.shiftBiasRpm;
      const upshiftRpm = 2100 + throttle * 3450 + sportBias;
      const downshiftRpm = 1150 + throttle * 1450 + sportBias * 0.7;

      if (this.gear < 8 && engineRpm >= upshiftRpm && vehicleSpeedMps > 2.0) {
        const ratioRatio = this.gears[this.gear] / this.gears[this.gear - 1];
        if (engineRpm * ratioRatio > 1100) {
          this.gear++;
          this.isShifting = true;
          this.shiftTimer = 0;
          this._shiftCooldown = 0.34;
        }
      } else if (this.gear > 1 && (coupledEngineRpm < downshiftRpm || (throttle > 0.85 && engineRpm < 3700 && vehicleSpeedMps < 55))) {
        const prevGear = this.gear - 1;
        const ratioRatio = this.gears[prevGear - 1] / this.gears[this.gear - 1];
        if (engineRpm * ratioRatio < 5450) {
          this.gear--;
          this.isShifting = true;
          this.shiftTimer = 0;
          this._shiftCooldown = 0.32;
        }
      }
    }

    if (this.mode === 'P' || this.mode === 'N') {
      this.lockupRatio = 0;
      return { outputTorqueNm: 0, coupledEngineRpm: 0, lockupRatio: 0 };
    }

    const clutchEngagement = Math.max(0, 1 - Math.max(0, Math.min(1, clutchInput)) * 1.15);

    // Torque converter fluid multiplication
    const speedRatio = engineRpm > 50 ? Math.min(1.0, coupledEngineRpm / engineRpm) : 0;
    const converterMult = 1 + (this.stallRatio - 1) * Math.max(0, 1 - speedRatio * 1.12);

    // Lockup clutch smoothly engages in gears 2-8 above ~18 km/h
    const targetLockup = (this.mode === 'D' || this.mode === 'S' || this.mode === 'M') &&
      this.gear >= 2 &&
      Math.abs(vehicleSpeedMps) > 5.0 &&
      !this.isShifting &&
      clutchEngagement > 0.7
      ? Math.min(1, (Math.abs(vehicleSpeedMps) - 5.0) * 0.25) * clutchEngagement
      : 0;
    this.lockupRatio += (targetLockup - this.lockupRatio) * Math.min(1, dt * 6);

    // Slight torque dip during planetary gear swap for crisp shift feel
    const shiftTorqueScale = this.isShifting ? 0.35 : 1.0;
    const outputTorqueNm = engineTorqueNm * converterMult * this.getTotalRatio() * shiftTorqueScale * clutchEngagement;

    return {
      outputTorqueNm,
      coupledEngineRpm: coupledEngineRpm * clutchEngagement,
      lockupRatio: this.lockupRatio
    };
  }
}
