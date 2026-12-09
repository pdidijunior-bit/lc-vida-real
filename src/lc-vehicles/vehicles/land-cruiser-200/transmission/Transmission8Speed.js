/**
 * 6-Speed Physical H-Pattern Manual Gearbox + Neutral (N) + Reverse (R)
 * H-Pattern Gate Map:
 *   Row +1 (Top):    R (-1.0) | 1 (-0.35) | 3 (+0.35) | 5 (+1.0)
 *   Row  0 (Center): N (0.0, 0.0)
 *   Row -1 (Bottom):          | 2 (-0.35) | 4 (+0.35) | 6 (+1.0)
 *
 * Mandatory Clutch Rule:
 * - Any gear transition requires clutchInput >= clutchRequiredRatio (0.65).
 * - Mechanical speed & over-rev protections block unsafe shifts into R or low gears.
 * - Zero automatic gear switching; engaged gear ratio directly couples engine RPM, wheel torque & speed.
 */
const VALID_SLOTS = Object.freeze(['R', 'N', '1', '2', '3', '4', '5', '6']);

const GATE_COORDS = Object.freeze({
  R: { x: -1.0, z: 1.0 },
  N: { x: 0.0, z: 0.0 },
  '1': { x: -0.35, z: 1.0 },
  '2': { x: -0.35, z: -1.0 },
  '3': { x: 0.35, z: 1.0 },
  '4': { x: 0.35, z: -1.0 },
  '5': { x: 1.0, z: 1.0 },
  '6': { x: 1.0, z: -1.0 }
});

export class Transmission8Speed {
  constructor(spec) {
    this.spec = spec;
    this.gears = spec.transmission.gears; // 6 forward ratios
    this.reverseRatio = spec.transmission.reverseRatio;
    this.finalDrive = spec.transmission.finalDrive;
    this.transferHigh = spec.transmission.transferHigh;
    this.transferLow = spec.transmission.transferLow;
    this.shiftDuration = spec.transmission.shiftDurationSec ?? 0.16;
    this.clutchRequiredRatio = spec.transmission.clutchRequiredRatio ?? 0.65;
    this.wheelRadius = spec.wheels.visualOuterRadius ?? spec.wheels.outerRadius;

    this.slot = 'N'; // 'R' | 'N' | '1' | '2' | '3' | '4' | '5' | '6'
    this.mode = 'N'; // synced with active slot for HUD compatibility
    this.gear = 0;   // -1 (R), 0 (N), 1..6
    this.lowRange = false;
    this.isShifting = false;
    this.shiftTimer = 0;
    this.lockupRatio = 0;
    this._shiftCooldown = 0;
    this.shiftBiasRpm = 0;
    this.lastShiftBlockedReason = null;
  }

  _normalizeSlot(input) {
    if (input == null) return null;
    const raw = String(input).trim().toUpperCase();
    if (raw === 'P') return 'N';
    if (raw === 'D' || raw === 'S' || raw === 'M') {
      return this.gear >= 1 && this.gear <= this.gears.length ? String(this.gear) : '1';
    }
    if (VALID_SLOTS.includes(raw)) return raw;
    return null;
  }

  /**
   * Shifts the physical H-pattern lever into `slot` ('R'|'N'|'1'..'6').
   * Enforces clutch engagement (>= 0.65) unless explicitly bypassed in setup.
   */
  setGear(slotInput, options = {}) {
    const slot = this._normalizeSlot(slotInput);
    if (!slot) return false;
    if (slot === this.slot) {
      this.lastShiftBlockedReason = null;
      return true;
    }

    const clutchInput = Number(options.clutchInput ?? 0);
    const vehicleSpeedMps = Number(options.vehicleSpeedMps ?? 0);
    const bypassClutch = Boolean(options.bypassClutch);

    if (!bypassClutch && clutchInput < this.clutchRequiredRatio) {
      this.lastShiftBlockedReason = 'clutch_required';
      return false;
    }

    if (slot === 'R' && vehicleSpeedMps > 2.2) {
      this.lastShiftBlockedReason = 'shift_blocked_speed_reverse';
      return false;
    }

    if (slot !== 'N' && slot !== 'R' && vehicleSpeedMps < -2.2) {
      this.lastShiftBlockedReason = 'shift_blocked_speed_forward';
      return false;
    }

    if (slot !== 'N' && slot !== 'R') {
      const targetGear = Number(slot);
      const targetRatio = this.gears[targetGear - 1] * this.getTransferRatio() * this.finalDrive;
      const wheelW = Math.abs(vehicleSpeedMps) / Math.max(0.2, this.wheelRadius);
      const projectedRpm = ((wheelW * 60) / (Math.PI * 2)) * targetRatio;
      const maxSafeRpm = (this.spec.engine.cutoffRpm ?? 6050) + 350;
      if (projectedRpm > maxSafeRpm) {
        this.lastShiftBlockedReason = 'downshift_overrev';
        return false;
      }
      this.gear = targetGear;
    } else if (slot === 'R') {
      this.gear = -1;
    } else {
      this.gear = 0;
    }

    this.lastShiftBlockedReason = null;
    this.slot = slot;
    this.mode = slot;
    this.isShifting = true;
    this.shiftTimer = 0;
    this._shiftCooldown = 0.14;
    return true;
  }

