const RED_ON = [1.0, 0.10, 0.08];
const RED_ON_EM = [1.0, 0.08, 0.05];
const RED_OFF = [0.16, 0.04, 0.04];
const RED_OFF_EM = [0.02, 0.0, 0.0];

const AMB_ON = [1.0, 0.66, 0.06];
const AMB_ON_EM = [1.0, 0.60, 0.04];
const AMB_OFF = [0.18, 0.12, 0.02];
const AMB_OFF_EM = [0.02, 0.01, 0.0];

const GRN_ON = [0.08, 0.96, 0.28];
const GRN_ON_EM = [0.06, 0.96, 0.26];
const GRN_OFF = [0.03, 0.15, 0.06];
const GRN_OFF_EM = [0.0, 0.02, 0.0];

export class Traffic {
  constructor() {
    this.elapsed = 0;
    this.signals = [];
    this.greenTime = 10;
    this.yellowTime = 2.5;
    this.allRedTime = 1.0;
    this.halfCycle = this.greenTime + this.yellowTime + this.allRedTime;
    this.cycle = this.halfCycle * 2;
    this._lastNsState = null;
    this._lastEwState = null;
  }

  addSignal(signalUnit) {
    // signalUnit: { id, x, z, axis: 'NS'|'EW', modules: { red, amber, green } }
    this.signals.push(signalUnit);
    this._lastNsState = null;
    this._lastEwState = null;
  }

  getAxisState(axis, t = this.elapsed) {
    const localT = axis === 'NS' ? t : t - this.halfCycle;
    if (localT >= 0 && localT < this.greenTime) return 'GREEN';
    if (localT >= this.greenTime && localT < this.greenTime + this.yellowTime) return 'YELLOW';
    return 'RED';
  }

  _applyModuleState(mod, active) {
    if (mod.color === 'red') {
      mod.material.color.set(active ? RED_ON : RED_OFF);
      mod.material.emission.set(active ? RED_ON_EM : RED_OFF_EM);
      mod.material.emissiveIntensity = active ? 1.35 : 0.05;
    } else if (mod.color === 'amber') {
      mod.material.color.set(active ? AMB_ON : AMB_OFF);
      mod.material.emission.set(active ? AMB_ON_EM : AMB_OFF_EM);
      mod.material.emissiveIntensity = active ? 1.35 : 0.05;
    } else {
      mod.material.color.set(active ? GRN_ON : GRN_OFF);
      mod.material.emission.set(active ? GRN_ON_EM : GRN_OFF_EM);
      mod.material.emissiveIntensity = active ? 1.35 : 0.05;
    }
  }

  update(dt, paused = false) {
    this.elapsed = (this.elapsed + Math.max(0, dt)) % this.cycle;
    if (paused) return;
    const nsState = this.getAxisState('NS', this.elapsed);
    const ewState = this.getAxisState('EW', this.elapsed);

    if (dt > 0 && nsState === this._lastNsState && ewState === this._lastEwState) {
      return;
    }
    this._lastNsState = nsState;
    this._lastEwState = ewState;

    for (let i = 0; i < this.signals.length; i++) {
      const sig = this.signals[i];
      const state = sig.axis === 'NS' ? nsState : ewState;
      this._applyModuleState(sig.modules.red, state === 'RED');
      this._applyModuleState(sig.modules.amber, state === 'YELLOW');
      this._applyModuleState(sig.modules.green, state === 'GREEN');
    }
  }
}
