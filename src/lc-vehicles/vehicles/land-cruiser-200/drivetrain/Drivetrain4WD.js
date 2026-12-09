/**
 * Rear-Wheel Drive (RWD) Differential Model for V8 Profile (0% Front / 100% Rear):
 * - Front wheels (FL, FR) receive strictly 0 drive torque and serve pure steering & braking.
 * - Rear wheels (RL, RR) transmit 100% of net drivetrain torque with rear mechanical LSD damping.
 * - Differential lock locks RL and RR wheel speeds tighter for traction without engaging front AWD.
 */
export class Drivetrain4WD {
  constructor(spec) {
    this.spec = spec;
    this.efficiency = spec.drivetrain.drivetrainEfficiency ?? 0.89;
    this.nominalFront = spec.drivetrain.frontSplitNominal ?? 0.0;
    this.nominalRear = spec.drivetrain.rearSplitNominal ?? 1.0;
    this.driveLayout = this.nominalFront === 0 ? 'RWD' : '4WD';
    this.centerDiffLocked = false;
    this.activeFrontSplit = this.nominalFront;
    this.activeRearSplit = this.nominalRear;
  }

  toggleCenterDiffLock() {
    this.centerDiffLocked = !this.centerDiffLocked;
    return this.centerDiffLocked;
  }

  setCenterDiffLock(locked) {
    this.centerDiffLocked = Boolean(locked);
  }

  /**
   * Distributes gearbox output torque (Nm) across FL, FR, RL, RR wheels.
   * For the V8 RWD profile: FL=0, FR=0 strictly; RL/RR carry all propulsion torque.
   */
  distributeTorque(outputTorqueNm, wheelAngularVels) {
    const netDriveTorque = outputTorqueNm * this.efficiency;

    if (this.driveLayout === 'RWD') {
      this.activeFrontSplit = 0.0;
      this.activeRearSplit = 1.0;
      const lsdGain = this.centerDiffLocked ? 42.0 : 12.0;
      const rearDiffDamp = ((wheelAngularVels?.RR ?? 0) - (wheelAngularVels?.RL ?? 0)) * lsdGain;
      return {
        FL: 0,
        FR: 0,
        RL: netDriveTorque * 0.5 + rearDiffDamp,
        RR: netDriveTorque * 0.5 - rearDiffDamp
      };
    }

    if (this.centerDiffLocked) {
      this.activeFrontSplit = 0.50;
      this.activeRearSplit = 0.50;
    } else {
      const frontAvgW = (Math.abs(wheelAngularVels.FL) + Math.abs(wheelAngularVels.FR)) * 0.5;
      const rearAvgW = (Math.abs(wheelAngularVels.RL) + Math.abs(wheelAngularVels.RR)) * 0.5;
      const slipBias = Math.max(-0.18, Math.min(0.18, (rearAvgW - frontAvgW) * 0.04));
      this.activeFrontSplit = Math.max(0.28, Math.min(0.55, this.nominalFront + slipBias));
      this.activeRearSplit = 1 - this.activeFrontSplit;
    }

    const frontAxleTorque = netDriveTorque * this.activeFrontSplit;
    const rearAxleTorque = netDriveTorque * this.activeRearSplit;
    const frontDiffDamp = (wheelAngularVels.FR - wheelAngularVels.FL) * 8.0;
    const rearDiffDamp = (wheelAngularVels.RR - wheelAngularVels.RL) * 14.0;

    return {
      FL: frontAxleTorque * 0.5 + frontDiffDamp,
      FR: frontAxleTorque * 0.5 - frontDiffDamp,
      RL: rearAxleTorque * 0.5 + rearDiffDamp,
      RR: rearAxleTorque * 0.5 - rearDiffDamp
    };
  }
}