  /**
   * Backwards-compatible wrapper accepting either (slot, forwardSpeedMps, clutchInput)
   * or (slot, { vehicleSpeedMps, clutchInput, bypassClutch }).
   */
  setMode(mode, speedOrOptions = 0, clutchInput = 0) {
    if (speedOrOptions && typeof speedOrOptions === 'object') {
      return this.setGear(mode, speedOrOptions);
    }
    return this.setGear(mode, {
      vehicleSpeedMps: Number.isFinite(speedOrOptions) ? speedOrOptions : 0,
      clutchInput
    });
  }

  shiftUp(clutchInput = 0, vehicleSpeedMps = 0) {
    const order = ['R', 'N', '1', '2', '3', '4', '5', '6'];
    const idx = order.indexOf(this.slot);
    if (idx < 0 || idx >= order.length - 1) return false;
    return this.setGear(order[idx + 1], { clutchInput, vehicleSpeedMps });
  }

  shiftDown(engineRpmOrClutch = 0, clutchInputOrSpeed = 0, maybeSpeed = 0) {
    // Support both (engineRpm, clutchInput, vehicleSpeedMps) and (clutchInput, vehicleSpeedMps)
    let clutchInput = 0;
    let vehicleSpeedMps = 0;
    if (arguments.length === 1) {
      clutchInput = engineRpmOrClutch <= 1.0 ? engineRpmOrClutch : 0;
    } else if (engineRpmOrClutch > 5) {
      clutchInput = clutchInputOrSpeed;
      vehicleSpeedMps = maybeSpeed;
    } else {
      clutchInput = engineRpmOrClutch;
      vehicleSpeedMps = clutchInputOrSpeed;
    }
    const order = ['R', 'N', '1', '2', '3', '4', '5', '6'];
    const idx = order.indexOf(this.slot);
    if (idx <= 0) return false;
    return this.setGear(order[idx - 1], { clutchInput, vehicleSpeedMps });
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
    if (this.slot === 'N') return 0;
    if (this.slot === 'R') return -this.reverseRatio;
    const idx = Number(this.slot) - 1;
    return this.gears[idx] ?? 0;
  }

  getTotalRatio() {
    return this.getActiveGearRatio() * this.getTransferRatio() * this.finalDrive;
  }

  getGearLabel() {
    return this.slot;
  }

  getGateCoords() {
    return GATE_COORDS[this.slot] ?? GATE_COORDS.N;
  }

  /**
   * Computes direct mechanical torque & engine-to-wheel RPM coupling through the clutch.
   * Holds the selected H-pattern gear strictly (no automatic gear changes).
   */
  step(dt, { engineRpm, engineTorqueNm, wheelAvgAngularVel, clutchInput = 0 }) {
    if (this._shiftCooldown > 0) this._shiftCooldown = Math.max(0, this._shiftCooldown - dt);

    if (this.isShifting) {
      this.shiftTimer += dt;
      if (this.shiftTimer >= this.shiftDuration) {
        this.isShifting = false;
        this.shiftTimer = 0;
      }
    }

    const totalRatio = this.getTotalRatio();
    if (this.slot === 'N' || totalRatio === 0) {
      this.lockupRatio = 0;
      return { outputTorqueNm: 0, coupledEngineRpm: 0, lockupRatio: 0, clutchEngagement: 0 };
    }

    const wheelRpm = (wheelAvgAngularVel * 60) / (Math.PI * 2);
    const coupledEngineRpm = Math.abs(wheelRpm * totalRatio);

    // Friction clutch bite curve: 0 = pedal fully pressed (open), 1 = pedal released (locked)
    const clampedClutch = Math.max(0, Math.min(1, clutchInput));
    const clutchEngagement = Math.max(0, Math.min(1, 1 - clampedClutch * 1.35));
    this.lockupRatio = clutchEngagement;

    // During mechanical gate travel, brief torque interruption occurs as synchros engage
    const shiftTorqueScale = this.isShifting ? 0.2 : 1.0;
    const outputTorqueNm = engineTorqueNm * totalRatio * shiftTorqueScale * clutchEngagement;

    return {
      outputTorqueNm,
      coupledEngineRpm: coupledEngineRpm * clutchEngagement,
      lockupRatio: clutchEngagement,
      clutchEngagement
    };
  }
}
