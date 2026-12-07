function clamp(v, min = 0, max = 100) {
  return Math.max(min, Math.min(max, v));
}

export const INTOXICATION_TIERS = Object.freeze([
  { max: 5, id: 'sober', label: 'Sóbrio' },
  { max: 35, id: 'mild', label: 'Ligeira' },
  { max: 70, id: 'moderate', label: 'Moderada' },
  { max: 100, id: 'high', label: 'Elevada' }
]);

export class PlayerState {
  constructor(initial = {}) {
    this.health = clamp(initial.health ?? 100);
    this.hunger = clamp(initial.hunger ?? 88);
    this.stamina = clamp(initial.stamina ?? 100);
    this.stress = clamp(initial.stress ?? 14);
    this.alcoholLevel = clamp(initial.alcoholLevel ?? 0);
    this.narcoticLevel = clamp(initial.narcoticLevel ?? 0);

    this._sprintLocked = false;
    this._staminaRecoveryDelay = 0;
    this._listeners = new Set();
    this._emitTimer = 0;
  }

  get intoxication() {
    const dominant = Math.max(this.alcoholLevel, this.narcoticLevel);
    const secondary = Math.min(this.alcoholLevel, this.narcoticLevel);
    return clamp(Math.round(dominant + secondary * 0.35));
  }

  getIntoxicationDetail() {
    const total = this.intoxication;
    const tierObj = INTOXICATION_TIERS.find(t => total <= t.max) ?? INTOXICATION_TIERS[INTOXICATION_TIERS.length - 1];
    return {
      total,
      alcoholLevel: Math.round(this.alcoholLevel),
      narcoticLevel: Math.round(this.narcoticLevel),
      tier: tierObj.label,
      tierId: tierObj.id
    };
  }

  setStat(key, value) {
    if (!(key in this)) return;
    const prev = this[key];
    const next = clamp(Number(value) || 0);
    if (Math.abs(next - prev) < 1e-4) return;
    this[key] = next;
    this._emit();
  }

  applyAlcohol(delta) {
    this.alcoholLevel = clamp(this.alcoholLevel + (Number(delta) || 0));
    this._emit();
  }

  applyNarcotics(delta) {
    this.narcoticLevel = clamp(this.narcoticLevel + (Number(delta) || 0));
    this._emit();
  }

  update(dt, controller = null) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const prevRounded =
      Math.round(this.stamina) * 10000 +
      Math.round(this.health) * 100 +
      Math.round(this.hunger) +
      Math.round(this.stress) * 0.01 +
      this.intoxication * 0.0001;

    const state = controller?.state ?? 'idle';
    const isSprinting = state === 'sprint' || (state === 'run' && controller?._input?.sprint && controller?._sprintAllowed);
    const hSpeed = controller ? Math.hypot(controller.body?.velocity?.[0] ?? 0, controller.body?.velocity?.[2] ?? 0) : 0;

    if (isSprinting && hSpeed > 4.2) {
      this.stamina = clamp(this.stamina - 10.5 * dt);
      this._staminaRecoveryDelay = 0.55;
      if (this.stamina <= 1.0) {
        this._sprintLocked = true;
      }
    } else {
      if (this._staminaRecoveryDelay > 0) {
        this._staminaRecoveryDelay = Math.max(0, this._staminaRecoveryDelay - dt);
      } else {
        const regenRate = hSpeed < 0.3 ? 18.0 : 11.5;
        this.stamina = clamp(this.stamina + regenRate * dt);
      }
      if (this._sprintLocked && this.stamina >= 16) {
        this._sprintLocked = false;
      }
    }

    if (controller?.setSprintAllowed) {
      controller.setSprintAllowed(!this._sprintLocked);
    }

    // Gentle passive substance clearance & stress equilibrium
    if (this.alcoholLevel > 0) this.alcoholLevel = clamp(this.alcoholLevel - 0.35 * dt);
    if (this.narcoticLevel > 0) this.narcoticLevel = clamp(this.narcoticLevel - 0.25 * dt);
    if (hSpeed < 0.3 && this.stress > 10) {
      this.stress = clamp(this.stress - 0.4 * dt);
    }

    const nextRounded =
      Math.round(this.stamina) * 10000 +
      Math.round(this.health) * 100 +
      Math.round(this.hunger) +
      Math.round(this.stress) * 0.01 +
      this.intoxication * 0.0001;

    this._emitTimer += dt;
    if (nextRounded !== prevRounded && this._emitTimer >= 0.08) {
      this._emitTimer = 0;
      this._emit();
    }
  }

  getSnapshot() {
    const intox = this.getIntoxicationDetail();
    return {
      health: Math.round(this.health),
      hunger: Math.round(this.hunger),
      stamina: Math.round(this.stamina),
      stress: Math.round(this.stress),
      intoxication: intox.total,
      alcoholLevel: intox.alcoholLevel,
      narcoticLevel: intox.narcoticLevel,
      intoxicationTier: intox.tier,
      sprintLocked: this._sprintLocked
    };
  }

  onChange(cb) {
    this._listeners.add(cb);
    return () => this._listeners.delete(cb);
  }

  _emit() {
    const snap = this.getSnapshot();
    for (const cb of this._listeners) cb(snap);
  }
}
