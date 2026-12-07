import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Reconstructed Split Tailgate Assembly (Upper Liftgate + Lower Drop-Down Bench):
 * Curved outer panels flush with rear quarters, wide chrome LAND CRUISER garnish,
 * inner LED brake & reverse clusters, sculpted roof spoiler, and carpeted lower tailgate bench.
 */
export class TailgateAssembly {
  static build(vehicle, mats, cache) {
    const paint = mats.bodyPaint;
    const chrome = mats.chrome;
    const cladding = mats.claddingBlack;
    const carpet = mats.carpetDark;
    const glass = mats.cabinGlass;

    const upperNode = new VehicleNode('tailgate_upper_hinge');
    upperNode.setPosition(0, 1.825, -2.26);
    vehicle.bodyNode.addChild(upperNode);

    const addUpper = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'primary') =>
      vehicle.createPart({
        name: `tailgate_upper_${key}`,
        parentNode: upperNode,
        geometry: cache.getGeometry(`lc200_tg_up_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod
      });

    // Curved lower sheetmetal panel of upper liftgate (Y_rel: -0.76..-0.38 -> world Y 1.065..1.445)
    addUpper('lower_panel', () => MeshBuilder.curvedPanelShell(12, 6, (u, v) => {
      const xt = 1 - u * 2;
      const x = xt * 0.725;
      const y = -0.76 + v * 0.38;
      const crownZ = -0.025 * (1 - xt * xt) - v * 0.015;
      return [x, y, -0.095 + crownZ];
    }, 0.036, true), paint);

    // Curved tinted upper liftgate glass + side frames flush with D-pillar slope
    addUpper('glass', () => MeshBuilder.curvedPanelShell(10, 5, (u, v) => {
      const xt = 1 - u * 2;
      const x = xt * (0.66 - v * 0.04);
      const y = -0.38 + v * 0.36;
      const z = -0.105 + v * 0.095 - (1 - xt * xt) * 0.022;
      return [x, y, z];
    }, 0.010, true), glass);

    addUpper('frame_left', () => MeshBuilder.box(0.038, 0.19, 0.022), paint, [0.68, -0.20, -0.045], [0.24, 0, 0], 'medium');
    addUpper('frame_right', () => MeshBuilder.box(0.038, 0.19, 0.022), paint, [-0.68, -0.20, -0.045], [0.24, 0, 0], 'medium');

    // Aerodynamic rear roof spoiler + high-mounted LED center brake light
    addUpper('spoiler', () => MeshBuilder.chamferedPrism(0.71, 0.034, 0.115, 0.016), paint, [0, 0.018, -0.075]);
    addUpper('chmsl', () => MeshBuilder.box(0.19, 0.014, 0.014), mats.tailBrakeEmitter, [0, 0.022, -0.185], [0, 0, 0], 'medium');

    // Signature wide chrome LAND CRUISER garnish + rear Toyota emblem
    addUpper('chrome_garnish', () => MeshBuilder.box(0.64, 0.038, 0.016), mats.rearBadge, [0, -0.505, -0.132], [0.04, 0, 0]);
    addUpper('rear_emblem', () => MeshBuilder.torus(0.052, 0.008, 16, 6, 'z'), chrome, [0, -0.425, -0.138], [0, 0, 0], 'detail');

    // Inner tailgate brake + reverse lamp clusters flanking license recess
    for (const side of [-1, 1]) {
      addUpper(`inner_brake_${side}`, () => MeshBuilder.box(0.11, 0.072, 0.018), mats.tailBrakeEmitter, [side * 0.54, -0.575, -0.128], [0.04, 0, 0]);
      addUpper(`inner_rev_${side}`, () => MeshBuilder.box(0.088, 0.038, 0.018), mats.reverseEmitter, [side * 0.54, -0.635, -0.125], [0.04, 0, 0]);
    }
    addUpper('rear_plate', () => MeshBuilder.box(0.18, 0.065, 0.01), cladding, [0, -0.615, -0.13], [0.04, 0, 0], 'detail');
    addUpper('rear_wiper', () => MeshBuilder.box(0.16, 0.012, 0.012), cladding, [-0.10, -0.37, -0.095], [0.24, 0, 0.08], 'detail');

    // 2. Lower Drop-Down Tailgate Hinge
    const lowerNode = new VehicleNode('tailgate_lower_hinge');
    lowerNode.setPosition(0, 0.72, -2.355);
    vehicle.bodyNode.addChild(lowerNode);

    const addLower = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'primary') =>
      vehicle.createPart({
        name: `tailgate_lower_${key}`,
        parentNode: lowerNode,
        geometry: cache.getGeometry(`lc200_tg_low_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod
      });

    addLower('panel', () => MeshBuilder.curvedPanelShell(12, 4, (u, v) => {
      const xt = 1 - u * 2;
      const x = xt * 0.725;
      const y = v * 0.345;
      const z = -0.025 * (1 - xt * xt);
      return [x, y, z];
    }, 0.040, true), paint);
    addLower('inner_carpet', () => MeshBuilder.box(0.68, 0.145, 0.012), carpet, [0, 0.17, 0.042], [0, 0, 0], 'medium');
    addLower('top_cap', () => MeshBuilder.box(0.71, 0.016, 0.048), cladding, [0, 0.342, 0.018], [0, 0, 0], 'medium');

    return {
      upper: {
        id: 'tailgateUpper',
        hingeNode: upperNode,
        closedAngle: 0,
        openAngle: 1.62
      },
      lower: {
        id: 'tailgateLower',
        hingeNode: lowerNode,
        closedAngle: 0,
        openAngle: -1.55
      }
    };
  }
}
