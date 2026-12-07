import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from './LC200BodyProfile.js';

/**
 * Compound-curved laminated front windshield + flush curved rear quarter side glass panes.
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
      // u: left (+X) -> right (-X), v: bottom (cowl) -> top (roof header) -> (-X) x (+Y-Z) = +Z forward-up!
      const xt = 1 - u * 2;
      const y = 1.245 + v * 0.59;
      const halfW = (0.835 - v * 0.085);
      const x = xt * halfW;
      const zCenter = 0.91 - v * 0.44;
      const curveFwd = (1 - xt * xt) * 0.045;
      return [x, y, zCenter + curveFwd];
    }, 0.010, true), glass);

    // Windshield wiper blades parked cleanly on cowl
    for (const [wx, rotY] of [[0.26, -0.06], [-0.28, -0.09]]) {
      add(`wiper_${wx}`, () => MeshBuilder.box(0.28, 0.012, 0.016), trim, [wx, 1.255, 0.925], [0, rotY, 0.04], 'detail');
    }

    // Rear quarter fixed curved side windows (Z: -2.06..-0.99, Y: 1.255..1.815) matching pillar tumblehome
    for (const side of [-1, 1]) {
      add(`quarter_${side}`, () => MeshBuilder.curvedPanelShell(10, 6, (u, v) => {
        const y = 1.255 + v * 0.56;
        const zFront = -0.99 - v * 0.04;
        const zBack = -2.02 - v * 0.12;
        const z = side > 0 ? (zFront + u * (zBack - zFront)) : (zBack + u * (zFront - zBack));
        const x = side * (P.upperSideX(y, z) - 0.008);
        return [x, y, z];
      }, 0.008, true), glass);
    }
  }
}
