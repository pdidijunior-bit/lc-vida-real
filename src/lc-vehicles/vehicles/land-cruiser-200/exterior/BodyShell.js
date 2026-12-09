import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from './LC200BodyProfile.js';

/**
 * Watertight Full-Size SUV Body Shell (zero panel gaps, zero coplanar z-fighting):
 * - Continuous curved front fenders & rear quarters with clean circular wheel-arch cutouts
 * - Raised SUV clearance (sill Y = 0.44m, archR = 0.508m around yAxle = 0.452m)
 * - Embedded muscular arch flares (-0.022m inboard tuck, +0.052m outward protrusion) & molded mudflaps
 * - Inboard structural B-pillar & D-pillar lower jambs + thick cantrails sealing every perimeter seam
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

    // Engine bay firewall, sculpted cowl deck & upper/lower radiator slam panels
    add('firewall', () => MeshBuilder.box(0.88, 0.44, 0.03), steel, [0, 0.92, 0.94]);
    add('cowl_deck', () => MeshBuilder.curvedPanelShell(14, 4, (u, v) => {
      const x = (0.5 - u) * 1.82;
      const z = 0.85 + v * 0.14;
      const y = 1.36 - (x * x) * 0.012 - v * 0.016;
      return [x, y, z];
    }, 0.032, true), cladding);
    add('rad_support', () => MeshBuilder.box(0.84, 0.05, 0.07), cladding, [0, 1.19, 2.38]);
    add('rad_lower_bar', () => MeshBuilder.box(0.80, 0.04, 0.06), steel, [0, 0.58, 2.38]);

    for (const side of [-1, 1]) {
      // Full-length structural rocker sill tucked behind doors & fenders (Y: 0.40..0.52, Z: -0.94..+0.92)
      add(`rocker_${side}`, () => MeshBuilder.curvedPanelShell(10, 4, (u, v) => {
        const z = side > 0 ? (0.92 - u * 1.86) : (-0.94 + u * 1.86);
        const y = 0.40 + v * 0.12;
        const x = side * (0.948 + Math.sin(v * Math.PI) * 0.024);
        return [x, y, z];
      }, 0.055, true), paint);

      add(`rocker_trim_${side}`, () => MeshBuilder.box(0.012, 0.016, 0.91), chrome, [side * 0.985, 0.47, -0.01], [0, 0, 0], 'medium');

      // Contoured full-length SUV running board (Y = 0.345..0.388)
      add(`step_board_${side}`, () => MeshBuilder.loftLoops([
        [[side * 0.85, 0.348, -0.91], [side * 1.03, 0.348, -0.89], [side * 1.03, 0.388, -0.89], [side * 0.85, 0.388, -0.91]],
        [[side * 0.85, 0.345, -0.80], [side * 1.06, 0.345, -0.80], [side * 1.06, 0.388, -0.80], [side * 0.85, 0.388, -0.80]],
        [[side * 0.85, 0.345, 0.78],  [side * 1.06, 0.345, 0.78],  [side * 1.06, 0.388, 0.78],  [side * 0.85, 0.388, 0.78]],
        [[side * 0.85, 0.348, 0.88],  [side * 1.03, 0.348, 0.86],  [side * 1.03, 0.388, 0.86],  [side * 0.85, 0.388, 0.88]]
      ].map(r => (side > 0 ? r : [r[1], r[0], r[3], r[2]])), true, true, false), cladding);
      add(`step_inlay_${side}`, () => MeshBuilder.box(0.062, 0.006, 0.82), silver, [side * 1.01, 0.390, -0.01], [0, 0, 0], 'medium');

      // Sculpted Front Fender with true circular wheel-arch cutout (Z: 0.895..2.42, Axle Z=1.425, R=0.508)
      add(`fender_sculpt_${side}`, () => MeshBuilder.fenderWithWheelCutout({
        side,
        zStart: 0.895,
        zEnd: 2.42,
        zAxle: 1.425,
        yAxle: 0.452,
        archRadius: 0.508,
        ySill: 0.44,
        yTopFn: (z) => P.beltY(z),
        xOuterFn: (y, z) => P.lowerSideX(y, z),
        thickness: 0.038,
        segs: 24
      }), paint);

      // Horizontal inboard fender top flange closing shutline gap along hood edges
      add(`fender_lip_${side}`, () => MeshBuilder.curvedPanelShell(10, 2, (u, v) => {
        const z = side > 0 ? (0.93 + u * 1.47) : (2.40 - u * 1.47);
        const y = P.beltY(z) - 0.016 - v * 0.008;
        const xEdge = P.lowerSideX(y, z);
        const x = side * (xEdge - 0.015 - v * 0.145);
        return [x, y, z];
      }, 0.018, false), cladding, [0, 0, 0], [0, 0, 0], 'medium');

      // Front fender inner engine apron + open-bottom arched wheel-well tub
      add(`fender_apron_${side}`, () => MeshBuilder.box(0.022, 0.28, 0.72), steel, [side * 0.68, 0.90, 1.62], [0, 0, 0], 'medium');
      add(`well_front_${side}`, () => MeshBuilder.wheelWellArchShell(
        side > 0 ? 0.68 : -0.995,
        side > 0 ? 0.995 : -0.68,
        0.505, -6, 186, 20
      ), cladding, [0, 0.452, 1.425], [0, 0, 0], 'medium');

      // Sculpted front wheel-arch flare (embedded -0.024m inside fender to prevent coplanar z-fighting)
      add(`arch_front_${side}`, () => MeshBuilder.wheelArchFlare(0.506, 0.588, 0.072, -10, 190, 24, side), paint, [side * 0.992, 0.452, 1.425]);

      // Front wheel-arch rear mudflap behind tire
      add(`mudflap_front_${side}`, () => MeshBuilder.chamferedPrism(0.095, 0.11, 0.022, 0.008), cladding, [side * 0.915, 0.34, 0.905], [0.06, 0, 0], 'medium');

      // Sculpted Rear Quarter Panel (Z: -2.44..-0.915, Axle Z=-1.425, R=0.508)
      add(`quarter_sculpt_${side}`, () => MeshBuilder.fenderWithWheelCutout({
        side,
        zStart: -2.44,
        zEnd: -0.915,
        zAxle: -1.425,
        yAxle: 0.452,
        archRadius: 0.508,
        ySill: 0.44,
        yTopFn: (z) => P.beltY(z),
        xOuterFn: (y, z) => P.lowerSideX(y, z),
        thickness: 0.042,
        segs: 24
      }), paint);

      add(`well_rear_${side}`, () => MeshBuilder.wheelWellArchShell(
        side > 0 ? 0.68 : -0.995,
        side > 0 ? 0.995 : -0.68,
        0.505, -6, 186, 20
      ), cladding, [0, 0.452, -1.425], [0, 0, 0], 'medium');
      add(`arch_rear_${side}`, () => MeshBuilder.wheelArchFlare(0.506, 0.588, 0.072, -10, 190, 24, side), paint, [side * 0.992, 0.452, -1.425]);
      add(`mudflap_rear_${side}`, () => MeshBuilder.chamferedPrism(0.105, 0.11, 0.024, 0.008), cladding, [side * 0.905, 0.34, -1.945], [0.05, 0, 0], 'medium');

      // Structural Lower B-Pillar jamb behind front/rear door seam (eliminates see-through door slit!)
      add(`b_pillar_lower_${side}`, () => MeshBuilder.curvedPanelShell(3, 8, (u, v) => {
        const y = 0.44 + v * 0.93;
        const z = side > 0 ? (0.028 - u * 0.066) : (-0.038 + u * 0.066);
        const x = side * (P.lowerSideX(y, z) - 0.024);
        return [x, y, z];
      }, 0.068, true), cladding);

      // Curved A-Pillar connecting cowl (Z=0.94, Y=1.35) seamlessly to roof front header (Z=0.46, Y=1.97)
      add(`pillar_a_${side}`, () => MeshBuilder.curvedPanelShell(4, 10, (u, v) => {
        const y = 1.35 + v * 0.625;
        const zC = 0.94 - v * 0.47;
        const z = zC + (side > 0 ? (0.048 - u * 0.096) : (-0.048 + u * 0.096));
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.065, true), paint);

      // Flush-glazed gloss-black B-Pillar (Z: -0.045..+0.035)
      add(`pillar_b_${side}`, () => MeshBuilder.curvedPanelShell(3, 8, (u, v) => {
        const y = 1.35 + v * 0.625;
        const z = side > 0 ? (0.038 - u * 0.088) : (-0.050 + u * 0.088);
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.056, true), cladding);

      // Structural C-Pillar separating rear door and rear quarter window (Z: -0.96..-0.87)
      add(`pillar_c_${side}`, () => MeshBuilder.curvedPanelShell(3, 8, (u, v) => {
        const y = 1.35 + v * 0.625;
        const zC = -0.92 - v * 0.04;
        const z = zC + (side > 0 ? (0.050 - u * 0.100) : (-0.050 + u * 0.100));
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.062, true), paint);

      // Broad signature D-Pillar framing rear hatch & quarter glass (Z: -2.44..-1.98)
      add(`pillar_d_${side}`, () => MeshBuilder.curvedPanelShell(4, 10, (u, v) => {
        const y = 1.35 + v * 0.615;
        const zFront = -1.98 - v * 0.15;
        const zBack = -2.44 + v * 0.09;
        const z = side > 0 ? (zFront + u * (zBack - zFront)) : (zBack + u * (zFront - zBack));
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.075, true), paint);

      // Full-height contoured D-pillar rear jamb bridging quarter/pillar_d seamlessly to tailgate frame (Y: 0.72..1.97)
      add(`pillar_d_jamb_${side}`, () => MeshBuilder.curvedPanelShell(3, 12, (u, v) => {
        const y = 0.72 + v * 1.25;
        const z = y <= 1.35 ? -2.44 : (-2.44 + ((y - 1.35) / 0.62) * 0.09);
        const xOuter = (y <= 1.36 ? P.lowerSideX(y, z) : P.upperSideX(y, z)) - 0.008;
        const xInner = y <= 1.36 ? 0.695 : (0.695 - ((y - 1.36) / 0.61) * 0.055);
        const x = side > 0
          ? (xInner + u * (xOuter - xInner))
          : -(xOuter - u * (xOuter - xInner));
        return [x, y, z];
      }, 0.115, false), paint);

      // Cantrail header beam connecting A-pillar to D-pillar along roof edge (eliminates hollow roof corner slit)
      add(`cantrail_${side}`, () => MeshBuilder.curvedPanelShell(14, 3, (u, v) => {
        const z = side > 0 ? (0.50 - u * 2.90) : (-2.40 + u * 2.90);
        const y = P.roofEdgeY(z) - 0.052 + v * 0.064;
        const x = side * P.upperSideX(y, z);
        return [x, y, z];
      }, 0.062, true), paint);

      // Continuous chrome beltline & upper arch molding around quarter window (matching LC300 reference)
      add(`belt_chrome_q_${side}`, () => MeshBuilder.box(0.012, 0.018, 0.56), chrome, [side * 0.962, 1.368, -1.52], [0.02, 0, 0], 'medium');
      add(`upper_chrome_q_${side}`, () => MeshBuilder.box(0.012, 0.016, 0.54), chrome, [side * 0.855, 1.938, -1.52], [0, 0, 0], 'medium');
    }

    // Watertight rear roof header & rear cargo sill threshold closing top/bottom tailgate perimeter
    add('rear_roof_header', () => MeshBuilder.curvedPanelShell(12, 3, (u, v) => {
      const xt = 1 - u * 2;
      const x = xt * 0.80;
      const z = -2.41 + v * 0.12;
      const y = 1.945 + (1 - xt * xt) * 0.038 + v * 0.012;
      return [x, y, z];
    }, 0.048, true), paint);
    add('rear_sill_apron', () => MeshBuilder.box(0.82, 0.055, 0.085), paint, [0, 0.79, -2.39]);

    // Left-side fuel filler door (+X = left rear quarter)
    add('fuel_door', () => MeshBuilder.chamferedPrism(0.008, 0.078, 0.092, 0.006), paint, [1.005, 1.12, -1.72], [0, 0, 0], 'detail');
  }
}
