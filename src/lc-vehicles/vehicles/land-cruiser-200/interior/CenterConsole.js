import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Full-Premium Raised SUV Center Console:
 * - Sculpted wide console housing (Y: 0.58..0.93m) with burl walnut & satin-chrome top plate
 * - Quilted split-lid leather center cooler box armrest (Y = 0.96m)
 * - Twin chrome cupholders, Crawl Control / 4WD / Drive Mode dials & rear-passenger climate console
 * - Animated gated 8AT Gear Shifter moving smoothly across P / R / N / D / S / M positions
 */
export class CenterConsole {
  static build(vehicle, mats, cache) {
    const dash = mats.dashDark;
    const leather = mats.seatLeather;
    const wood = mats.woodTrim;
    const silver = mats.alloyRim;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'medium', maxDistSq = 0) =>
      vehicle.createPart({
        name: `console_${key}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry(`lc200_console_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod,
        maxDistSq
      });

    // Main wide center console structural body (Z: -0.26..+0.64, Y: 0.58..0.92)
    add('base', () => MeshBuilder.chamferedPrism(0.195, 0.175, 0.44, 0.025), dash, [0, 0.745, 0.19]);
    // Burl wood console top bezel
    add('wood_top', () => MeshBuilder.chamferedPrism(0.175, 0.012, 0.28, 0.008), wood, [0, 0.925, 0.30], [0, 0, 0], 'detail', 3600);
    // Padded quilted leather center armrest cooler box lid
    add('armrest', () => MeshBuilder.chamferedPrism(0.185, 0.044, 0.22, 0.022), leather, [0, 0.965, -0.04]);
    // Chrome cupholder rings & Crawl Control / 4WD / Drive Mode rotary dials
    add('cup_ring_1', () => MeshBuilder.torus(0.036, 0.005, 14, 6, 'y'), silver, [-0.075, 0.938, 0.22], [0, 0, 0], 'detail', 1600);
    add('cup_ring_2', () => MeshBuilder.torus(0.036, 0.005, 14, 6, 'y'), silver, [-0.075, 0.938, 0.31], [0, 0, 0], 'detail', 1600);
    add('dial_4wd', () => MeshBuilder.cylinder('y', 0.026, 0.024, 0.024, 16), silver, [-0.058, 0.942, 0.45], [0, 0, 0], 'detail', 1600);
    add('dial_mode', () => MeshBuilder.cylinder('y', 0.020, 0.018, 0.020, 14), silver, [0.068, 0.940, 0.48], [0, 0, 0], 'detail', 1600);
    // Rear passenger HVAC vents & climate panel on back of center console
    add('rear_hvac', () => MeshBuilder.chamferedPrism(0.14, 0.11, 0.014, 0.006), silver, [0, 0.80, -0.255], [0, 0, 0], 'detail', 2500);

    // Gated Shifter Lever Pivot (+X driver side of console)
    const shifterNode = new VehicleNode('gear_shifter_pivot');
    shifterNode.setPosition(0.075, 0.91, 0.34);
    vehicle.bodyNode.addChild(shifterNode);

    vehicle.createPart({
      name: 'shifter_stalk',
      parentNode: shifterNode,
      geometry: cache.getGeometry('lc200_shifter_stalk', () => MeshBuilder.cylinder('y', 0.009, 0.009, 0.125, 10, true, [0, 0.06, 0])),
      material: mats.chrome,
      lod: 'detail',
      maxDistSq: 2500
    });
    vehicle.createPart({
      name: 'shifter_knob',
      parentNode: shifterNode,
      geometry: cache.getGeometry('lc200_shifter_knob', () => MeshBuilder.chamferedPrism(0.026, 0.032, 0.028, 0.01)),
      material: leather,
      position: [0, 0.13, 0],
      lod: 'detail',
      maxDistSq: 2500
    });

    const GEAR_ANGLES = { P: 0.24, R: 0.10, N: 0.0, D: -0.14, S: -0.24, M: -0.18 };
    let currentPitch = GEAR_ANGLES.P;

    return {
      update(gearMode, dt = 0.016) {
        const target = GEAR_ANGLES[gearMode] ?? GEAR_ANGLES.D;
        currentPitch += (target - currentPitch) * Math.min(1, dt * 14);
        shifterNode.setRotation(currentPitch, 0, 0);
      }
    };
  }
}
