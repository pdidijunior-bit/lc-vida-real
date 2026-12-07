import { WORLD_CONFIG } from '../world/talatona-vila-nobre/WorldConfig.js';

export function calculateWindowGlow(nightFactor, interiorIntensity = 1) {
  const n = Math.max(0, Math.min(1, Number(nightFactor) || 0));
  const clamped = Math.max(0, Math.min(1.5, Number(interiorIntensity) || 1));
  const curve = Math.pow(n, 1.45);
  return {
    glassEmissionIntensity: Number((curve * 0.16 * clamped).toFixed(4)),
    interiorEmissionIntensity: Number((curve * 0.14 * clamped).toFixed(4)),
    signageEmissionIntensity: Number((0.05 + n * 0.44).toFixed(4))
  };
}

export class Lighting {
  constructor(engine, materials) {
    this.engine = engine;
    this.materials = materials;
    this.duration = 160;
    this.cycleMode = WORLD_CONFIG.timeOfDay?.DAY_NIGHT_CYCLE ?? 'ENABLED';
    this.lockedTimeNormalized = WORLD_CONFIG.timeOfDay?.lockedTimeNormalized ?? 0.375;
    this.elapsed = this.cycleMode === 'DISABLED'
      ? this.lockedTimeNormalized * this.duration
      : 26;
    this._lockedApplied = false;
    this.state = {
      daylight: 1,
      night: 0,
      dusk: 0,
      sunElev: 1,
      cycleMode: this.cycleMode
    };
  }

  update(dt) {
    if (this.cycleMode === 'DISABLED') {
      this.elapsed = this.lockedTimeNormalized * this.duration;
      if (this._lockedApplied) return;
      this._lockedApplied = true;
    } else {
      this._lockedApplied = false;
      this.elapsed = (this.elapsed + Math.max(0, dt)) % this.duration;
    }

    const phase = (this.elapsed / this.duration) * Math.PI * 2;
    const sunElev = Math.sin(phase - Math.PI * 0.25);
    const daylight = Math.max(0, Math.min(1, (sunElev + 0.2) / 1.2));
    const night = 1 - daylight;
    const dusk = Math.max(0, 1 - Math.abs(sunElev) * 2.8);

    this.state.daylight = daylight;
    this.state.night = night;
    this.state.dusk = dusk;
    this.state.sunElev = sunElev;
    this.state.cycleMode = this.cycleMode;

    const sunDir = [
      Math.cos(phase) * 0.65,
      Math.max(0.18, sunElev * 0.85 + 0.25),
      0.38
    ];

    const skyColor = [
      0.06 + daylight * 0.44 + dusk * 0.26,
      0.09 + daylight * 0.62 + dusk * 0.12,
      0.16 + daylight * 0.72 + dusk * 0.04
    ];

    const fogColor = [
      0.08 + daylight * 0.58 + dusk * 0.24,
      0.10 + daylight * 0.66 + dusk * 0.14,
      0.16 + daylight * 0.70 + dusk * 0.06
    ];

    const sunColor = [
      1.0,
      0.78 + daylight * 0.18 - dusk * 0.18,
      0.60 + daylight * 0.28 - dusk * 0.24
    ];

    this.engine.renderer.setLighting({
      ambient: 0.22 + daylight * 0.48,
      sun: 0.22 + daylight * 0.92,
      sunDirection: sunDir,
      sunColor,
      skyColor,
      fogColor,
      fogDensity: 0.00024 + night * 0.00014
    });

    if (this.materials?.lamp) {
      this.materials.lamp.emissiveIntensity = 0.15 + night * 1.4;
      this.materials.lamp.emission.set([night * 1.0, night * 0.72, night * 0.30]);
    }
    if (this.materials?.porchLamp) {
      this.materials.porchLamp.emissiveIntensity = 0.15 + night * 1.2;
      this.materials.porchLamp.emission.set([night * 1.0, night * 0.82, night * 0.48]);
    }
    for (const key of ['ledWarm', 'ledBlue', 'ledGreen', 'ledRed']) {
      const mat = this.materials?.[key];
      if (mat) mat.emissiveIntensity = 0.45 + night * 0.85;
    }
    for (const key of ['vitralAmber', 'vitralBlue', 'vitralRuby']) {
      const mat = this.materials?.[key];
      if (mat) mat.emissiveIntensity = 0.25 + night * 0.75;
    }

    const glow = calculateWindowGlow(night, 1.0);
    const darkTint = this.materials?.residentialDarkTintGlass ?? this.materials?.residentialBlackGlass;
    if (darkTint) {
      darkTint.emissiveIntensity = glow.glassEmissionIntensity;
      darkTint.emission.set([0.95, 0.62, 0.26]);
    }
    if (this.materials?.residentialInteriorWarm) {
      this.materials.residentialInteriorWarm.emissiveIntensity = glow.interiorEmissionIntensity;
    }
    if (this.materials?.signageAtlas) {
      this.materials.signageAtlas.emissiveIntensity = glow.signageEmissionIntensity;
    }
  }
}
