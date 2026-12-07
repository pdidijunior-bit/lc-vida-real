import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from './LC200BodyProfile.js';

/**
 * Reconstructed LC200 Body Shell:
 * - Continuous curved front fenders & rear quarter panels with true semi-circular wheel-arch cutouts
 * - Open-bottom upper wheel-well liners tucked cleanly behind the fender arches (never below sill)
 * - Sculpted muscular wheel-arch flares reaching true 1.980 m stance width
 * - Rocker sills & contoured running boards with tapered end caps
 * - Curved A, B, C, and D structural pillars flush-matched to greenhouse tumblehome
 */
export class BodyShell {
  static build(vehicle, mats, cache) {
    const paint = mats.bodyPaint;
    const cladding = mats.claddingBlack;
    const chrome = mats.chrome;
    const steel = mats.chassisSteel;
    const silver = mats.alloyRim;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'primary') =>
      vehicle.createPart({
        name: `body_${key}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry(`lc200_body_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod
      });

    // Engine bay firewall, sculpted cowl deck & upper radiator support core
    add('firewall', () => MeshBuilder.box(0.84, 0.37, 0.03), steel, [0, 0.85, 0.94]);
    add('cowl_deck', () => MeshBuilder.curvedPanelShell(12, 4, (u, v) => {
      const x = (0.5 - u) * 1.72;
      const z = 0.86 + v * 0.14;
      const y = 1.245 - (x * x) * 0.015 - v * 0.018;
      return [x, y, z];
    }, 0.025, true), cladding);
    add('rad_support', () => MeshBuilder.box(0.78, 0.04, 0.05), steel, [0, 1.04, 2.32]);

