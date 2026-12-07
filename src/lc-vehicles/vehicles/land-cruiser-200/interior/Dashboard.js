import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Reconstructed Curvilinear LC200 VX-R Dashboard Assembly:
 * - Sculpted soft-touch wrap-around upper dash cowl + driver instrument binnacle
 * - Stitched saddle-leather lower knee bolster & glovebox
 * - Burl walnut & brushed aluminum center stack + 9" infotainment map display + 4 HVAC vents
 */
export class Dashboard {
  static build(vehicle, mats, cache) {
    const dash = mats.dashDark;
    const leather = mats.seatLeather;
    const wood = mats.woodTrim;
    const silver = mats.alloyRim;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'medium', maxDistSq = 0) =>
      vehicle.createPart({
        name: `dash_${key}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry(`lc200_dash_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod,
        maxDistSq
      });

    // Sculpted curved upper dash pad wrapping smoothly toward door cards
    add('upper_pad', () => MeshBuilder.loftLoops([
      [[-0.81, 1.03, 0.61], [0.81, 1.03, 0.61], [0.81, 1.19, 0.64], [-0.81, 1.19, 0.64]],
      [[-0.82, 1.04, 0.76], [0.82, 1.04, 0.76], [0.82, 1.22, 0.78], [-0.82, 1.22, 0.78]],
      [[-0.82, 1.06, 0.91], [0.82, 1.06, 0.91], [0.82, 1.23, 0.91], [-0.82, 1.23, 0.91]]
    ], true, true, true), dash);

    // Lower knee bolster & passenger glovebox fascia
    add('lower_bolster', () => MeshBuilder.chamferedPrism(0.79, 0.11, 0.11, 0.028), leather, [0, 0.94, 0.76]);
    add('glovebox_door', () => MeshBuilder.chamferedPrism(0.25, 0.085, 0.02, 0.008), leather, [-0.42, 0.94, 0.64], [0, 0, 0], 'detail', 3600);

    // Contoured driver instrument cluster binnacle hood (+X = +0.43)
    add('cluster_hood', () => MeshBuilder.chamferedPrism(0.21, 0.075, 0.10, 0.028), dash, [0.43, 1.19, 0.68]);

    // Horizontal burl walnut & satin silver trim inlays
    add('wood_bar', () => MeshBuilder.box(0.76, 0.018, 0.018), wood, [0, 1.04, 0.62], [0, 0, 0], 'detail', 3600);
    add('center_stack_bezel', () => MeshBuilder.chamferedPrism(0.165, 0.21, 0.045, 0.018), silver, [0, 0.99, 0.61]);

    // Center 9" infotainment touchscreen
    add('screen', () => MeshBuilder.box(0.115, 0.072, 0.008), mats.infotainment, [0, 1.08, 0.585], [-0.14, 0, 0], 'medium', 4900);

    // 4 HVAC air vents
    for (const [vx, vy] of [[0.69, 1.06], [0.16, 1.08], [-0.16, 1.08], [-0.69, 1.06]]) {
      add(`vent_${vx}`, () => MeshBuilder.box(0.042, 0.045, 0.015), mats.claddingBlack, [vx, vy, 0.595], [0, 0, 0], 'detail', 2500);
    }

    // Center rearview mirror mounted to windshield header
    add('rearview_mirror', () => MeshBuilder.chamferedPrism(0.105, 0.028, 0.016, 0.006), mats.claddingBlack, [0, 1.72, 0.54], [0.06, 0, 0], 'detail', 3600);
  }
}
