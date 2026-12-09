import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from './LC200BodyProfile.js';

/**
 * Hinged Sculpted Flagship SUV Bonnet / Hood:
 * - Precision shutline matched directly to LC200BodyProfile fender shoulder edges
 * - Signature twin outer power bulges + sculpted recessed central valley
 * - Contoured inner under-hood acoustic liner offset strictly -0.038m BELOW the outer surface (never pokes through)
 */
export class Bonnet {
  static build(vehicle, mats, cache) {
    const hingeNode = new VehicleNode('hood_hinge');
    hingeNode.setPosition(0, 1.36, 0.94);
    vehicle.bodyNode.addChild(hingeNode);

    const evalHoodPoint = (xt, v) => {
      const zBody = 0.94 + v * 1.50;
      const shoulderY = P.beltY(zBody);
      const fenderX = P.lowerSideX(shoulderY, zBody);
      const halfW = Math.max(0.56, fenderX - 0.072);
      const x = xt * halfW;
      const z = v * 1.50 - Math.pow(Math.abs(xt), 2.3) * (0.014 + v * 0.075);

      const ax = Math.abs(xt);
      const bulge = Math.exp(-Math.pow((ax - 0.56) / 0.26, 2)) * 0.038;
      const centerDip = Math.exp(-Math.pow(ax / 0.22, 2)) * (0.010 + Math.sin(v * Math.PI) * 0.018);
      const edgeRoll = Math.pow(ax, 3.6) * 0.022;
      const baseY = shoulderY - 1.36 + 0.012;
      const y = baseY + bulge - centerDip - edgeRoll;
      return [x, y, z];
    };

    const hoodOuterGeom = cache.getGeometry('lc200_hood_outer', () =>
      MeshBuilder.curvedPanelShell(20, 14, (u, v) => {
        const xt = 1 - u * 2;
        return evalHoodPoint(xt, v);
      }, 0.028, true)
    );

    // Strictly offset below outer skin so it never clips through the recessed center trough
    const hoodLinerGeom = cache.getGeometry('lc200_hood_liner', () =>
      MeshBuilder.curvedPanelShell(10, 8, (u, v) => {
        const xt = (1 - u * 2) * 0.72;
        const vv = 0.14 + v * 0.74;
        const p = evalHoodPoint(xt, vv);
        return [p[0], p[1] - 0.038, p[2]];
      }, 0.010, false)
    );

    const hoodLatchGeom = cache.getGeometry('lc200_hood_latch', () =>
      MeshBuilder.box(0.055, 0.016, 0.03)
    );

    vehicle.createPart({
      name: 'hood_outer_skin',
      parentNode: hingeNode,
      geometry: hoodOuterGeom,
      material: mats.bodyPaint,
      lod: 'primary'
    });

    vehicle.createPart({
      name: 'hood_inner_liner',
      parentNode: hingeNode,
      geometry: hoodLinerGeom,
      material: mats.claddingBlack,
      lod: 'medium'
    });

    vehicle.createPart({
      name: 'hood_latch_striker',
      parentNode: hingeNode,
      geometry: hoodLatchGeom,
      material: mats.chrome,
      position: [0, -0.145, 1.46],
      lod: 'detail'
    });

    return hingeNode;
  }
}
