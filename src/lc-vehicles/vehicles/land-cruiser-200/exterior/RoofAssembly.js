import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from './LC200BodyProfile.js';

/**
 * Contoured SUV Roof Panel flush with cantrails (Y = 1.98..2.025), moonroof, flush roof rails & shark-fin antenna.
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

    // Smooth curved roof sheetmetal skin overlapping left/right cantrails across full greenhouse length (-2.38..+0.50)
    add('panel', () => MeshBuilder.curvedPanelShell(14, 14, (u, v) => {
      const xt = 1 - u * 2;
      const z = -2.38 + v * 2.88;
      const edgeY = P.roofEdgeY(z);
      const halfW = P.upperSideX(edgeY, z) + 0.008;
      const x = xt * halfW;
      const archCrown = (1 - xt * xt) * 0.044;
      return [x, edgeY + archCrown, z];
    }, 0.030, true), paint);

    // Recessed power moonroof bezel & tinted glass
    add('sunroof_seal', () => MeshBuilder.box(0.46, 0.010, 0.28), cladding, [0, 2.020, 0.02], [0, 0, 0], 'medium');
    add('sunroof_glass', () => MeshBuilder.box(0.43, 0.010, 0.25), mats.cabinGlass, [0, 2.023, 0.02], [0, 0, 0], 'medium');

    // Longitudinal flush-style SUV roof rails + mounting stanchions (matching reference SUV)
    for (const side of [-1, 1]) {
      const rx = side * 0.655;
      add(`rail_bar_${side}`, () => MeshBuilder.chamferedPrism(0.024, 0.022, 1.12, 0.009), cladding, [rx, 2.054, -0.94], [0, 0, 0], 'medium');
      add(`rail_trim_${side}`, () => MeshBuilder.box(0.010, 0.012, 1.08), silver, [rx + side * 0.018, 2.054, -0.94], [0, 0, 0], 'detail');
      for (const sz of [-1.96, -0.94, 0.08]) {
        add(`rail_foot_${side}_${sz}`, () => MeshBuilder.chamferedPrism(0.030, 0.026, 0.082, 0.008), cladding, [rx, 2.018, sz], [0, 0, 0], 'detail');
      }
    }

    // Rear aerodynamic shark-fin antenna
    add('antenna_fin', () => MeshBuilder.loftLoops([
      [[-0.032, 1.995, -1.86], [0.032, 1.995, -1.86], [0.012, 2.080, -1.98], [-0.012, 2.080, -1.98]],
      [[-0.022, 1.995, -2.02], [0.022, 1.995, -2.02], [0.006, 2.070, -2.05], [-0.006, 2.070, -2.05]]
    ], true, true, false), paint, [0, 0, 0], [0, 0, 0], 'detail');
  }
}
