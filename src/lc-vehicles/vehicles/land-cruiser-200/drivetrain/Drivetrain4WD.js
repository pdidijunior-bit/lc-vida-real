/**
 * Full-Time 4WD Drivetrain Model (Torsen Center LSD with Center Diff Lock):
 * - Nominal 40% Front / 60% Rear torque distribution
 * - Dynamic bias shift up to 30/70 or 50/50 depending on front/rear axle slip
 * - Center Diff Lock enforces strict 50/50 speed-coupled axle torque allocation
 */
export class Drivetrain4WD {
  constructor(spec) {
    this.spec = spec;
    this.efficiency = spec.drivetrain.drivetrainEfficiency; // 0.87
    this.nominalFront = spec.drivetrain.frontSplitNominal; // 0.40
    this.nominalRear = spec.drivetrain.rearSplitNominal; // 0.60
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
   * Positive outputTorque drives vehicle forward; negative drives in reverse.
   */
  distributeTorque(outputTorqueNm, wheelAngularVels) {
    const netDriveTorque = outputTorqueNm * this.efficiency;

    if (this.centerDiffLocked) {
      this.activeFrontSplit = 0.50;
      this.activeRearSplit = 0.50;
    } else {
      const frontAvgW = (Math.abs(wheelAngularVels.FL) + Math.abs(wheelAngularVels.FR)) * 0.5;
      const rearAvgW = (Math.abs(wheelAngularVels.RL) + Math.abs(wheelAngularVels.RR)) * 0.5;
      // Torsen mechanical torque biasing transfers torque toward slower/higher-traction axle
      const slipBias = Math.max(-0.18, Math.min(0.18, (rearAvgW - frontAvgW) * 0.04));
      this.activeFrontSplit = Math.max(0.28, Math.min(0.55, this.nominalFront + slipBias));
      this.activeRearSplit = 1 - this.activeFrontSplit;
    }

    const frontAxleTorque = netDriveTorque * this.activeFrontSplit;
    const rearAxleTorque = netDriveTorque * this.activeRearSplit;

    // Axle LSD differential damping between left & right sides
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
