import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Functional 3D Optitron Instrument Cluster (+0.46, 1.27, 0.69):
 * - Illuminated dual-dial panel + center MFD
 * - Smooth ignition startup needle sweep (0 -> full -> idle/live) & live backlighting
 */
export class InstrumentCluster {
  static build(vehicle, mats, cache) {
    const cx = 0.46, cy = 1.27, cz = 0.69;

    vehicle.createPart({
      name: 'cluster_face',
      parentNode: vehicle.bodyNode,
      geometry: cache.getGeometry('lc200_cluster_face', () => MeshBuilder.box(0.165, 0.062, 0.008)),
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
        geometry: cache.getGeometry('lc200_cluster_needle', () => MeshBuilder.box(0.003, 0.024, 0.003)),
        material: mats.needleWhite,
        position: [0, 0.016, 0],
        lod: 'detail',
        maxDistSq: 1600
      });
      return pivot;
    };

    // Facing -Z from driver seat: +X is LEFT (tachometer), -X is RIGHT (speedometer)
    const tachNeedle = makeNeedle('needle_tach', 0.086);
    const speedNeedle = makeNeedle('needle_speed', -0.086);

    let prevState = 'off';
    let sweepTimer = 0;
    const sweepDuration = 0.88;

    return {
      update(rpm, speedKmh, engineState = 'running', dt = 0.016) {
        const isPowered = engineState !== 'off';
        if (prevState === 'off' && isPowered) {
          sweepTimer = sweepDuration;
        }
        prevState = engineState;

        if (sweepTimer > 0) {
          sweepTimer = Math.max(0, sweepTimer - Math.max(0, dt));
        }

        // Dynamic Optitron backlighting + 12.3" infotainment illumination
        if (mats.clusterDial) {
          mats.clusterDial.emissiveIntensity = engineState === 'off'
            ? 0.04
            : engineState === 'cranking'
              ? 0.68
              : 0.94;
        }
        if (mats.infotainment) {
          mats.infotainment.emissiveIntensity = engineState === 'off'
            ? 0.03
            : engineState === 'cranking'
              ? 0.52
              : 0.74;
        }

        let rpmT = isPowered ? Math.max(0, Math.min(1, rpm / 7000)) : 0;
        let spdT = isPowered ? Math.max(0, Math.min(1, speedKmh / 240)) : 0;

        if (sweepTimer > 0 && isPowered) {
          const p = 1 - sweepTimer / sweepDuration;
          const sweepVal = Math.sin(p * Math.PI);
          rpmT = Math.max(rpmT, sweepVal * 0.94);
          spdT = Math.max(spdT, sweepVal * 0.94);
        }

        // Sweep from +2.25 rad (bottom-left zero) clockwise (-Z) to -2.25 rad (max)
        tachNeedle.setRotation(-0.14, 0, 2.25 - rpmT * 4.5);
        speedNeedle.setRotation(-0.14, 0, 2.25 - spdT * 4.5);
      }
    };
  }
}
