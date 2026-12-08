import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Ergonomic Lofted LC200 Semi-Aniline Leather Seating:
 * - Sculpted Front Driver (+X = +0.43) & Passenger (-X = -0.43) bucket seats with curved bolsters & headrests
 * - Second-row 60/40 sculpted bench with 3 headrests & center armrest
 * - Rear cargo deck carpeted floor & B-pillar seatbelts
 */
export class Seats {
  static build(vehicle, mats, cache) {
    const leather = mats.seatLeather;
    const dark = mats.dashDark;
    const steel = mats.chassisSteel;

    const buildBucketSeat = (id, cx, cz) => {
      const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'medium') =>
        vehicle.createPart({
          name: `seat_${id}_${key}`,
          parentNode: vehicle.bodyNode,
          geometry: cache.getGeometry(`lc200_seat_b_${key}`, buildFn),
          material,
          position: [cx + pos[0], pos[1], cz + pos[2]],
          rotation: rot,
          lod
        });

      for (const rx of [-0.15, 0.15]) {
        add(`rail_${rx}`, () => MeshBuilder.box(0.018, 0.025, 0.24), steel, [rx, 0.51, -0.02], [0, 0, 0], 'detail');
      }

      // Ergonomic lofted curved lower seat cushion with raised side thigh bolsters
      add('cushion', () => MeshBuilder.loftLoops([
        [[-0.22, 0.55, -0.20], [0.22, 0.55, -0.20], [0.23, 0.67, -0.20], [0.14, 0.65, -0.20], [-0.14, 0.65, -0.20], [-0.23, 0.67, -0.20]],
        [[-0.23, 0.56,  0.02], [0.23, 0.56,  0.02], [0.24, 0.70,  0.02], [0.14, 0.67,  0.02], [-0.14, 0.67,  0.02], [-0.24, 0.70,  0.02]],
        [[-0.21, 0.58,  0.23], [0.21, 0.58,  0.23], [0.22, 0.71,  0.23], [0.13, 0.69,  0.23], [-0.13, 0.69,  0.23], [-0.22, 0.71,  0.23]]
      ], true, true, true), leather);

      // Ergonomic lofted sculpted backrest with lumbar curve & side torso bolsters
      add('backrest', () => MeshBuilder.loftLoops([
        [[-0.22, 0.64, -0.20], [0.22, 0.64, -0.20], [0.23, 0.68, -0.11], [0.13, 0.67, -0.14], [-0.13, 0.67, -0.14], [-0.23, 0.68, -0.11]],
        [[-0.22, 0.94, -0.26], [0.22, 0.94, -0.26], [0.23, 0.96, -0.16], [0.13, 0.95, -0.18], [-0.13, 0.95, -0.18], [-0.23, 0.96, -0.16]],
        [[-0.19, 1.24, -0.31], [0.19, 1.24, -0.31], [0.20, 1.24, -0.22], [0.12, 1.24, -0.23], [-0.12, 1.24, -0.23], [-0.20, 1.24, -0.22]]
      ], true, true, true), leather);

      add('hr_posts', () => MeshBuilder.box(0.07, 0.05, 0.012), mats.chrome, [0, 1.26, -0.26], [-0.14, 0, 0], 'detail');
      add('headrest', () => MeshBuilder.chamferedPrism(0.115, 0.085, 0.055, 0.028), leather, [0, 1.35, -0.25], [-0.10, 0, 0]);
      add('hr_70th_plaque', () => MeshBuilder.box(0.044, 0.016, 0.008), mats.anniversaryBronze ?? mats.chrome, [0, 1.36, -0.194], [-0.10, 0, 0], 'detail');
    };

    buildBucketSeat('driver', 0.43, 0.05);
    buildBucketSeat('passenger', -0.43, 0.05);

    // 2nd Row 3-Passenger Sculpted Bench (Z = -0.82)
    vehicle.createPart({
      name: 'seat_rear_cushion',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_rear_cushion', () => MeshBuilder.chamferedPrism(0.70, 0.08, 0.23, 0.032)),
      material: leather,
      position: [0, 0.65, -0.78],
      rotation: [0.05, 0, 0],
      lod: 'medium'
    });
    vehicle.createPart({
      name: 'seat_rear_back',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_rear_back', () => MeshBuilder.chamferedPrism(0.70, 0.29, 0.07, 0.032)),
      material: leather,
      position: [0, 0.98, -0.99],
      rotation: [-0.22, 0, 0],
      lod: 'medium'
    });
    for (const hx of [-0.46, 0, 0.46]) {
      vehicle.createPart({
        name: `seat_rear_hr_${hx}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry('lc200_rear_hr', () => MeshBuilder.chamferedPrism(0.105, 0.078, 0.05, 0.022)),
        material: leather,
        position: [hx, 1.34, -1.03],
        rotation: [-0.14, 0, 0],
        lod: 'medium'
      });
    }

    // Rear Cargo Deck Carpeted Floor (Z: -2.28..-1.06, Y = 0.71)
    vehicle.createPart({
      name: 'cargo_floor',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_cargo_floor', () => MeshBuilder.box(0.76, 0.03, 0.60)),
      material: mats.carpetDark,
      position: [0, 0.70, -1.68],
      lod: 'medium'
    });

    // B-pillar seatbelt straps
    for (const side of [-1, 1]) {
      vehicle.createPart({
        name: `seatbelt_${side}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry('lc200_seatbelt', () => MeshBuilder.box(0.022, 0.36, 0.008)),
        material: dark,
        position: [side * 0.78, 1.02, -0.02],
        rotation: [0.06, 0, -side * 0.14],
        lod: 'detail',
        maxDistSq: 2500
      });
    }
  }
}
