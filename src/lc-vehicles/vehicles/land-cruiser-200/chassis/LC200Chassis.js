import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Heavy-duty ladder frame chassis, crossmembers, underbody skid plates,
 * fuel tank, spare wheel under-mount, and recovery tow hooks.
 */
export class LC200Chassis {
  static build(vehicle, mats, cache) {
    const steel = mats.chassisSteel;
    const alu = mats.engineAluminum;
    const black = mats.claddingBlack;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'medium') => {
      vehicle.createPart({
        name: `chassis_${key}`,
        parentNode: vehicle.chassisNode,
        geometry: cache.getGeometry(`lc200_chassis_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod
      });
    };

    // Main twin longitudinal box-section ladder rails (spanning -2.28 to +2.28 Z)
    for (const side of [-1, 1]) {
      const rx = side * 0.43;
      add(`rail_${side}`, () => MeshBuilder.box(0.052, 0.075, 2.22), steel, [rx, 0.34, 0.0]);
      // Front kick-up frame rail section around front suspension
      add(`rail_front_${side}`, () => MeshBuilder.box(0.052, 0.068, 0.56), steel, [rx, 0.41, 1.55], [-0.14, 0, 0]);
      // Rear kick-up over rear live axle
      add(`rail_rear_${side}`, () => MeshBuilder.box(0.052, 0.068, 0.62), steel, [rx, 0.42, -1.55], [0.12, 0, 0]);
    }

    // 6 structural crossmembers linking left & right frame rails
    for (const [cz, hy, hz] of [
      [2.16, 0.055, 0.055],
      [1.42, 0.06, 0.065],
      [0.62, 0.055, 0.055],
      [-0.28, 0.05, 0.055],
      [-1.08, 0.055, 0.055],
      [-2.18, 0.06, 0.065]
    ]) {
      add(`cross_${cz}`, () => MeshBuilder.box(0.46, hy, hz), steel, [0, 0.33, cz]);
    }

    // Front aluminum engine/IFS skid plate & transfer case skid shield
    add('skid_front', () => MeshBuilder.box(0.42, 0.012, 0.48), alu, [0, 0.255, 1.62], [-0.26, 0, 0]);
    add('skid_mid', () => MeshBuilder.box(0.36, 0.012, 0.54), steel, [0, 0.245, 0.45]);

    // 93L main + sub-tank underbody fuel tank (shielded inside frame rails)
    add('fuel_tank', () => MeshBuilder.chamferedPrism(0.34, 0.12, 0.55, 0.03), black, [-0.12, 0.34, -0.68], [0, 0, 0], 'detail');

    // Recovery tow hooks front & rear
    for (const side of [-1, 1]) {
      add(`tow_front_${side}`, () => MeshBuilder.torus(0.045, 0.012, 14, 8, 'y'), steel, [side * 0.42, 0.27, 2.26], [0, 0, 0], 'detail');
    }
  }
}
