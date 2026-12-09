import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Full-Premium Tall SUV Cabin Interior Structure:
 * - Raised floor pan (top Y = 0.57m), drivetrain tunnel & brushed aluminum door-sill scuff plates
 * - Contoured acoustic headliner dome (Y = 1.94..1.97m) & dual sun visors
 * - Interior soft-touch A/B/C/D pillar trim caps sealing all cabin corners
 * - Raised rear cargo bay sidewalls, wheelhouse trims & footwell pedals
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

    // Main passenger floor pan & central drivetrain tunnel (top Y = 0.57)
    add('floor_pan', () => MeshBuilder.box(0.90, 0.025, 1.06), carpet, [0, 0.545, -0.06]);
    add('tunnel', () => MeshBuilder.chamferedPrism(0.16, 0.095, 0.94, 0.03), carpet, [0, 0.635, 0.04]);

    // Contoured interior headliner dome tucked neatly beneath roof skin
    add('headliner', () => MeshBuilder.curvedPanelShell(10, 8, (u, v) => {
      const xt = 1 - u * 2;
      const z = -2.26 + v * 2.72;
      const x = xt * 0.75;
      const y = 1.942 + (1 - xt * xt) * 0.030;
      return [x, y, z];
    }, 0.015, true), headliner);

    for (const side of [-1, 1]) {
      // Brushed aluminum VX-R illuminated door sill scuff plates (front & rear thresholds)
      add(`scuff_front_${side}`, () => MeshBuilder.box(0.055, 0.008, 0.36), silver, [side * 0.89, 0.556, 0.44], [0, 0, 0], 'detail', 2500);
      add(`scuff_rear_${side}`, () => MeshBuilder.box(0.055, 0.008, 0.32), silver, [side * 0.89, 0.556, -0.46], [0, 0, 0], 'detail', 2500);

      // Soft-touch interior B/D pillar trim caps tucked strictly inboard of dark pillars
      add(`trim_b_${side}`, () => MeshBuilder.chamferedPrism(0.020, 0.28, 0.038, 0.008), dash, [side * 0.83, 1.65, -0.01], [0, 0, side * 0.14], 'detail', 2500);
      add(`trim_d_${side}`, () => MeshBuilder.chamferedPrism(0.022, 0.28, 0.075, 0.008), dash, [side * 0.80, 1.65, -2.14], [-0.12, 0, side * 0.14], 'detail', 2500);

      // Rear cargo bay side panels + interior wheelhouse trim humps (aligned with raised floor)
      add(`cargo_wall_${side}`, () => MeshBuilder.box(0.036, 0.27, 0.62), dash, [side * 0.81, 1.06, -1.72]);
      add(`cargo_arch_trim_${side}`, () => MeshBuilder.chamferedPrism(0.10, 0.12, 0.28, 0.03), dash, [side * 0.73, 0.89, -1.425]);
      add(`sun_visor_${side}`, () => MeshBuilder.chamferedPrism(0.19, 0.052, 0.010, 0.005), dash, [side * 0.38, 1.90, 0.49], [-0.28, 0, 0], 'detail', 2500);
    }

    // Driver Footwell Pedals aligned to LHD driver (+X = +0.46)
    add('pedal_gas', () => MeshBuilder.box(0.026, 0.070, 0.012), silver, [0.37, 0.72, 0.80], [-0.45, 0, 0], 'detail', 1600);
    add('pedal_brake', () => MeshBuilder.box(0.050, 0.038, 0.014), mats.claddingBlack, [0.48, 0.74, 0.78], [-0.38, 0, 0], 'detail', 1600);
    add('pedal_dead', () => MeshBuilder.box(0.036, 0.078, 0.012), mats.claddingBlack, [0.61, 0.71, 0.82], [-0.55, 0, 0], 'detail', 1600);
  }
}
