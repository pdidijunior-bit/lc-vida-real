import { Material } from '../../../../core/Material.js';
import { LC200Textures } from '../textures/LC200Textures.js';

export class LC200Materials {
  static buildAll(gl, cache) {
    const tex = LC200Textures.buildAll(gl, cache);

    const get = (key, color, opts) =>
      cache.getMaterial(`lc200_${key}`, () => new Material(color, { name: `lc200_${key}`, ...opts }));

    return {
      // Obsidian Metallic Black SUV clearcoat paint (matching reference SUV)
      bodyPaint: get('bodyPaint', [0.16, 0.17, 0.19], {
        texture: tex.pearlFlake,
        roughness: 0.14,
        metalness: 0.42,
        reflectivity: 0.86,
        normalScale: 0.03,
        variation: 0.012,
        aoStrength: 0.22
      }),
      // Satin charcoal cladding & wheel-arch liner (distinct contrast against gloss black paint)
      claddingBlack: get('claddingBlack', [0.09, 0.095, 0.105], {
        roughness: 0.78,
        metalness: 0.06,
        reflectivity: 0.10,
        variation: 0.02
      }),
      // Dark gunmetal grille & underbody frame steel
      grilleDark: get('grilleDark', [0.14, 0.15, 0.17], {
        roughness: 0.42,
        metalness: 0.58,
        reflectivity: 0.38
      }),
      // Brushed & polished chrome trim (grille bars, emblem, badges, window surround, mirror caps)
      chrome: get('chrome', [0.89, 0.91, 0.94], {
        roughness: 0.09,
        metalness: 0.94,
        reflectivity: 0.94,
        variation: 0.01
      }),
      // Silver alloy wheel machined face & roof rails
      alloyRim: get('alloyRim', [0.82, 0.84, 0.87], {
        roughness: 0.16,
        metalness: 0.88,
        reflectivity: 0.82,
        variation: 0.01
      }),
      alloyInner: get('alloyInner', [0.24, 0.26, 0.29], {
        roughness: 0.35,
        metalness: 0.75,
        reflectivity: 0.45
      }),
      // Tire rubber tread & curved sidewall
      tireTread: get('tireTread', [0.15, 0.16, 0.17], {
        texture: tex.tireTread,
        roughness: 0.86,
        metalness: 0.02,
        reflectivity: 0.06,
        normalScale: 0.45,
        uvScale: [10, 1]
      }),
      tireSidewall: get('tireSidewall', [0.95, 0.95, 0.95], {
        texture: tex.tireSidewall,
        roughness: 0.82,
        metalness: 0.02,
        reflectivity: 0.08,
        normalScale: 0.25
      }),
      // Brake disc rotor & painted red/dark caliper
      brakeRotor: get('brakeRotor', [0.82, 0.84, 0.86], {
        texture: tex.brakeRotor,
        roughness: 0.28,
        metalness: 0.88,
        reflectivity: 0.65
      }),
      brakeCaliper: get('brakeCaliper', [0.64, 0.12, 0.10], {
        roughness: 0.30,
        metalness: 0.48,
        reflectivity: 0.42
      }),
      // Ladder frame & mechanical steel/aluminum
      chassisSteel: get('chassisSteel', [0.14, 0.15, 0.17], {
        roughness: 0.62,
        metalness: 0.60,
        reflectivity: 0.22
      }),
      engineAluminum: get('engineAluminum', [0.68, 0.70, 0.73], {
        roughness: 0.36,
        metalness: 0.82,
        reflectivity: 0.55
      }),
      engineCoverRed: get('engineCoverRed', [0.65, 0.14, 0.12], {
        roughness: 0.42,
        metalness: 0.15,
        reflectivity: 0.25
      }),
      suspensionSpring: get('suspensionSpring', [0.15, 0.36, 0.66], {
        roughness: 0.38,
        metalness: 0.45,
        reflectivity: 0.35
      }),
      rubberHose: get('rubberHose', [0.10, 0.10, 0.11], {
        roughness: 0.78,
        metalness: 0.04
      }),
      // Cabin interior materials (Full Premium Luxury Trim)
      dashDark: get('dashDark', [0.12, 0.125, 0.135], {
        roughness: 0.58,
        metalness: 0.06,
        reflectivity: 0.15
      }),
      seatLeather: get('seatLeather', [0.82, 0.62, 0.46], {
        texture: tex.leather,
        roughness: 0.48,
        metalness: 0.04,
        reflectivity: 0.20,
        normalScale: 0.20,
        uvScale: 3
      }),
      carpetDark: get('carpetDark', [0.14, 0.145, 0.155], {
        roughness: 0.94,
        metalness: 0.0,
        reflectivity: 0.02
      }),
      headlinerLight: get('headlinerLight', [0.76, 0.74, 0.70], {
        roughness: 0.88,
        metalness: 0.0
      }),
      woodTrim: get('woodTrim', [0.92, 0.84, 0.76], {
        texture: tex.woodTrim,
        roughness: 0.16,
        metalness: 0.08,
        reflectivity: 0.60
      }),
      clusterDial: new Material([0.95, 0.97, 1.0], {
        name: 'lc200_cluster_dial',
        texture: tex.clusterDial,
        roughness: 0.30,
        emission: [0.55, 0.75, 1.0],
        emissiveIntensity: 0.06
      }),
      infotainment: new Material([0.95, 0.97, 1.0], {
        name: 'lc200_infotainment',
        texture: tex.infotainment,
        roughness: 0.22,
        emission: [0.35, 0.55, 0.85],
        emissiveIntensity: 0.04
      }),
      rearBadge: get('rearBadge', [0.95, 0.95, 0.95], {
        texture: tex.rearBadge,
        roughness: 0.18,
        metalness: 0.78,
        reflectivity: 0.68
      }),
      // Transparent tinted automotive safety glass (visibility into cabin intact!)
      cabinGlass: get('cabinGlass', [0.09, 0.13, 0.16], {
        opacity: 0.34,
        roughness: 0.05,
        metalness: 0.12,
        reflectivity: 0.88,
        variation: 0.0
      }),
      headlightLens: get('headlightLens', [0.90, 0.95, 1.0], {
        opacity: 0.30,
        roughness: 0.05,
        metalness: 0.12,
        reflectivity: 0.88,
        variation: 0.0
      }),
      // Mutable emissive lamp materials (per-instance cloned so multiple vehicles don't cross-illuminate)
      headlightEmitter: new Material([0.92, 0.96, 1.0], {
        name: 'lc200_headlight_emitter',
        roughness: 0.12,
        emission: [0.95, 0.97, 1.0],
        emissiveIntensity: 0.35
      }),
      drlEmitter: new Material([0.96, 0.98, 1.0], {
        name: 'lc200_drl_emitter',
        roughness: 0.12,
        emission: [0.95, 0.98, 1.0],
        emissiveIntensity: 0.9
      }),
      tailBrakeEmitter: new Material([0.55, 0.05, 0.05], {
        name: 'lc200_tail_brake_emitter',
        roughness: 0.22,
        reflectivity: 0.45,
        emission: [0.95, 0.08, 0.06],
        emissiveIntensity: 0.15
      }),
      reverseEmitter: new Material([0.85, 0.88, 0.90], {
        name: 'lc200_reverse_emitter',
        roughness: 0.2,
        emission: [1.0, 0.98, 0.92],
        emissiveIntensity: 0.0
      }),
      indicatorLeftEmitter: new Material([0.75, 0.42, 0.06], {
        name: 'lc200_indicator_left',
        roughness: 0.24,
        emission: [1.0, 0.58, 0.05],
        emissiveIntensity: 0.0
      }),
      indicatorRightEmitter: new Material([0.75, 0.42, 0.06], {
        name: 'lc200_indicator_right',
        roughness: 0.24,
        emission: [1.0, 0.58, 0.05],
        emissiveIntensity: 0.0
      }),
      needleWhite: get('needleWhite', [0.96, 0.24, 0.18], {
        roughness: 0.2,
        emission: [1.0, 0.25, 0.18],
        emissiveIntensity: 0.6
      }),
      anniversaryCrimson: get('anniversaryCrimson', [0.76, 0.12, 0.16], {
        roughness: 0.22,
        metalness: 0.55,
        reflectivity: 0.68
      }),
      anniversaryBronze: get('anniversaryBronze', [0.80, 0.60, 0.34], {
        roughness: 0.20,
        metalness: 0.85,
        reflectivity: 0.78
      })
    };
  }
}
