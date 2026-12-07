import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Rear 4-Link Live Axle + Panhard Rod + Progressive Coil Spring Suspension Visual Assembly:
 * - Solid cast-steel rear axle tube + center differential pumpkin pivoting dynamically
 *   in heave & roll between Rear Left and Rear Right wheel positions
 * - Twin lower & upper longitudinal control links + lateral Panhard rod
 * - Dual helical coil springs & dampers compressing independently on left & right sides
 * - Rear propeller driveshaft connecting transfer case to rear diff pinion
 */
export class RearFourLink {
  static build(vehicle, mats, cache) {
    const steel = mats.chassisSteel;
    const alu = mats.engineAluminum;
    const springMat = mats.suspensionSpring;
    const zRear = vehicle.spec.dimensions.rearAxleZ; // -1.425
    const track = vehicle.spec.dimensions.rearTrack; // 1.645

    // Solid Live Rear Axle Housing Node (heaves + tilts dynamically with RL & RR travel)
    const axleNode = new VehicleNode('rear_live_axle');
    axleNode.setPosition(0, 0.3965, zRear);
    vehicle.chassisNode.addChild(axleNode);

    vehicle.createPart({
      name: 'rear_axle_tube',
      parentNode: axleNode,
      geometry: cache.getGeometry('lc200_rear_axle_tube', () => MeshBuilder.cylinder('x', 0.048, 0.048, 1.44, 14)),
      material: steel,
      lod: 'medium',
      maxDistSq: 4900
    });
    vehicle.createPart({
      name: 'rear_diff_pumpkin',
      parentNode: axleNode,
      geometry: cache.getGeometry('lc200_rear_diff', () => MeshBuilder.chamferedPrism(0.14, 0.14, 0.16, 0.04)),
      material: steel,
      position: [0.06, 0, 0.03],
      lod: 'medium',
      maxDistSq: 4900
    });

    // Rear Driveshaft connecting center transfer case (z=+0.15) to rear diff (z=-1.30)
    const propNode = new VehicleNode('rear_driveshaft');
    propNode.setPosition(0.03, 0.38, -0.58);
    vehicle.chassisNode.addChild(propNode);
    vehicle.createPart({
      name: 'rear_driveshaft_tube',
      parentNode: propNode,
      geometry: cache.getGeometry('lc200_rear_propshaft', () => MeshBuilder.cylinder('z', 0.036, 0.036, 1.48, 12)),
      material: alu,
      lod: 'medium',
      maxDistSq: 4900
    });

    // 4-Link Trailing Arms + Coil Springs + Shocks per side
    const links = {};
    for (const [id, side] of [['RL', 1], ['RR', -1]]) {
      const armNode = new VehicleNode(`rear_lower_link_${id}`);
      armNode.setPosition(side * 0.48, 0.32, zRear + 0.62);
      vehicle.chassisNode.addChild(armNode);
      vehicle.createPart({
        name: `rear_arm_l_${id}`,
        parentNode: armNode,
        geometry: cache.getGeometry('lc200_rear_arm_l', () => MeshBuilder.cylinder('z', 0.020, 0.020, 0.62, 8)),
        material: steel,
        position: [0, 0, -0.31],
        lod: 'detail',
        maxDistSq: 2500
      });

      const upperArm = new VehicleNode(`rear_upper_link_${id}`);
      upperArm.setPosition(side * 0.34, 0.45, zRear + 0.42);
      vehicle.chassisNode.addChild(upperArm);
      vehicle.createPart({
        name: `rear_arm_u_${id}`,
        parentNode: upperArm,
        geometry: cache.getGeometry('lc200_rear_arm_u', () => MeshBuilder.cylinder('z', 0.016, 0.016, 0.42, 8)),
        material: steel,
        position: [0, 0, -0.21],
        lod: 'detail',
        maxDistSq: 2500
      });

      const springNode = new VehicleNode(`rear_coil_${id}`);
      springNode.setPosition(side * 0.56, 0.66, zRear);
      vehicle.chassisNode.addChild(springNode);
      vehicle.createPart({
        name: `rear_coil_helix_${id}`,
        parentNode: springNode,
        geometry: cache.getGeometry('lc200_coil_r', () => MeshBuilder.coilSpring(0.068, 0.30, 6, 0.014, 36, 6)),
        material: springMat,
        position: [0, -0.15, 0],
        lod: 'detail',
        maxDistSq: 2500
      });
      vehicle.createPart({
        name: `rear_shock_${id}`,
        parentNode: springNode,
        geometry: cache.getGeometry('lc200_shock_r', () => MeshBuilder.cylinder('y', 0.025, 0.025, 0.30, 10)),
        material: mats.chrome,
        position: [0.08 * side, -0.15, -0.09],
        lod: 'detail',
        maxDistSq: 2500
      });

      links[id] = { armNode, upperArm, springNode };
    }

    return {
      update(wheelTravels) {
        const dyL = wheelTravels.RL ?? 0;
        const dyR = wheelTravels.RR ?? 0;
        const avgY = (dyL + dyR) * 0.5;
        // Tilt axle around Z: +Z rotation lowers +X and raises -X -> tiltZ = atan2(dyL - dyR, track) * (-1) ? Wait:
        // In Math3D.rotationZ(a): +X moves to +Y when sin(a) > 0! So a > 0 raises +X (Left)!
        const rollZ = Math.atan2(dyL - dyR, track);
        axleNode.setPosition(0, 0.3965 + avgY, zRear);
        axleNode.setRotation(0, 0, rollZ);
        propNode.setRotation(-Math.atan2(avgY, 1.48), 0, 0);

        for (const [id, dy] of [['RL', dyL], ['RR', dyR]]) {
          const l = links[id];
          l.armNode.setRotation(-Math.atan2(dy, 0.62), 0, 0);
          l.upperArm.setRotation(-Math.atan2(dy, 0.42), 0, 0);
          const scaleY = Math.max(0.55, Math.min(1.45, (0.30 - dy * 0.9) / 0.30));
          l.springNode.setScale(1, scaleY, 1);
        }
      }
    };
  }
}
