import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Reconstructed LC200 Cabin Interior Structure:
 * - Full-width floor pan, drivetrain tunnel, rear cargo bay sidewalls & wheelhouse trims
 * - Contoured headliner dome beneath roof panel + dual visors
 * - Accelerator, brake & footrest pedals in driver footwell
 */
export class CabinStructure {
  static build(vehicle, mats, cache) {
    const carpet = mats.carpetDark;
    const headliner = mats.headlinerLight;
    const dash = mats.dashDark;
    const silver = mats.alloyRim;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'medium', maxDistSq = 0) =>
      vehicle.createPart({
        name: `cabin_${key}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry(`lc200_cabin_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod,
        maxDistSq
      });

    // Main passenger floor pan & central drivetrain tunnel (top Y = 0.48)
    add('floor_pan', () => MeshBuilder.box(0.86, 0.025, 1.04), carpet, [0, 0.455, -0.08]);
    add('tunnel', () => MeshBuilder.chamferedPrism(0.15, 0.09, 0.92, 0.03), carpet, [0, 0.54, 0.02]);

    // Contoured interior headliner dome
    add('headliner', () => MeshBuilder.curvedPanelShell(10, 8, (u, v) => {
      const xt = 1 - u * 2;
      const z = -2.20 + v * 2.66;
      const x = xt * 0.72;
      const y = 1.818 + (1 - xt * xt) * 0.028;
      return [x, y, z];
    }, 0.015, true), headliner);

    // Rear cargo bay side panels + interior wheelhouse trim humps (visible when split tailgate opens)
    for (const side of [-1, 1]) {
      add(`cargo_wall_${side}`, () => MeshBuilder.box(0.032, 0.24, 0.58), dash, [side * 0.78, 0.95, -1.68]);
      add(`cargo_arch_trim_${side}`, () => MeshBuilder.chamferedPrism(0.09, 0.11, 0.26, 0.03), dash, [side * 0.70, 0.79, -1.425]);
      add(`sun_visor_${side}`, () => MeshBuilder.chamferedPrism(0.18, 0.055, 0.01, 0.005), headliner, [side * 0.36, 1.76, 0.54], [0.42, 0, 0], 'detail', 2500);
    }

    // Driver Footwell Pedals (LHD +X = +0.43)
    add('pedal_gas', () => MeshBuilder.box(0.025, 0.065, 0.010), silver, [0.34, 0.63, 0.80], [-0.45, 0, 0], 'detail', 1600);
    add('pedal_brake', () => MeshBuilder.box(0.048, 0.036, 0.012), mats.claddingBlack, [0.45, 0.65, 0.78], [-0.38, 0, 0], 'detail', 1600);
    add('pedal_dead', () => MeshBuilder.box(0.034, 0.075, 0.012), mats.claddingBlack, [0.58, 0.62, 0.82], [-0.55, 0, 0], 'detail', 1600);
  }
}
