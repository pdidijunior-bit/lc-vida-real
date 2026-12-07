import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Independent Front Double-Wishbone Coil-Over Suspension Visual Assembly:
 * - Front differential housing + CV halfshafts
 * - Upper & Lower A-arms pivoting dynamically with each front wheel's vertical travel
 * - Helical coil spring + telescopic shock damper compressing proportionally
 * - Steering rack & tie rods tracking steering angle
 */
export class FrontDoubleWishbone {
  static build(vehicle, mats, cache) {
    const steel = mats.chassisSteel;
    const alu = mats.engineAluminum;
    const springMat = mats.suspensionSpring;
    const zFront = vehicle.spec.dimensions.frontAxleZ; // +1.425

    // Central front differential housing & steering rack mounted to crossmember
    vehicle.createPart({
      name: 'front_diff',
      parentNode: vehicle.chassisNode,
      geometry: cache.getGeometry('lc200_front_diff', () => MeshBuilder.chamferedPrism(0.14, 0.11, 0.14, 0.03)),
      material: alu,
      position: [0, 0.34, zFront],
      lod: 'medium',
      maxDistSq: 4900
    });
    vehicle.createPart({
      name: 'front_steer_rack',
      parentNode: vehicle.chassisNode,
      geometry: cache.getGeometry('lc200_steer_rack', () => MeshBuilder.cylinder('x', 0.022, 0.022, 0.86, 10)),
      material: steel,
      position: [0, 0.31, zFront - 0.16],
      lod: 'detail',
      maxDistSq: 2500
    });

    const corners = {};
    for (const [id, side] of [['FL', 1], ['FR', -1]]) {
      const lowerPivot = new VehicleNode(`susp_f_lower_${id}`);
      lowerPivot.setPosition(side * 0.34, 0.31, zFront);
      vehicle.chassisNode.addChild(lowerPivot);
      vehicle.createPart({
        name: `lca_${id}`,
        parentNode: lowerPivot,
        geometry: cache.getGeometry(`lc200_lca_${side}`, () => MeshBuilder.box(0.21, 0.018, 0.12)),
        material: steel,
        position: [side * 0.21, 0, 0],
        lod: 'medium',
        maxDistSq: 4900
      });

      const upperPivot = new VehicleNode(`susp_f_upper_${id}`);
      upperPivot.setPosition(side * 0.38, 0.54, zFront);
      vehicle.chassisNode.addChild(upperPivot);
      vehicle.createPart({
        name: `uca_${id}`,
        parentNode: upperPivot,
        geometry: cache.getGeometry(`lc200_uca_${side}`, () => MeshBuilder.box(0.16, 0.015, 0.09)),
        material: steel,
        position: [side * 0.16, 0, 0],
        lod: 'medium',
        maxDistSq: 4900
      });

      // Coil-over shock tower (scales in Y as wheel moves up/down)
      const springNode = new VehicleNode(`susp_f_spring_${id}`);
      springNode.setPosition(side * 0.56, 0.53, zFront);
      vehicle.chassisNode.addChild(springNode);
      vehicle.createPart({
        name: `coil_f_${id}`,
        parentNode: springNode,
        geometry: cache.getGeometry('lc200_coil_f', () => MeshBuilder.coilSpring(0.056, 0.28, 6, 0.012, 36, 6)),
        material: springMat,
        position: [0, -0.14, 0],
        lod: 'detail',
        maxDistSq: 2500
      });
      vehicle.createPart({
        name: `shock_f_${id}`,
        parentNode: springNode,
        geometry: cache.getGeometry('lc200_shock_f', () => MeshBuilder.cylinder('y', 0.024, 0.024, 0.28, 10)),
        material: mats.chrome,
        position: [0, -0.14, 0],
        lod: 'detail',
        maxDistSq: 2500
      });

      // CV Drive Halfshaft
      const shaftPivot = new VehicleNode(`susp_f_shaft_${id}`);
      shaftPivot.setPosition(side * 0.14, 0.36, zFront);
      vehicle.chassisNode.addChild(shaftPivot);
      vehicle.createPart({
        name: `halfshaft_${id}`,
        parentNode: shaftPivot,
        geometry: cache.getGeometry(`lc200_halfshaft_${side}`, () => MeshBuilder.cylinder('x', 0.018, 0.018, 0.58, 10)),
        material: steel,
        position: [side * 0.29, 0, 0],
        lod: 'detail',
        maxDistSq: 2500
      });

      corners[id] = { side, lowerPivot, upperPivot, springNode, shaftPivot };
    }

    return {
      update(wheelTravels) {
        // wheelTravels.FL / FR are vertical delta in meters from rest (+ = compressed upward)
        for (const id of ['FL', 'FR']) {
          const c = corners[id];
          const dy = wheelTravels[id] ?? 0;
          const armRotZ = c.side * Math.atan2(dy, 0.42);
          c.lowerPivot.setRotation(0, 0, armRotZ);
          c.upperPivot.setRotation(0, 0, armRotZ * 1.15);
          c.shaftPivot.setRotation(0, 0, armRotZ * 0.85);
          const scaleY = Math.max(0.55, Math.min(1.45, (0.28 - dy * 0.8) / 0.28));
          c.springNode.setScale(1, scaleY, 1);
        }
      }
    };
  }
}
