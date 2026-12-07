import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Hinged sculpted LC200 Bonnet / Hood with signature central power trough & twin outer power bulges.
 * Matches front fender shoulder curve cleanly from cowl (Z=+0.94, Y=1.245) to grille crest (Z=+2.41, Y=1.095).
 */
export class Bonnet {
  static build(vehicle, mats, cache) {
    const hingeNode = new VehicleNodeHelper();
    hingeNode.setPosition(0, 1.245, 0.94);
    vehicle.bodyNode.addChild(hingeNode);

    const hoodOuterGeom = cache.getGeometry('lc200_hood_outer', () =>
      MeshBuilder.curvedPanelShell(18, 12, (u, v) => {
        // u: 0 (+X left) -> 1 (-X right); v: 0 (cowl rear Z=0) -> 1 (nose front Z=+1.47)
        // dP/du (-X) x dP/dv (+Z) = +Y upward!
        const xt = 1 - u * 2; // +1 .. -1
        const halfW = 0.875 - v * 0.14 - (v > 0.72 ? Math.pow((v - 0.72) / 0.28, 2) * 0.08 : 0);
        const x = xt * halfW;
        const z = v * 1.47 - Math.pow(Math.abs(xt), 2.2) * (0.015 + v * 0.08);
        // Sculpted twin power bulges at |xt| ~ 0.55 and sunken signature LC200 central trough
        const ax = Math.abs(xt);
        const bulge = Math.exp(-Math.pow((ax - 0.54) / 0.28, 2)) * 0.036;
        const centerDip = Math.exp(-Math.pow(ax / 0.22, 2)) * (0.014 + Math.sin(v * Math.PI) * 0.018);
        const edgeRoll = Math.pow(ax, 3.5) * 0.024;
        const baseY = -v * 0.105 - Math.pow(v, 2.2) * 0.045;
        const y = baseY + bulge - centerDip - edgeRoll + 0.025;
        return [x, y, z];
      }, 0.028, true)
    );

    const hoodLinerGeom = cache.getGeometry('lc200_hood_liner', () =>
      MeshBuilder.box(0.62, 0.012, 0.56)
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
      position: [0, -0.055, 0.68],
      rotation: [-0.09, 0, 0],
      lod: 'medium'
    });

    vehicle.createPart({
      name: 'hood_latch_striker',
      parentNode: hingeNode,
      geometry: hoodLatchGeom,
      material: mats.chrome,
      position: [0, -0.145, 1.43],
      lod: 'detail'
    });

    return hingeNode;
  }
}

// Local import kept clean after VehicleNode import check
import { VehicleNode } from '../../../core/VehicleNode.js';
class VehicleNodeHelper extends VehicleNode {
  constructor() {
    super('hood_hinge');
  }
}
