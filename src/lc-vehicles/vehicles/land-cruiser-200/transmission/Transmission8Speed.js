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

    this.mode = 'P'; // 'P' | 'R' | 'N' | 'D' | 'S'
    this.lowRange = false;
    this.gear = 1; // 1..8
    this.isShifting = false;
    this.shiftTimer = 0;
    this.lockupRatio = 0;
    this._shiftCooldown = 0;
  }

  setMode(mode) {
    if (!['P', 'R', 'N', 'D', 'S'].includes(mode)) return;
    if (this.mode !== mode) {
      this.mode = mode;
      if (mode === 'D' || mode === 'S') {
        this.gear = Math.max(1, Math.min(8, this.gear));
      }
    }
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
  step(dt, { engineRpm, engineTorqueNm, throttle, wheelAvgAngularVel, vehicleSpeedMps }) {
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

    // Automatic shift logic in Drive / Sport
    if ((this.mode === 'D' || this.mode === 'S') && !this.isShifting && this._shiftCooldown <= 0) {
      const sportBias = this.mode === 'S' ? 450 : 0;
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

    // Torque converter fluid multiplication
    const speedRatio = engineRpm > 50 ? Math.min(1.0, coupledEngineRpm / engineRpm) : 0;
    const converterMult = 1 + (this.stallRatio - 1) * Math.max(0, 1 - speedRatio * 1.12);

    // Lockup clutch smoothly engages in gears 2-8 above ~18 km/h
    const targetLockup = (this.mode === 'D' || this.mode === 'S') && this.gear >= 2 && Math.abs(vehicleSpeedMps) > 5.0 && !this.isShifting
      ? Math.min(1, (Math.abs(vehicleSpeedMps) - 5.0) * 0.25)
      : 0;
    this.lockupRatio += (targetLockup - this.lockupRatio) * Math.min(1, dt * 6);

    // Slight torque dip during planetary gear swap for crisp shift feel
    const shiftTorqueScale = this.isShifting ? 0.35 : 1.0;
    const outputTorqueNm = engineTorqueNm * converterMult * this.getTotalRatio() * shiftTorqueScale;

    return {
      outputTorqueNm,
      coupledEngineRpm,
      lockupRatio: this.lockupRatio
    };
  }
}
