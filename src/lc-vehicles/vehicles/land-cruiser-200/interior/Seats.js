import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Full-Premium Tall SUV Semi-Aniline Leather Seating:
 * - Elevated commanding SUV H-point (cushion Y = 0.74..0.89m, backrest top Y = 1.46m, headrest top Y = 1.65m)
 * - Clearly visible through greenhouse windows above the 1.36m beltline!
 * - Front driver (+0.46) & passenger (-0.46) seats with power-seat pedestals, quilted bolsters & chrome headrest posts
 * - 2nd-row 60/40 sculpted bench with 3 tall headrests & fold-down luxury center armrest
 */
export class Seats {
  static build(vehicle, mats, cache) {
    const leather = mats.seatLeather;
    const dark = mats.dashDark;
    const steel = mats.chassisSteel;
    const chrome = mats.chrome;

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

      // Elevated heavy-duty SUV seat pedestal frame, rails & power-adjust switch panel
      for (const rx of [-0.16, 0.16]) {
        add(`rail_${rx}`, () => MeshBuilder.box(0.022, 0.09, 0.24), steel, [rx, 0.65, -0.02], [0, 0, 0], 'detail');
      }
      add('pedestal_skirt', () => MeshBuilder.chamferedPrism(0.21, 0.085, 0.21, 0.015), dark, [0, 0.66, 0.0], [0, 0, 0], 'medium');

      // Elevated ergonomic lofted lower seat cushion with sculpted side thigh bolsters (top Y ~ 0.88..0.90)
      add('cushion', () => MeshBuilder.loftLoops([
        [[-0.23, 0.73, -0.21], [0.23, 0.73, -0.21], [0.24, 0.86, -0.21], [0.15, 0.84, -0.21], [-0.15, 0.84, -0.21], [-0.24, 0.86, -0.21]],
        [[-0.24, 0.74,  0.02], [0.24, 0.74,  0.02], [0.25, 0.89,  0.02], [0.15, 0.86,  0.02], [-0.15, 0.86,  0.02], [-0.25, 0.89,  0.02]],
        [[-0.22, 0.76,  0.24], [0.22, 0.76,  0.24], [0.23, 0.90,  0.24], [0.14, 0.88,  0.24], [-0.14, 0.88,  0.24], [-0.23, 0.90,  0.24]]
      ], true, true, true), leather);

      // Tall sculpted SUV backrest (Y: 0.84..1.46) rising proudly above the beltline
      add('backrest', () => MeshBuilder.loftLoops([
        [[-0.23, 0.84, -0.21], [0.23, 0.84, -0.21], [0.24, 0.87, -0.11], [0.14, 0.86, -0.14], [-0.14, 0.86, -0.14], [-0.24, 0.87, -0.11]],
        [[-0.23, 1.15, -0.27], [0.23, 1.15, -0.27], [0.24, 1.17, -0.16], [0.14, 1.16, -0.19], [-0.14, 1.16, -0.19], [-0.24, 1.17, -0.16]],
        [[-0.20, 1.46, -0.32], [0.20, 1.46, -0.32], [0.21, 1.46, -0.22], [0.12, 1.46, -0.23], [-0.12, 1.46, -0.23], [-0.21, 1.46, -0.22]]
      ], true, true, true), leather);

      add('hr_posts', () => MeshBuilder.box(0.08, 0.06, 0.014), chrome, [0, 1.48, -0.27], [-0.14, 0, 0], 'detail');
      add('headrest', () => MeshBuilder.chamferedPrism(0.120, 0.092, 0.058, 0.030), leather, [0, 1.57, -0.26], [-0.10, 0, 0]);
      add('hr_70th_plaque', () => MeshBuilder.box(0.046, 0.018, 0.008), mats.anniversaryBronze ?? chrome, [0, 1.58, -0.202], [-0.10, 0, 0], 'detail');
    };

    buildBucketSeat('driver', 0.46, 0.04);
    buildBucketSeat('passenger', -0.46, 0.04);

    // 2nd Row 3-Passenger Tall Sculpted SUV Bench (Z = -0.82)
    vehicle.createPart({
      name: 'seat_rear_riser',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_rear_riser', () => MeshBuilder.chamferedPrism(0.69, 0.085, 0.21, 0.02)),
      material: dark,
      position: [0, 0.67, -0.80],
      lod: 'medium'
    });
    vehicle.createPart({
      name: 'seat_rear_cushion',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_rear_cushion', () => MeshBuilder.chamferedPrism(0.72, 0.088, 0.24, 0.034)),
      material: leather,
      position: [0, 0.83, -0.78],
      rotation: [0.05, 0, 0],
      lod: 'medium'
    });
    vehicle.createPart({
      name: 'seat_rear_back',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_rear_back', () => MeshBuilder.chamferedPrism(0.72, 0.31, 0.075, 0.034)),
      material: leather,
      position: [0, 1.15, -1.00],
      rotation: [-0.20, 0, 0],
      lod: 'medium'
    });
    vehicle.createPart({
      name: 'seat_rear_armrest',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_rear_armrest', () => MeshBuilder.chamferedPrism(0.115, 0.042, 0.16, 0.016)),
      material: leather,
      position: [0, 0.99, -0.79],
      lod: 'detail'
    });
    for (const hx of [-0.46, 0, 0.46]) {
      vehicle.createPart({
        name: `seat_rear_hr_${hx}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry('lc200_rear_hr', () => MeshBuilder.chamferedPrism(0.112, 0.086, 0.055, 0.024)),
        material: leather,
        position: [hx, 1.53, -1.04],
        rotation: [-0.14, 0, 0],
        lod: 'medium'
      });
    }

    // Rear Cargo Deck Carpeted Floor (Z: -2.32..-1.06, Y = 0.80)
    vehicle.createPart({
      name: 'cargo_floor',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_cargo_floor', () => MeshBuilder.box(0.80, 0.032, 0.64)),
      material: mats.carpetDark,
      position: [0, 0.80, -1.70],
      lod: 'medium'
    });

    // B-pillar seatbelt straps raised cleanly with seat shoulders
    for (const side of [-1, 1]) {
      vehicle.createPart({
        name: `seatbelt_${side}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry('lc200_seatbelt', () => MeshBuilder.box(0.024, 0.40, 0.008)),
        material: dark,
        position: [side * 0.81, 1.18, -0.02],
        rotation: [0.06, 0, -side * 0.14],
        lod: 'detail',
        maxDistSq: 2500
      });
    }
  }
}
