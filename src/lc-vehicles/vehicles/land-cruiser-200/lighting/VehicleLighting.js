/**
 * Dynamic Emissive Vehicle Lighting Controller for LC200:
 * - Light mode cycle: 'drl' -> 'low' -> 'high' -> 'off'
 * - Dynamic brake lights on braking
 * - Dynamic reverse lamps in Reverse gear
 * - Left / Right / Hazard blinker flash cadence
 */
export class VehicleLighting {
  constructor(mats) {
    this.mats = mats;
    this.mode = 'drl'; // 'off' | 'drl' | 'low' | 'high'
    this.leftIndicator = false;
    this.rightIndicator = false;
    this.hazard = false;
    this.braking = false;
    this.reversing = false;
    this._blinkTimer = 0;
    this._blinkOn = false;
    this._lockBlinkTimer = 0;
    this._lockBlinkFlashes = 0;
  }

  triggerLockBlink(flashes = 2) {
    this._lockBlinkFlashes = Math.max(1, flashes);
    this._lockBlinkTimer = 0;
  }

  setHeadlightMode(mode) {
    if (mode === 'off' || mode === 'drl' || mode === 'low' || mode === 'high') {
      this.mode = mode;
    }
    return this.mode;
  }

  cycleHeadlights() {
    const order = ['drl', 'low', 'high', 'off'];
    const idx = order.indexOf(this.mode);
    this.mode = order[(idx + 1) % order.length];
    return this.mode;
  }

  toggleHighBeam() {
    this.mode = this.mode === 'high' ? 'low' : 'high';
    return this.mode;
  }

  toggleLeftSignal() {
    this.leftIndicator = !this.leftIndicator;
    if (this.leftIndicator) this.rightIndicator = false;
    this._blinkTimer = 0;
    this._blinkOn = true;
  }

  toggleRightSignal() {
    this.rightIndicator = !this.rightIndicator;
    if (this.rightIndicator) this.leftIndicator = false;
    this._blinkTimer = 0;
    this._blinkOn = true;
  }

  toggleHazard() {
    this.hazard = !this.hazard;
    this._blinkTimer = 0;
    this._blinkOn = true;
  }

  update(dt, { engineRunning = true, braking = false, reversing = false } = {}) {
    this.braking = braking;
    this.reversing = reversing;

    let lockBlinkOn = false;
    if (this._lockBlinkFlashes > 0) {
      this._lockBlinkTimer += dt;
      const phase = Math.floor(this._lockBlinkTimer / 0.12);
      if (phase >= this._lockBlinkFlashes * 2) {
        this._lockBlinkFlashes = 0;
        this._lockBlinkTimer = 0;
      } else {
        lockBlinkOn = (phase % 2) === 0;
      }
    }

    const anyBlink = this.hazard || this.leftIndicator || this.rightIndicator;
    if (anyBlink) {
      this._blinkTimer += dt;
      if (this._blinkTimer >= 0.42) {
        this._blinkTimer %= 0.42;
        this._blinkOn = !this._blinkOn;
      }
    } else {
      this._blinkTimer = 0;
      this._blinkOn = false;
    }

    const m = this.mats;
    const isOff = this.mode === 'off';
    const isLow = this.mode === 'low';
    const isHigh = this.mode === 'high';

    m.drlEmitter.emissiveIntensity = !isOff && (engineRunning || isLow || isHigh) ? (isHigh ? 1.15 : 0.90) : 0.08;
    m.headlightEmitter.emissiveIntensity = isHigh ? 2.10 : isLow ? 1.35 : 0.12;

    const tailBase = isLow || isHigh ? 0.58 : (engineRunning ? 0.14 : 0.02);
    m.tailBrakeEmitter.emissiveIntensity = braking ? 1.85 : tailBase;
    m.reverseEmitter.emissiveIntensity = reversing ? 1.50 : 0.0;

    const leftOn = ((this.hazard || this.leftIndicator) && this._blinkOn) || lockBlinkOn;
    const rightOn = ((this.hazard || this.rightIndicator) && this._blinkOn) || lockBlinkOn;
    m.indicatorLeftEmitter.emissiveIntensity = leftOn ? 1.75 : 0.0;
    m.indicatorRightEmitter.emissiveIntensity = rightOn ? 1.75 : 0.0;
  }
}
