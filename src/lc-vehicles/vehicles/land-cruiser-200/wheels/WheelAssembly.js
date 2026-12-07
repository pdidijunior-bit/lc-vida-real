import { VehicleNode } from '../../../core/VehicleNode.js';
import { TireGeometry } from './TireGeometry.js';
import { AlloyRimGeometry } from './AlloyRimGeometry.js';
import { BrakeAssembly } from './BrakeAssembly.js';

/**
 * Complete single Wheel & Brake corner hierarchy:
 * knuckleNode (vertical suspension travel)
 *   -> steerNode (front steering Y rotation + stationary brake caliper)
 *      -> sideMountNode (mirrors right side by PI around Y so rim face points outward)
 *         -> spinNode (wheel angular rotation X: tire, rim, hardware, brake rotor)
 */
export class WheelAssembly {
  static buildCorner(vehicle, cornerSpec, mats, cache) {
    const spec = vehicle.spec;
    const { id, isFront, isLeft, x, y, z } = cornerSpec;

    const knuckleNode = new VehicleNode(`wheel_knuckle_${id}`);
    knuckleNode.setPosition(x, y, z);
    vehicle.chassisNode.addChild(knuckleNode);

    const steerNode = new VehicleNode(`wheel_steer_${id}`);
    knuckleNode.addChild(steerNode);

    const sideMountNode = new VehicleNode(`wheel_mount_${id}`);
    if (!isLeft) {
      sideMountNode.setRotation(0, Math.PI, 0);
    }
    steerNode.addChild(sideMountNode);

    const spinNode = new VehicleNode(`wheel_spin_${id}`);
    sideMountNode.addChild(spinNode);

    const tireGeom = cache.getGeometry('lc200_tire_tread', () => TireGeometry.buildTreadAndCarcass(spec));
    const sidewallGeom = cache.getGeometry('lc200_tire_sidewall', () => TireGeometry.buildSidewallMarkings(spec));
    const rimFaceGeom = cache.getGeometry('lc200_rim_face', () => AlloyRimGeometry.buildRimFace(spec));
    const rimBarrelGeom = cache.getGeometry('lc200_rim_barrel', () => AlloyRimGeometry.buildInnerBarrel(spec));
    const hwGeom = cache.getGeometry('lc200_rim_hw', () => AlloyRimGeometry.buildHardware(spec));

    const rotorR = isFront ? spec.wheels.brakeRotorRadiusFront : spec.wheels.brakeRotorRadiusRear;
    const rotorGeom = cache.getGeometry(`lc200_rotor_${isFront ? 'f' : 'r'}`, () => BrakeAssembly.buildRotor(rotorR));
    const caliperGeom = cache.getGeometry(`lc200_caliper_${isFront ? 'f' : 'r'}`, () => BrakeAssembly.buildCaliper(rotorR));

    vehicle.createPart({ name: `tire_${id}`, parentNode: spinNode, geometry: tireGeom, material: mats.tireTread, lod: 'primary' });
    vehicle.createPart({ name: `tire_wall_${id}`, parentNode: spinNode, geometry: sidewallGeom, material: mats.tireSidewall, lod: 'medium' });
    vehicle.createPart({ name: `rim_face_${id}`, parentNode: spinNode, geometry: rimFaceGeom, material: mats.alloyRim, lod: 'primary' });
    vehicle.createPart({ name: `rim_barrel_${id}`, parentNode: spinNode, geometry: rimBarrelGeom, material: mats.alloyInner, lod: 'medium' });
    vehicle.createPart({ name: `rim_hw_${id}`, parentNode: spinNode, geometry: hwGeom, material: mats.chrome, lod: 'detail' });
    vehicle.createPart({ name: `rotor_${id}`, parentNode: spinNode, geometry: rotorGeom, material: mats.brakeRotor, lod: 'medium' });

    // Stationary caliper attached to sideMountNode (inside steerNode) so it steers with knuckle but does NOT spin with wheel!
    vehicle.createPart({ name: `caliper_${id}`, parentNode: sideMountNode, geometry: caliperGeom, material: mats.brakeCaliper, lod: 'medium' });

    return {
      id,
      isFront,
      isLeft,
      restPos: [x, y, z],
      knuckleNode,
      steerNode,
      spinNode
    };
  }
}
