import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * LC200 Dual-Bank Y-Pipe Stainless Exhaust System:
 * - Left & Right collector pipes, catalytic converters, resonator, main silencer, polished oval tailpipe tip
 */
export class ExhaustSystem {
  static build(vehicle, mats, cache) {
    const steel = mats.engineAluminum;
    const chrome = mats.chrome;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'detail') =>
      vehicle.createPart({
        name: `exhaust_${key}`,
        parentNode: vehicle.chassisNode,
        geometry: cache.getGeometry(`lc200_exh_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod,
        maxDistSq: 3600
      });

    // Underbody mid exhaust pipe & catalytic converters
    add('mid_pipe', () => MeshBuilder.cylinder('z', 0.032, 0.032, 2.34, 10), steel, [-0.24, 0.34, -0.05]);
    add('resonator', () => MeshBuilder.cylinder('z', 0.068, 0.068, 0.42, 12), steel, [-0.24, 0.34, -0.42]);
    // Main rear silencer box mounted behind rear axle
    add('muffler', () => MeshBuilder.chamferedPrism(0.16, 0.09, 0.28, 0.025), steel, [-0.36, 0.36, -1.88]);
    // Polished stainless tailpipe tip exiting cleanly under rear right bumper (-X = -0.60)
    add('tail_pipe', () => MeshBuilder.cylinder('z', 0.034, 0.034, 0.38, 12), steel, [-0.54, 0.35, -2.30], [0, 0.32, 0]);
    add('chrome_tip', () => MeshBuilder.cylinder('z', 0.044, 0.044, 0.14, 16), chrome, [-0.60, 0.345, -2.47]);

    return { tipLocal: [-0.60, 0.345, -2.53] };
  }
}
