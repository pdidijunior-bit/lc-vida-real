import { Textures } from './Textures.js';

export class Materials {
  constructor(engine) {
    if (engine?._sharedMaterials) {
      return engine._sharedMaterials;
    }
    this.engine = engine;
    this.textures = new Textures(engine.gl);
    this._palette = null;
    if (engine) {
      engine._sharedMaterials = this;
    }
  }

  palette() {
    if (this._palette) return this._palette;
    const lib = this.engine.materials;
    const tex = this.textures;
    const make = (name, color, options = {}) =>
      lib.get(name, color, { ...options, texture: options.map ? tex.get(options.map) : null });

    const m = {
      // Terrain & ground layers
      terrain: make('terrain', [0.58, 0.56, 0.44], { map: 'soil', roughness: 0.96, normalScale: 0.45, uvScale: [48, 48], variation: 0.08 }),
      soil: make('soil', [0.64, 0.52, 0.40], { map: 'soil', roughness: 0.95, normalScale: 0.45, uvScale: [4, 4], variation: 0.08 }),
      grass: make('grass', [0.65, 0.78, 0.52], { map: 'grass', roughness: 0.90, normalScale: 0.35, uvScale: [6, 6], variation: 0.08 }),
      grass2: make('grass-variation', [0.58, 0.74, 0.46], { map: 'grass', roughness: 0.90, normalScale: 0.35, uvScale: [5, 5], variation: 0.08 }),
      grassBlade: make('grass-blade', [0.34, 0.58, 0.24], { roughness: 0.85, variation: 0.06 }),
      grassBladeWarm: make('grass-blade-warm', [0.42, 0.62, 0.26], { roughness: 0.85, variation: 0.06 }),

      // Roads & paving
      asphalt: make('asphalt', [0.68, 0.70, 0.72], { map: 'asphalt', roughness: 0.84, normalScale: 0.42, uvScale: [12, 12], variation: 0.05 }),
      sidewalk: make('sidewalk', [0.88, 0.86, 0.82], { map: 'sidewalk', roughness: 0.82, normalScale: 0.32, uvScale: [8, 8], variation: 0.04 }),
      curb: make('curb', [0.76, 0.74, 0.70], { map: 'concrete', roughness: 0.80, normalScale: 0.35, uvScale: [2, 2] }),
      paving: make('paving', [0.82, 0.78, 0.73], { map: 'paving', roughness: 0.78, normalScale: 0.48, uvScale: [4, 4], variation: 0.04 }),
      drainGrate: make('drain-grate', [0.24, 0.26, 0.28], { metalness: 0.72, roughness: 0.38 }),

      // Architectural concrete, plaster, stone & masonry
      concrete: make('concrete', [0.85, 0.83, 0.79], { map: 'concrete', roughness: 0.82, normalScale: 0.40, uvScale: [2, 2], variation: 0.04 }),
      polishedConcrete: make('polished-concrete', [0.84, 0.82, 0.79], { map: 'polishedConcrete', roughness: 0.38, metalness: 0.08, reflectivity: 0.28, normalScale: 0.20, uvScale: [2, 2] }),
      stone: make('stone', [0.78, 0.74, 0.68], { map: 'stone', roughness: 0.86, normalScale: 0.55, uvScale: [2, 2], variation: 0.05 }),
      marble: make('marble', [0.95, 0.93, 0.89], { map: 'marble', roughness: 0.18, metalness: 0.05, reflectivity: 0.46, normalScale: 0.15, uvScale: [2, 2] }),
      ceramic: make('ceramic', [0.90, 0.86, 0.80], { map: 'ceramic', roughness: 0.32, reflectivity: 0.32, normalScale: 0.28, uvScale: [2, 2] }),
      porcelain: make('porcelain', [0.94, 0.92, 0.88], { map: 'porcelain', roughness: 0.24, reflectivity: 0.38, normalScale: 0.22, uvScale: [3, 3] }),
      azulejo: make('azulejo', [0.92, 0.94, 0.96], { map: 'azulejo', roughness: 0.20, reflectivity: 0.42, normalScale: 0.30, uvScale: [2, 2] }),
      brick: make('brick', [0.86, 0.72, 0.66], { map: 'brick', roughness: 0.84, normalScale: 0.58, uvScale: [2, 2], variation: 0.05 }),
      wood: make('wood', [0.76, 0.58, 0.42], { map: 'wood', roughness: 0.66, normalScale: 0.42, uvScale: [2, 2] }),
      treatedWood: make('treated-wood', [0.68, 0.48, 0.32], { map: 'treatedWood', roughness: 0.54, reflectivity: 0.18, normalScale: 0.40, uvScale: [2, 2] }),
      white: make('white', [0.95, 0.93, 0.89], { map: 'plaster', roughness: 0.76, normalScale: 0.30, uvScale: [2, 2], variation: 0.03 }),
      sand: make('sand', [0.89, 0.80, 0.67], { map: 'plaster', roughness: 0.78, normalScale: 0.32, uvScale: [2, 2], variation: 0.03 }),
      grey: make('grey', [0.70, 0.72, 0.74], { map: 'plaster', roughness: 0.76, normalScale: 0.30, uvScale: [2, 2], variation: 0.03 }),
      terracotta: make('terracotta', [0.76, 0.41, 0.30], { map: 'plaster', roughness: 0.80, normalScale: 0.38, uvScale: [2, 2] }),
      black: make('black', [0.12, 0.13, 0.15], { map: 'roof', roughness: 0.58, metalness: 0.28, normalScale: 0.25 }),
      graphite: make('graphite', [0.28, 0.30, 0.32], { map: 'graphite', roughness: 0.56, metalness: 0.28, normalScale: 0.28 }),
      darkGrey: make('dark-grey', [0.20, 0.22, 0.24], { map: 'brushedMetal', roughness: 0.48, metalness: 0.42, reflectivity: 0.34, normalScale: 0.22 }),
      roofWaterproof: make('roof-waterproof', [0.25, 0.27, 0.29], { map: 'roof', roughness: 0.86, normalScale: 0.35, uvScale: [3, 3] }),
      aluminum: make('aluminum', [0.72, 0.76, 0.80], { map: 'brushedMetal', metalness: 0.84, roughness: 0.22, reflectivity: 0.62, normalScale: 0.18 }),
      stainlessSteel: make('stainless-steel', [0.82, 0.85, 0.88], { map: 'brushedMetal', metalness: 0.90, roughness: 0.16, reflectivity: 0.74, normalScale: 0.14 }),
      metal: make('metal', [0.46, 0.50, 0.54], { map: 'brushedMetal', metalness: 0.78, roughness: 0.28, reflectivity: 0.50, normalScale: 0.18 }),
      solar: make('solar', [0.78, 0.86, 0.96], { map: 'solar', metalness: 0.58, roughness: 0.14, reflectivity: 0.72, uvScale: [2, 2] }),
      glass: make('glass', [0.36, 0.58, 0.68], { opacity: 0.44, roughness: 0.08, metalness: 0.28, reflectivity: 0.78 }),
      smokedGlass: make('smoked-glass', [0.16, 0.24, 0.28], { opacity: 0.56, roughness: 0.08, metalness: 0.32, reflectivity: 0.82 }),
      reflectiveGlass: make('reflective-glass', [0.42, 0.64, 0.76], { opacity: 0.52, roughness: 0.06, metalness: 0.44, reflectivity: 0.90 }),
      residentialDarkTintGlass: make('residential-dark-tint-glass', [0.015, 0.018, 0.025], {
        map: 'residentialGlass',
        opacity: 1.0,
        roughness: 0.05,
        metalness: 0.34,
        reflectivity: 0.96,
        normalScale: 0.03,
        aoStrength: 0.06,
        variation: 0.0,
        emissionMask: 1.0,
        emission: [0.95, 0.62, 0.26],
        emissiveIntensity: 0.0
      }),
      residentialDoorTimber: make('residential-door-timber', [0.66, 0.45, 0.28], {
        map: 'treatedWood',
        roughness: 0.44,
        metalness: 0.04,
        reflectivity: 0.24,
        normalScale: 0.36,
        uvScale: [2, 2]
      }),
      residentialDoorClassic: make('residential-door-classic', [0.54, 0.33, 0.20], {
        map: 'treatedWood',
        roughness: 0.40,
        metalness: 0.05,
        reflectivity: 0.28,
        normalScale: 0.38,
        uvScale: [2, 2]
      }),
      residentialWindowFrame: make('residential-window-frame', [0.16, 0.17, 0.19], {
        map: 'brushedMetal',
        roughness: 0.36,
        metalness: 0.62,
        reflectivity: 0.44,
        normalScale: 0.16
      }),
      residentialInteriorWarm: make('residential-interior-warm', [0.16, 0.15, 0.14], {
        roughness: 0.88,
        aoStrength: 0.25,
        emission: [0.95, 0.68, 0.34],
        emissiveIntensity: 0.0
      }),
      signageAtlas: make('signage-atlas', [1.0, 1.0, 1.0], {
        map: 'signageAtlas',
        roughness: 0.38,
        metalness: 0.32,
        reflectivity: 0.34,
        normalScale: 0.06,
        aoStrength: 0.12,
        variation: 0.0,
        emission: [0.92, 0.78, 0.50],
        emissiveIntensity: 0.06
      }),

      // Botanical materials
      trunk: make('trunk', [0.62, 0.48, 0.36], { map: 'bark', roughness: 0.92, normalScale: 0.55, uvScale: [2, 2] }),
      green: make('vegetation', [0.44, 0.68, 0.34], { map: 'foliage', roughness: 0.80, normalScale: 0.30, uvScale: [2, 2], variation: 0.08 }),
      darkGreen: make('dark-vegetation', [0.28, 0.52, 0.22], { map: 'foliage', roughness: 0.84, normalScale: 0.30, uvScale: [2, 2], variation: 0.08 }),
      shrub: make('shrub', [0.32, 0.58, 0.24], { map: 'foliage', roughness: 0.84, variation: 0.08 }),
      flower: make('flower-accent', [0.88, 0.36, 0.28], { roughness: 0.72 }),

      // Urban infrastructure & emissives
      blue: make('blue', [0.24, 0.44, 0.68], { roughness: 0.52 }),
      hospitalBlue: make('hospital-blue', [0.14, 0.42, 0.72], { map: 'plaster', roughness: 0.42, metalness: 0.16, reflectivity: 0.32, normalScale: 0.20 }),
      medicalGreen: make('medical-green', [0.16, 0.56, 0.44], { map: 'plaster', roughness: 0.44, normalScale: 0.20 }),
      policeNavy: make('police-navy', [0.11, 0.19, 0.34], { map: 'plaster', roughness: 0.48, metalness: 0.22, reflectivity: 0.28, normalScale: 0.22 }),
      cream: make('cream', [0.94, 0.90, 0.82], { map: 'plaster', roughness: 0.74, normalScale: 0.28, uvScale: [2, 2], variation: 0.03 }),
      gold: make('gold', [0.84, 0.66, 0.24], { map: 'brushedMetal', metalness: 0.86, roughness: 0.20, reflectivity: 0.72 }),
      terracottaRoof: make('terracotta-roof', [0.68, 0.32, 0.22], { map: 'stone', roughness: 0.76, normalScale: 0.48, uvScale: [2, 2] }),
      warningOrange: make('warning-orange', [0.95, 0.48, 0.10], { roughness: 0.52 }),
      ledBlue: make('led-blue', [0.24, 0.72, 1.0], { emission: [0.20, 0.68, 1.0], emissiveIntensity: 0.95, aoStrength: 0 }),
      ledWarm: make('led-warm', [1.0, 0.84, 0.52], { emission: [1.0, 0.80, 0.42], emissiveIntensity: 0.85, aoStrength: 0 }),
      ledRed: make('led-red', [0.98, 0.22, 0.20], { emission: [0.96, 0.18, 0.16], emissiveIntensity: 0.95, aoStrength: 0 }),
      ledGreen: make('led-green', [0.22, 0.88, 0.44], { emission: [0.18, 0.84, 0.38], emissiveIntensity: 0.90, aoStrength: 0 }),
      vitralAmber: make('vitral-amber', [0.92, 0.64, 0.20], { opacity: 0.76, reflectivity: 0.65, emission: [0.55, 0.36, 0.10], emissiveIntensity: 0.45 }),
      vitralBlue: make('vitral-blue', [0.22, 0.46, 0.88], { opacity: 0.76, reflectivity: 0.65, emission: [0.14, 0.30, 0.65], emissiveIntensity: 0.45 }),
      vitralRuby: make('vitral-ruby', [0.84, 0.18, 0.26], { opacity: 0.76, reflectivity: 0.65, emission: [0.55, 0.10, 0.16], emissiveIntensity: 0.45 }),
      yellow: make('road-yellow', [0.94, 0.72, 0.16], { roughness: 0.7 }),
      roadWhite: make('road-white', [0.95, 0.95, 0.94], { roughness: 0.72 }),
      hydrantRed: make('hydrant-red', [0.84, 0.16, 0.14], { roughness: 0.36, metalness: 0.28, reflectivity: 0.34 }),
      graffiti: make('graffiti', [0.85, 0.65, 0.45], { map: 'graffiti', roughness: 0.75 }),
      lamp: make('lamp', [0.98, 0.82, 0.52], { emission: [1.0, 0.74, 0.32], emissiveIntensity: 0.2, aoStrength: 0 }),
      porchLamp: make('porch-lamp', [0.98, 0.86, 0.64], { emission: [1.0, 0.8, 0.44], emissiveIntensity: 0.2, aoStrength: 0 }),
      signalHousing: make('signal-housing', [0.10, 0.11, 0.12], { roughness: 0.55, metalness: 0.3 }),

      // Default shared signal materials (Traffic clones per phase!)
      red: make('signal-red', [1, 0.08, 0.06], { emission: [1, 0.08, 0.06], emissiveIntensity: 1.0, aoStrength: 0 }),
      amber: make('signal-amber', [1, 0.62, 0.04], { emission: [1, 0.62, 0.04], emissiveIntensity: 1.0, aoStrength: 0 }),
      signalGreen: make('signal-green', [0.06, 0.96, 0.24], { emission: [0.06, 0.96, 0.24], emissiveIntensity: 1.0, aoStrength: 0 })
    };

    this._palette = m;
    return m;
  }

  async paletteAsync(yieldFn) {
    if (this._palette) return this._palette;
    const maps = [
      'soil', 'grass', 'asphalt', 'sidewalk',
      'concrete', 'paving', 'polishedConcrete', 'stone',
      'marble', 'ceramic', 'porcelain', 'azulejo',
      'brick', 'wood', 'treatedWood', 'plaster',
      'roof', 'graphite', 'brushedMetal', 'solar',
      'residentialGlass', 'signageAtlas', 'bark', 'foliage',
      'graffiti'
    ];
    for (let i = 0; i < maps.length; i += 4) {
      for (let j = i; j < Math.min(i + 4, maps.length); j++) {
        this.textures.get(maps[j]);
      }
      if (yieldFn) await yieldFn();
    }
    return this.palette();
  }
}
