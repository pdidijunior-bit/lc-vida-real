import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Wide LC200 Center Console:
 * - Sculpted floor tunnel console, burl wood top plate, cupholders, 4WD selector dial
 * - Padded leather center armrest cooler box lid
 * - Animated gated 8AT Gear Shifter moving smoothly across P / R / N / D / S positions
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

    // Main center console structural body (Z: -0.24..+0.62, Y: 0.48..0.82)
    add('base', () => MeshBuilder.chamferedPrism(0.18, 0.16, 0.42, 0.025), dash, [0, 0.64, 0.20]);
    // Burl wood console top bezel
    add('wood_top', () => MeshBuilder.chamferedPrism(0.16, 0.012, 0.26, 0.008), wood, [0, 0.805, 0.30], [0, 0, 0], 'detail', 3600);
    // Padded leather center armrest cooler box lid
    add('armrest', () => MeshBuilder.chamferedPrism(0.17, 0.042, 0.21, 0.02), leather, [0, 0.84, -0.03]);
    // Chrome cupholder rings & Crawl Control / 4WD rotary dial
    add('cup_ring_1', () => MeshBuilder.torus(0.036, 0.005, 14, 6, 'y'), silver, [-0.07, 0.818, 0.22], [0, 0, 0], 'detail', 1600);
    add('cup_ring_2', () => MeshBuilder.torus(0.036, 0.005, 14, 6, 'y'), silver, [-0.07, 0.818, 0.31], [0, 0, 0], 'detail', 1600);
    add('dial_4wd', () => MeshBuilder.cylinder('y', 0.024, 0.022, 0.022, 14), silver, [-0.055, 0.82, 0.44], [0, 0, 0], 'detail', 1600);

    // Gated Shifter Lever Pivot (+X driver side of console)
    const shifterNode = new VehicleNode('gear_shifter_pivot');
    shifterNode.setPosition(0.07, 0.79, 0.34);
    vehicle.bodyNode.addChild(shifterNode);

    vehicle.createPart({
      name: 'shifter_stalk',
      parentNode: shifterNode,
      geometry: cache.getGeometry('lc200_shifter_stalk', () => MeshBuilder.cylinder('y', 0.008, 0.008, 0.12, 10, true, [0, 0.06, 0])),
      material: mats.chrome,
      lod: 'detail',
      maxDistSq: 2500
    });
    vehicle.createPart({
      name: 'shifter_knob',
      parentNode: shifterNode,
      geometry: cache.getGeometry('lc200_shifter_knob', () => MeshBuilder.chamferedPrism(0.024, 0.030, 0.026, 0.01)),
      material: leather,
      position: [0, 0.125, 0],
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
