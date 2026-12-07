import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Angled Steering Column & 4-spoke Wood/Leather Steering Wheel at LHD driver position (+X = +0.43m).
 * Rotates smoothly around local Z axis proportionally to real steering input.
 */
export class SteeringWheel {
  static build(vehicle, mats, cache) {
    const pos = vehicle.spec.interiorAndSeats.steeringWheelPos; // [0.43, 1.12, 0.56]
    const tilt = vehicle.spec.interiorAndSeats.steeringColumnTiltRad; // -0.38

    const columnNode = new VehicleNode('steering_column');
    columnNode.setPosition(pos[0], pos[1], pos[2]);
    columnNode.setRotation(tilt, 0, 0);
    vehicle.bodyNode.addChild(columnNode);

    // Fixed steering column shroud + turn/wiper stalks
    vehicle.createPart({
      name: 'steer_column_shroud',
      parentNode: columnNode,
      geometry: cache.getGeometry('lc200_steer_shroud', () =>
        MeshBuilder.cylinder('z', 0.046, 0.042, 0.22, 14, true, [0, 0, 0.11])
      ),
      material: mats.claddingBlack,
      lod: 'medium'
    });

    for (const side of [-1, 1]) {
      vehicle.createPart({
        name: `steer_stalk_${side}`,
        parentNode: columnNode,
        geometry: cache.getGeometry('lc200_steer_stalk', () => MeshBuilder.box(0.055, 0.009, 0.010)),
        material: mats.claddingBlack,
        position: [side * 0.075, 0.015, 0.04],
        rotation: [0, 0, side * 0.18],
        lod: 'detail',
        maxDistSq: 2500
      });
    }

    // Rotating wheel rim node (spins around Z relative to tilted column!)
    const wheelNode = new VehicleNode('steering_wheel_spin');
    wheelNode.setPosition(0, 0, -0.02);
    columnNode.addChild(wheelNode);

    vehicle.createPart({
      name: 'steer_rim_leather',
      parentNode: wheelNode,
      geometry: cache.getGeometry('lc200_steer_rim', () => MeshBuilder.torus(0.175, 0.017, 26, 10, 'z')),
      material: mats.dashDark,
      lod: 'medium'
    });
    vehicle.createPart({
      name: 'steer_rim_wood',
      parentNode: wheelNode,
      geometry: cache.getGeometry('lc200_steer_wood', () => MeshBuilder.torus(0.175, 0.0178, 12, 8, 'z')),
      material: mats.woodTrim,
      scale: [0.88, 0.88, 1.02],
      lod: 'detail',
      maxDistSq: 2500
    });
    vehicle.createPart({
      name: 'steer_hub',
      parentNode: wheelNode,
      geometry: cache.getGeometry('lc200_steer_hub', () => MeshBuilder.chamferedPrism(0.068, 0.064, 0.028, 0.012)),
      material: mats.dashDark,
      lod: 'medium'
    });
    vehicle.createPart({
      name: 'steer_emblem',
      parentNode: wheelNode,
      geometry: cache.getGeometry('lc200_steer_emblem', () => MeshBuilder.torus(0.018, 0.004, 14, 6, 'z')),
      material: mats.chrome,
      position: [0, 0, -0.030],
      lod: 'detail',
      maxDistSq: 1600
    });

    // 4 spokes connecting hub to outer rim
    for (const [sx, sy, rotZ] of [
      [-0.105, -0.01, 0.08],
      [0.105, -0.01, -0.08],
      [-0.062, -0.095, 1.02],
      [0.062, -0.095, -1.02]
    ]) {
      vehicle.createPart({
        name: `steer_spoke_${sx}_${sy}`,
        parentNode: wheelNode,
        geometry: cache.getGeometry('lc200_steer_spoke', () => MeshBuilder.box(0.056, 0.016, 0.014)),
        material: mats.alloyRim,
        position: [sx, sy, 0],
        rotation: [0, 0, rotZ],
        lod: 'medium'
      });
    }

    return wheelNode;
  }
}