    for (const side of [-1, 1]) {
      // Lower structural rocker sill spanning between front & rear arches (Z: -0.95..+0.95)
      add(`rocker_${side}`, () => MeshBuilder.curvedPanelShell(10, 4, (u, v) => {
        const z = side > 0 ? (0.95 - u * 1.90) : (-0.95 + u * 1.90);
        const y = 0.305 + v * 0.115;
        const x = side * (0.905 + Math.sin(v * Math.PI) * 0.025);
        return [x, y, z];
      }, 0.045, true), paint);

      add(`rocker_trim_${side}`, () => MeshBuilder.box(0.012, 0.016, 0.94), chrome, [side * 0.935, 0.40, 0.0], [0, 0, 0], 'medium');

      // Contoured full-length running board (Y = 0.295) with tapered front/rear end caps
      add(`step_board_${side}`, () => MeshBuilder.loftLoops([
        [[side * 0.85, 0.275, -0.94], [side * 0.97, 0.275, -0.92], [side * 0.97, 0.308, -0.92], [side * 0.85, 0.308, -0.94]],
        [[side * 0.85, 0.272, -0.84], [side * 1.00, 0.272, -0.84], [side * 1.00, 0.308, -0.84], [side * 0.85, 0.308, -0.84]],
        [[side * 0.85, 0.272, 0.84],  [side * 1.00, 0.272, 0.84],  [side * 1.00, 0.308, 0.84],  [side * 0.85, 0.308, 0.84]],
        [[side * 0.85, 0.275, 0.94],  [side * 0.97, 0.275, 0.92],  [side * 0.97, 0.308, 0.92],  [side * 0.85, 0.308, 0.94]]
      ].map(r => (side > 0 ? r : [r[1], r[0], r[3], r[2]])), true, true, false), cladding);
      add(`step_inlay_${side}`, () => MeshBuilder.box(0.068, 0.006, 0.85), silver, [side * 0.955, 0.310, 0.0], [0, 0, 0], 'medium');

      // Sculpted Front Fender with true circular wheel-arch cutout (Z: 0.93..2.36, Axle Z=1.425)
      add(`fender_sculpt_${side}`, () => MeshBuilder.fenderWithWheelCutout({
        side,
        zStart: 0.93,
        zEnd: 2.34,
        zAxle: 1.425,
        yAxle: 0.405,
        archRadius: 0.455,
        ySill: 0.35,
        yTopFn: (z) => P.beltY(z),
        xOuterFn: (y, z, isArch) => P.lowerSideX(y, z) + (isArch ? 0.022 : 0),
        thickness: 0.032,
        segs: 22
      }), paint);

      // Front Fender inner engine apron + open-bottom wheel-well tub (nested cleanly inside arch!)
      add(`fender_apron_${side}`, () => MeshBuilder.box(0.018, 0.26, 0.64), steel, [side * 0.66, 0.82, 1.56], [0, 0, 0], 'medium');
      add(`well_front_${side}`, () => MeshBuilder.wheelWellArchShell(
        side > 0 ? 0.66 : -0.94,
        side > 0 ? 0.94 : -0.66,
        0.46, -12, 192, 18
      ), cladding, [0, 0.405, 1.425], [0, 0, 0], 'medium');

      // Sculpted muscular front wheel-arch flare (outer stance reaching ±0.990m)
      add(`arch_front_${side}`, () => MeshBuilder.wheelArchFlare(0.455, 0.54, 0.048, -12, 192, 22, side), paint, [side * 0.942, 0.405, 1.425]);

      // Sculpted Rear Quarter Panel with circular wheel-arch cutout (Z: -2.36..-0.94, Axle Z=-1.425)
      add(`quarter_sculpt_${side}`, () => MeshBuilder.fenderWithWheelCutout({
        side,
        zStart: -2.35,
        zEnd: -0.94,
        zAxle: -1.425,
        yAxle: 0.405,
        archRadius: 0.455,
        ySill: 0.36,
        yTopFn: (z) => P.beltY(z),
        xOuterFn: (y, z, isArch) => P.lowerSideX(y, z) + (isArch ? 0.022 : 0),
        thickness: 0.034,
        segs: 22
      }), paint);

      add(`well_rear_${side}`, () => MeshBuilder.wheelWellArchShell(
        side > 0 ? 0.66 : -0.94,
        side > 0 ? 0.94 : -0.66,
        0.46, -12, 192, 18
      ), cladding, [0, 0.405, -1.425], [0, 0, 0], 'medium');
      add(`arch_rear_${side}`, () => MeshBuilder.wheelArchFlare(0.455, 0.54, 0.048, -12, 192, 22, side), paint, [side * 0.942, 0.405, -1.425]);

      // Curved A-Pillar connecting cowl (Z=0.94, Y=1.245) cleanly to roof front header (Z=0.45, Y=1.845)
      add(`pillar_a_${side}`, () => MeshBuilder.curvedPanelShell(4, 10, (u, v) => {
        const y = 1.245 + v * 0.60;
        const zC = 0.92 - v * 0.46;
        const z = zC + (side > 0 ? (0.04 - u * 0.08) : (-0.04 + u * 0.08));
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.052, true), paint);

      // Flush-glazed gloss-black B-Pillar (Z: -0.02..+0.04)
      add(`pillar_b_${side}`, () => MeshBuilder.curvedPanelShell(3, 8, (u, v) => {
        const y = 1.245 + v * 0.595;
        const z = side > 0 ? (0.045 - u * 0.075) : (-0.03 + u * 0.075);
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.038, true), cladding);

      // Structural C-Pillar separating rear door and rear quarter window (Z: -0.98..-0.90)
      add(`pillar_c_${side}`, () => MeshBuilder.curvedPanelShell(3, 8, (u, v) => {
        const y = 1.245 + v * 0.595;
        const zC = -0.94 - v * 0.04;
        const z = zC + (side > 0 ? (0.045 - u * 0.09) : (-0.045 + u * 0.09));
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.046, true), paint);

      // Swept broad signature D-Pillar framing rear hatch & quarter glass (Z: -2.30..-2.02)
      add(`pillar_d_${side}`, () => MeshBuilder.curvedPanelShell(4, 10, (u, v) => {
        const y = 1.245 + v * 0.585;
        const zFront = -2.01 - v * 0.14;
        const zBack = -2.34 + v * 0.09;
        const z = side > 0 ? (zFront + u * (zBack - zFront)) : (zBack + u * (zFront - zBack));
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.055, true), paint);

      // Cantrail header beam connecting A-pillar to D-pillar along roof edge
      add(`cantrail_${side}`, () => MeshBuilder.curvedPanelShell(12, 3, (u, v) => {
        const z = side > 0 ? (0.48 - u * 2.74) : (-2.26 + u * 2.74);
        const y = P.roofEdgeY(z) - 0.03 + v * 0.042;
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.045, true), paint);

      // Chrome beltline molding along quarter window base
      add(`belt_chrome_q_${side}`, () => MeshBuilder.box(0.012, 0.016, 0.52), chrome, [side * 0.916, 1.255, -1.52], [0, 0, 0], 'medium');
    }

    // Left-side fuel filler door (+X = left rear quarter)
    add('fuel_door', () => MeshBuilder.chamferedPrism(0.008, 0.075, 0.090, 0.006), paint, [0.955, 1.03, -1.72], [0, 0, 0], 'detail');
  }
}
