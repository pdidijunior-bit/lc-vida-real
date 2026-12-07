import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from './LC200BodyProfile.js';

/**
 * Contoured LC200 Roof Panel flush with cantrails, recessed sunroof, roof rails & shark-fin antenna.
 */
export class RoofAssembly {
  static build(vehicle, mats, cache) {
    const paint = mats.bodyPaint;
    const silver = mats.alloyRim;
    const cladding = mats.claddingBlack;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'primary') =>
      vehicle.createPart({
        name: `roof_${key}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry(`lc200_roof_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod
      });

    // Smooth curved roof sheetmetal skin joining left/right cantrails (±0.785) with subtle crown (1.882m)
    add('panel', () => MeshBuilder.curvedPanelShell(14, 14, (u, v) => {
      // u: +1 (left +X) -> -1 (right -X), v: rear (-2.26) -> front (+0.48) => (-X) x (+Z) = +Y up!
      const xt = 1 - u * 2;
      const z = -2.26 + v * 2.74;
      const edgeY = P.roofEdgeY(z);
      const halfW = P.upperSideX(edgeY, z);
      const x = xt * halfW;
      const archCrown = (1 - xt * xt) * 0.038;
      return [x, edgeY + archCrown, z];
    }, 0.026, true), paint);

    // Recessed power moonroof bezel & tinted glass
    add('sunroof_seal', () => MeshBuilder.box(0.45, 0.010, 0.28), cladding, [0, 1.883, 0.02], [0, 0, 0], 'medium');
    add('sunroof_glass', () => MeshBuilder.box(0.42, 0.010, 0.25), mats.cabinGlass, [0, 1.886, 0.02], [0, 0, 0], 'medium');

    // Longitudinal brushed-silver roof rails + mounting stanchions
    for (const side of [-1, 1]) {
      const rx = side * 0.615;
      add(`rail_bar_${side}`, () => MeshBuilder.chamferedPrism(0.022, 0.020, 1.06, 0.008), silver, [rx, 1.916, -0.94], [0, 0, 0], 'medium');
      for (const sz of [-1.92, -0.94, 0.05]) {
        add(`rail_foot_${side}_${sz}`, () => MeshBuilder.chamferedPrism(0.028, 0.024, 0.075, 0.008), cladding, [rx, 1.884, sz], [0, 0, 0], 'detail');
      }
    }

    // Rear aerodynamic shark-fin antenna
    add('antenna_fin', () => MeshBuilder.loftLoops([
      [[-0.032, 1.86, -1.82], [0.032, 1.86, -1.82], [0.012, 1.94, -1.94], [-0.012, 1.94, -1.94]],
      [[-0.022, 1.86, -1.98], [0.022, 1.86, -1.98], [0.006, 1.93, -2.01], [-0.006, 1.93, -2.01]]
    ], true, true, false), paint, [0, 0, 0], [0, 0, 0], 'detail');
  }
}
