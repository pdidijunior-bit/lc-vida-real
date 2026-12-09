import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from './LC200BodyProfile.js';

/**
 * Compound-curved laminated front windshield + flush curved rear quarter side glass panes.
 * Recessed cleanly -0.014m inside structural pillar contours to avoid coplanar z-fighting.
 */
export class GlassAssembly {
  static build(vehicle, mats, cache) {
    const glass = mats.cabinGlass;
    const trim = mats.claddingBlack;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'primary') =>
      vehicle.createPart({
        name: `glass_${key}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry(`lc200_glass_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod
      });

    // Compound-curved front windshield fitting cleanly inside A-pillars, cowl, and roof header
    add('windshield', () => MeshBuilder.curvedPanelShell(14, 10, (u, v) => {
      const xt = 1 - u * 2;
      const y = 1.35 + v * 0.615;
      const halfW = (0.875 - v * 0.088);
      const x = xt * halfW;
      const zCenter = 0.93 - v * 0.45;
      const curveFwd = (1 - xt * xt) * 0.048;
      return [x, y, zCenter + curveFwd];
    }, 0.010, true), glass);

    // Windshield wiper blades parked cleanly on cowl
    for (const [wx, rotY] of [[0.27, -0.06], [-0.29, -0.09]]) {
      add(`wiper_${wx}`, () => MeshBuilder.box(0.30, 0.012, 0.016), trim, [wx, 1.368, 0.945], [0, rotY, 0.04], 'detail');
    }

    // Rear quarter fixed curved side windows (Z: -2.06..-0.95, Y: 1.37..1.94) matching pillar tumblehome
    for (const side of [-1, 1]) {
      add(`quarter_${side}`, () => MeshBuilder.curvedPanelShell(10, 6, (u, v) => {
        const y = 1.37 + v * 0.57;
        const zFront = -0.95 - v * 0.04;
        const zBack = -2.00 - v * 0.14;
        const z = side > 0 ? (zFront + u * (zBack - zFront)) : (zBack + u * (zFront - zBack));
        const x = side * (P.upperSideX(y, z) - 0.014);
        return [x, y, z];
      }, 0.008, true), glass);
    }
  }
}
