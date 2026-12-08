import { Material } from '../../../../core/Material.js';
import { LC200Textures } from '../textures/LC200Textures.js';

export class LC200Materials {
  static buildAll(gl, cache) {
    const tex = LC200Textures.buildAll(gl, cache);

    const get = (key, color, opts) =>
      cache.getMaterial(`lc200_${key}`, () => new Material(color, { name: `lc200_${key}`, ...opts }));

    return {
      // Blizzard Pearl metallic SUV clearcoat paint
      bodyPaint: get('bodyPaint', [0.94, 0.94, 0.91], {
        texture: tex.pearlFlake,
        roughness: 0.18,
        metalness: 0.28,
        reflectivity: 0.72,
        normalScale: 0.04,
        variation: 0.015,
        aoStrength: 0.25
      }),
      // Satin black lower bumper cladding & wheel-arch liner
      claddingBlack: get('claddingBlack', [0.11, 0.12, 0.13], {
        roughness: 0.72,
        metalness: 0.05,
        reflectivity: 0.12,
        variation: 0.02
      }),
      // Dark gunmetal grille & underbody frame steel
      grilleDark: get('grilleDark', [0.16, 0.17, 0.19], {
        roughness: 0.42,
        metalness: 0.55,
        reflectivity: 0.35
      }),
      // Brushed & polished chrome trim (grille bars, emblem, badges, window beltline, exhaust tip)
      chrome: get('chrome', [0.88, 0.90, 0.93], {
        roughness: 0.10,
        metalness: 0.92,
        reflectivity: 0.92,
        variation: 0.01
      }),
      // Silver alloy wheel machined face & roof rails
      alloyRim: get('alloyRim', [0.80, 0.82, 0.85], {
        roughness: 0.18,
        metalness: 0.86,
        reflectivity: 0.78,
        variation: 0.01
      }),
      alloyInner: get('alloyInner', [0.28, 0.30, 0.33], {
        roughness: 0.35,
        metalness: 0.75,
        reflectivity: 0.45
      }),
      // Tire rubber tread & curved sidewall
      tireTread: get('tireTread', [0.16, 0.17, 0.18], {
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
      brakeCaliper: get('brakeCaliper', [0.58, 0.12, 0.10], {
        roughness: 0.34,
        metalness: 0.45,
        reflectivity: 0.38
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
      // Cabin interior materials
      dashDark: get('dashDark', [0.14, 0.14, 0.15], {
        roughness: 0.68,
        metalness: 0.05,
        reflectivity: 0.12
      }),
      seatLeather: get('seatLeather', [0.76, 0.60, 0.48], {
        texture: tex.leather,
        roughness: 0.52,
        metalness: 0.04,
        reflectivity: 0.18,
        normalScale: 0.18,
        uvScale: 3
      }),
      carpetDark: get('carpetDark', [0.16, 0.16, 0.17], {
        roughness: 0.94,
        metalness: 0.0,
        reflectivity: 0.02
      }),
      headlinerLight: get('headlinerLight', [0.80, 0.79, 0.76], {
        roughness: 0.88,
        metalness: 0.0
      }),
      woodTrim: get('woodTrim', [0.92, 0.85, 0.78], {
        texture: tex.woodTrim,
        roughness: 0.18,
        metalness: 0.08,
        reflectivity: 0.55
      }),
      clusterDial: get('clusterDial', [0.95, 0.97, 1.0], {
        texture: tex.clusterDial,
        roughness: 0.35,
        emission: [0.55, 0.75, 1.0],
        emissiveIntensity: 0.35
      }),
      infotainment: get('infotainment', [0.95, 0.97, 1.0], {
        texture: tex.infotainment,
        roughness: 0.25,
        emission: [0.35, 0.55, 0.85],
        emissiveIntensity: 0.32
      }),
      rearBadge: get('rearBadge', [0.95, 0.95, 0.95], {
        texture: tex.rearBadge,
        roughness: 0.2,
        metalness: 0.75,
        reflectivity: 0.65
      }),
      // Transparent tinted automotive safety glass (visibility into cabin intact!)
      cabinGlass: get('cabinGlass', [0.10, 0.15, 0.18], {
        opacity: 0.32,
        roughness: 0.06,
        metalness: 0.10,
        reflectivity: 0.85,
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
