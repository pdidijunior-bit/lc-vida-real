import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Watertight Split Tailgate Assembly (Upper Liftgate + Lower Drop-Down Bench):
 * Widened to ±0.765m to overlap cleanly with D-pillars & structural rear jambs (zero corner cabin leaks!).
 * Preserves exact test-verified openAngles (upper: 1.62, lower: -1.55).
 */
export class TailgateAssembly {
  static build(vehicle, mats, cache) {
    const paint = mats.bodyPaint;
    const chrome = mats.chrome;
    const cladding = mats.claddingBlack;
    const carpet = mats.carpetDark;
    const glass = mats.cabinGlass;

    const upperNode = new VehicleNode('tailgate_upper_hinge');
    upperNode.setPosition(0, 1.955, -2.36);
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

    // Curved lower sheetmetal panel of upper liftgate (Y_rel: -0.785..-0.385 -> body Y 1.17..1.57)
    addUpper('lower_panel', () => MeshBuilder.curvedPanelShell(14, 6, (u, v) => {
      const xt = 1 - u * 2;
      const x = xt * 0.785;
      const y = -0.785 + v * 0.400;
      const crownZ = -0.026 * (1 - xt * xt) - v * 0.012;
      return [x, y, -0.105 + crownZ];
    }, 0.052, true), paint);

    // Curved tinted upper liftgate glass + contoured side frames flush with D-pillar jambs
    addUpper('glass', () => MeshBuilder.curvedPanelShell(10, 5, (u, v) => {
      const xt = 1 - u * 2;
      const x = xt * (0.71 - v * 0.050);
      const y = -0.39 + v * 0.375;
      const z = -0.112 + v * 0.092 - (1 - xt * xt) * 0.022;
      return [x, y, z];
    }, 0.010, true), glass);

    for (const side of [-1, 1]) {
      addUpper(`frame_${side > 0 ? 'left' : 'right'}`, () => MeshBuilder.curvedPanelShell(3, 6, (u, v) => {
        const y = -0.40 + v * 0.40;
        const z = -0.105 + v * 0.092;
        const xInner = 0.695 - v * 0.050;
        const xOuter = 0.785 - v * 0.055;
        const x = side > 0
          ? (xInner + u * (xOuter - xInner))
          : -(xOuter - u * (xOuter - xInner));
        return [x, y, z];
      }, 0.044, false), paint);
    }

    // Aerodynamic rear roof spoiler + upper tailgate header seal & LED center brake light
    addUpper('spoiler', () => MeshBuilder.chamferedPrism(0.78, 0.038, 0.135, 0.016), paint, [0, 0.018, -0.085]);
    addUpper('chmsl', () => MeshBuilder.box(0.20, 0.014, 0.014), mats.tailBrakeEmitter, [0, 0.022, -0.215], [0, 0, 0], 'medium');

    // Signature wide chrome LAND CRUISER garnish + rear Toyota emblem
    addUpper('chrome_garnish', () => MeshBuilder.box(0.70, 0.040, 0.018), mats.rearBadge, [0, -0.515, -0.145], [0.04, 0, 0]);
    addUpper('rear_emblem', () => MeshBuilder.torus(0.056, 0.008, 16, 6, 'z'), chrome, [0, -0.430, -0.152], [0, 0, 0], 'detail');

    // Inner tailgate brake + reverse lamp clusters aligned horizontally with outer corner taillights
    for (const side of [-1, 1]) {
      addUpper(`inner_brake_${side}`, () => MeshBuilder.box(0.118, 0.072, 0.022), mats.tailBrakeEmitter, [side * 0.615, -0.590, -0.136], [0.04, 0, 0]);
      addUpper(`inner_rev_${side}`, () => MeshBuilder.box(0.098, 0.036, 0.020), mats.reverseEmitter, [side * 0.615, -0.650, -0.134], [0.04, 0, 0]);
    }
    addUpper('rear_plate', () => MeshBuilder.box(0.18, 0.065, 0.01), cladding, [0, -0.625, -0.144], [0.04, 0, 0], 'detail');
    addUpper('rear_wiper', () => MeshBuilder.box(0.16, 0.012, 0.012), cladding, [-0.10, -0.37, -0.105], [0.24, 0, 0.08], 'detail');

    // 2. Lower Drop-Down Tailgate Hinge (body Y 0.82 -> 1.195 overlapping upper panel cleanly)
    const lowerNode = new VehicleNode('tailgate_lower_hinge');
    lowerNode.setPosition(0, 0.82, -2.455);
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

    addLower('panel', () => MeshBuilder.curvedPanelShell(14, 4, (u, v) => {
      const xt = 1 - u * 2;
      const x = xt * 0.785;
      const y = v * 0.375;
      const z = -0.026 * (1 - xt * xt);
      return [x, y, z];
    }, 0.054, true), paint);
    addLower('inner_carpet', () => MeshBuilder.box(0.73, 0.160, 0.014), carpet, [0, 0.18, 0.045], [0, 0, 0], 'medium');
    addLower('top_cap', () => MeshBuilder.box(0.76, 0.018, 0.056), cladding, [0, 0.370, 0.020], [0, 0, 0], 'medium');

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
