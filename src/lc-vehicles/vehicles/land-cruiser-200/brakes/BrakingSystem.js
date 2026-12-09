/**
 * Hydraulic Ventilated Disc Braking System with 64/36 F/R Bias, ABS & Parking Brake.
 */
export class BrakingSystem {
  constructor(spec) {
    this.spec = spec;
    this.maxTotalForceN = spec.brakes.maxTotalBrakeForceN; // 28500 N
    this.frontBias = spec.brakes.frontBias; // 0.64
    this.rearBias = spec.brakes.rearBias; // 0.36
    this.parkingForceN = spec.brakes.parkingBrakeForceN; // 12000 N
    this.absSlipThreshold = spec.brakes.absSlipThreshold; // 0.16

    this.serviceBrake = 0;
    this.parkingBrake = true; // Starts engaged while parked
    this.absActive = false;
    this.brakeForceScale = 1.0;
    this._absPhase = 0;
  }

  setBrakeForceScale(scale) {
    if (Number.isFinite(scale)) this.brakeForceScale = Math.max(0.5, Math.min(2.0, scale));
  }

  setParkingBrake(engaged) {
    this.parkingBrake = Boolean(engaged);
  }

  toggleParkingBrake() {
    this.parkingBrake = !this.parkingBrake;
    return this.parkingBrake;
  }

  /**
   * Computes per-wheel braking torque (Nm opposing wheel spin).
   */
  computeBrakeTorques(dt, brakeInput, wheelSlips, wheelRadius) {
    this.serviceBrake = Math.max(0, Math.min(1, brakeInput));
    this._absPhase = (this._absPhase + dt * 55) % (Math.PI * 2);

    const assist = this.serviceBrake > 0.72 ? 1.24 : 1.0;
    const totalServiceTorque = this.serviceBrake * assist * this.maxTotalForceN * this.brakeForceScale * wheelRadius;
    const frontPerWheel = (totalServiceTorque * this.frontBias) * 0.5;
    const rearServicePerWheel = (totalServiceTorque * this.rearBias) * 0.5;
    // Handbrake applies strong rear-only clamping torque capable of locking rear wheels while sliding
    const rearParkPerWheel = this.parkingBrake ? (this.parkingForceN * 1.45 * wheelRadius) * 0.5 : 0;

    let absTriggered = false;
    const hardPanicLock = this.serviceBrake >= 0.92;
    const modulate = (torque, slip) => {
      if (!hardPanicLock && this.serviceBrake > 0.1 && Math.abs(slip) > this.absSlipThreshold) {
        absTriggered = true;
        return torque * (0.86 + 0.14 * (0.5 + 0.5 * Math.sin(this._absPhase)));
      }
      return torque;
    };

    const out = {
      FL: modulate(frontPerWheel, wheelSlips.FL ?? 0),
      FR: modulate(frontPerWheel, wheelSlips.FR ?? 0),
      RL: modulate(rearServicePerWheel, wheelSlips.RL ?? 0) + rearParkPerWheel,
      RR: modulate(rearServicePerWheel, wheelSlips.RR ?? 0) + rearParkPerWheel
    };
    this.absActive = absTriggered;
    return out;
  }
}
