import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Full-Premium Curvilinear Flagship SUV Dashboard Assembly:
 * - Raised soft-touch wrap-around upper dash pad + stitched driver instrument binnacle (+0.46)
 * - Stitched leather lower bolster & passenger glovebox fascia
 * - Wide 12.3" widescreen floating infotainment display, brushed aluminum center stack & 4 HVAC vents
 * - Illuminated Push-Start Engine Ignition button beside driver binnacle
 */
export class Dashboard {
  static build(vehicle, mats, cache) {
    const dash = mats.dashDark;
    const leather = mats.seatLeather;
    const wood = mats.woodTrim;
    const silver = mats.alloyRim;
    const chrome = mats.chrome;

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

    // Sculpted curved upper dash pad wrapping smoothly toward front doors (Y: 1.15..1.35)
    add('upper_pad', () => MeshBuilder.loftLoops([
      [[-0.86, 1.14, 0.60], [0.86, 1.14, 0.60], [0.86, 1.30, 0.64], [-0.86, 1.30, 0.64]],
      [[-0.87, 1.15, 0.76], [0.87, 1.15, 0.76], [0.87, 1.33, 0.78], [-0.87, 1.33, 0.78]],
      [[-0.87, 1.17, 0.92], [0.87, 1.17, 0.92], [0.87, 1.35, 0.92], [-0.87, 1.35, 0.92]]
    ], true, true, true), dash);

    // Lower knee bolster & stitched leather passenger glovebox fascia
    add('lower_bolster', () => MeshBuilder.chamferedPrism(0.84, 0.12, 0.12, 0.028), leather, [0, 1.04, 0.76]);
    add('glovebox_door', () => MeshBuilder.chamferedPrism(0.27, 0.090, 0.02, 0.008), leather, [-0.45, 1.04, 0.635], [0, 0, 0], 'detail', 3600);

    // Contoured driver instrument cluster binnacle hood (+X = +0.46)
    add('cluster_hood', () => MeshBuilder.chamferedPrism(0.22, 0.082, 0.11, 0.030), dash, [0.46, 1.31, 0.68]);

    // Horizontal burl walnut & satin silver trim inlays across full dashboard span
    add('wood_bar', () => MeshBuilder.box(0.82, 0.020, 0.018), wood, [0, 1.145, 0.615], [0, 0, 0], 'detail', 3600);
    add('center_stack_bezel', () => MeshBuilder.chamferedPrism(0.185, 0.22, 0.048, 0.018), silver, [0, 1.07, 0.605]);

    // Luxury 12.3" floating widescreen infotainment display + outer frame
    add('screen_frame', () => MeshBuilder.chamferedPrism(0.160, 0.092, 0.012, 0.008), dash, [0, 1.24, 0.602], [-0.14, 0, 0], 'medium', 4900);
    add('screen', () => MeshBuilder.box(0.148, 0.082, 0.008), mats.infotainment, [0, 1.24, 0.594], [-0.14, 0, 0], 'medium', 4900);

    // Illuminated Push-Start Engine Ignition Button beside driver binnacle
    add('start_btn_bezel', () => MeshBuilder.cylinder('z', 0.022, 0.022, 0.012, 16), chrome, [0.23, 1.155, 0.598], [0, 0, 0], 'detail', 1600);
    add('start_btn_face', () => MeshBuilder.cylinder('z', 0.016, 0.016, 0.014, 16), mats.engineCoverRed ?? mats.drlEmitter, [0.23, 1.155, 0.594], [0, 0, 0], 'detail', 1600);

    // Dual center + outer HVAC air vents with chrome toggles
    for (const [vx, vy] of [[0.73, 1.18], [0.15, 1.11], [-0.15, 1.11], [-0.73, 1.18]]) {
      add(`vent_${vx}`, () => MeshBuilder.box(0.046, 0.048, 0.015), mats.claddingBlack, [vx, vy, 0.592], [0, 0, 0], 'detail', 2500);
    }

    // Center auto-dimming rearview mirror mounted high on windshield header
    add('rearview_mirror', () => MeshBuilder.chamferedPrism(0.112, 0.030, 0.018, 0.006), mats.claddingBlack, [0, 1.84, 0.54], [0.06, 0, 0], 'detail', 3600);
  }
}
