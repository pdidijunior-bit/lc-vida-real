import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Functional 3D Instrument Cluster behind steering wheel (+X = +0.43m):
 * - Illuminated dual-dial panel (Tachometer, Center MFD, Speedometer)
 * - Physical rotating Tachometer & Speedometer needles driven live by engine RPM and road speed
 */
export class InstrumentCluster {
  static build(vehicle, mats, cache) {
    const cx = 0.43, cy = 1.15, cz = 0.69;

    vehicle.createPart({
      name: 'cluster_face',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_cluster_face', () => MeshBuilder.box(0.155, 0.058, 0.008)),
      material: mats.clusterDial,
      position: [cx, cy, cz],
      rotation: [-0.14, 0, 0],
      lod: 'detail',
      maxDistSq: 2500
    });

    const makeNeedle = (name, ox) => {
      const pivot = new VehicleNode(name);
      pivot.setPosition(cx + ox, cy, cz - 0.006);
      vehicle.bodyNode.addChild(pivot);
      vehicle.createPart({
        name: `${name}_arm`,
        parentNode: pivot,
        geometry: cache.getGeometry('lc200_cluster_needle', () => MeshBuilder.box(0.003, 0.022, 0.003)),
        material: mats.needleWhite,
        position: [0, 0.015, 0],
        lod: 'detail',
        maxDistSq: 1600
      });
      return pivot;
    };

    // Note: facing -Z from driver seat, +X is LEFT (tachometer), -X is RIGHT (speedometer)
    const tachNeedle = makeNeedle('needle_tach', 0.082);
    const speedNeedle = makeNeedle('needle_speed', -0.082);

    return {
      update(rpm, speedKmh) {
        const rpmT = Math.max(0, Math.min(1, rpm / 7000));
        const spdT = Math.max(0, Math.min(1, speedKmh / 240));
        // Sweep from +2.3 rad (bottom-left) clockwise (-Z) to -2.3 rad (bottom-right)
        tachNeedle.setRotation(-0.14, 0, 2.25 - rpmT * 4.5);
        speedNeedle.setRotation(-0.14, 0, 2.25 - spdT * 4.5);
      }
    };
  }
}
