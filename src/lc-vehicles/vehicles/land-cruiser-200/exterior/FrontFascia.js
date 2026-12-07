import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Reconstructed Late-Facelift LC200 VX-R Front Fascia:
 * - Full curved corner-wrapping bumper shell flush with front fenders
 * - Recessed trapezoidal air dam, satin black skid valence, fog lamp bezels & LED fog projectors
 * - Signature LC200 3-bar horizontal chrome grille with side wing blades piercing into headlamps
 * - Twin-projector LED headlamps + L-shaped DRL + outer amber indicator + curved clear lens
 */
export class FrontFascia {
  static build(vehicle, mats, cache) {
    const paint = mats.bodyPaint;
    const chrome = mats.chrome;
    const dark = mats.grilleDark;
    const cladding = mats.claddingBlack;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'primary') =>
      vehicle.createPart({
        name: `front_${key}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry(`lc200_front_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod
      });

    // Continuous curved wrap-around front bumper (Y: 0.34..0.74, Z wrapping from 2.26 at fenders to 2.475 at center)
    add('bumper_shell', () => MeshBuilder.curvedPanelShell(24, 6, (u, v) => {
      const t = u * 2 - 1; // -1 (right -X) .. +1 (left +X)
      const angle = t * 1.18;
      // Right-to-left (-X -> +X) and bottom-to-top (+Y) -> (-X->+X) x (+Y) ... wait:
      // u goes -1 -> +1 (dP/du = +X), v goes 0 -> 1 (dP/dv = +Y) => (+X) x (+Y) = +Z (forward)!
      const x = Math.sin(angle) * 0.955;
      const y = 0.34 + v * 0.40;
      const zCurve = 2.24 + Math.cos(angle) * 0.235 - (v > 0.6 ? (v - 0.6) * 0.035 : 0);
      return [x, y, zCurve];
    }, 0.042, true), paint);

    // Lower satin-black aerodynamic chin spoiler / off-road skid valence
    add('bumper_lip', () => MeshBuilder.curvedPanelShell(18, 4, (u, v) => {
      const t = u * 2 - 1;
      const angle = t * 1.05;
      const x = Math.sin(angle) * 0.90;
      const y = 0.295 + v * 0.075;
      const z = 2.22 + Math.cos(angle) * 0.235 - v * 0.01;
      return [x, y, z];
    }, 0.038, true), cladding);

    // Upper bumper corner shoulder caps under headlamps connecting to front fender cheeks
    for (const side of [-1, 1]) {
      add(`bumper_cheek_${side}`, () => MeshBuilder.curvedPanelShell(8, 4, (u, v) => {
        const s = side > 0 ? u : (1 - u);
        const x = side * (0.52 + s * 0.36);
        const y = 0.72 + v * 0.14;
        const z = 2.435 - s * 0.14;
        return [x, y, z];
      }, 0.035, true), paint);
    }

    // Recessed lower radiator grille & horizontal chrome ribs
    add('lower_intake', () => MeshBuilder.chamferedPrism(0.45, 0.088, 0.032, 0.012), dark, [0, 0.46, 2.455]);
    for (const ry of [0.425, 0.495]) {
      add(`lower_intake_rib_${ry}`, () => MeshBuilder.box(0.43, 0.012, 0.018), chrome, [0, ry, 2.468]);
    }

    // Fog lamp housings + chrome C-bezels on curved bumper corners
    for (const side of [-1, 1]) {
      const fx = side * 0.73;
      add(`fog_housing_${side}`, () => MeshBuilder.chamferedPrism(0.115, 0.078, 0.055, 0.02), cladding, [fx, 0.49, 2.385], [0, side * 0.32, 0]);
      add(`fog_bezel_${side}`, () => MeshBuilder.torus(0.048, 0.010, 16, 8, 'z'), chrome, [fx + side * 0.012, 0.49, 2.41], [0, side * 0.32, 0], 'detail');
      add(`fog_lamp_${side}`, () => MeshBuilder.cylinder('z', 0.036, 0.036, 0.018, 14), mats.drlEmitter, [fx + side * 0.012, 0.49, 2.406], [0, side * 0.32, 0]);
    }

    // Iconic LC200 Late-Facelift Hexagonal Chrome Grille Frame (Y: 0.73..1.11, X: ±0.46)
    add('grille_backing', () => MeshBuilder.chamferedPrism(0.45, 0.18, 0.032, 0.012), dark, [0, 0.92, 2.415]);
    add('grille_top_bar', () => MeshBuilder.chamferedPrism(0.47, 0.026, 0.036, 0.012), chrome, [0, 1.095, 2.445]);
    add('grille_bot_bar', () => MeshBuilder.chamferedPrism(0.41, 0.020, 0.034, 0.010), chrome, [0, 0.745, 2.45]);
    for (const side of [-1, 1]) {
      add(`grille_side_${side}`, () => MeshBuilder.chamferedPrism(0.022, 0.18, 0.032, 0.008), chrome, [side * 0.455, 0.92, 2.442], [0, side * 0.12, side * 0.16]);
    }
    // 3 signature bold horizontal chrome grille bars + outer wing extensions piercing into headlamps
    for (const barY of [0.83, 0.925, 1.02]) {
      add(`grille_bar_${barY}`, () => MeshBuilder.chamferedPrism(0.435, 0.016, 0.030, 0.008), chrome, [0, barY, 2.448]);
    }
    add('grille_wing_bar', () => MeshBuilder.chamferedPrism(0.70, 0.014, 0.022, 0.006), chrome, [0, 0.925, 2.456]);

    // 3-Ellipse Chrome Toyota Emblem
    add('emblem_outer', () => MeshBuilder.torus(0.068, 0.010, 20, 8, 'z'), chrome, [0, 0.94, 2.476]);
    add('emblem_vert', () => MeshBuilder.torus(0.052, 0.007, 16, 6, 'z'), chrome, [0, 0.94, 2.478], [0, 0, 0], 'detail');
    add('emblem_horiz', () => MeshBuilder.box(0.064, 0.011, 0.011), chrome, [0, 0.964, 2.478], [0, 0, 0], 'detail');

    // Front license plate mount
    add('plate_base', () => MeshBuilder.box(0.24, 0.062, 0.012), cladding, [0, 0.59, 2.475]);

    // Sculpted Twin-Projector LED Headlight Assemblies wrapping neatly onto front fender corners
    for (const side of [-1, 1]) {
      const hx = side * 0.695;
      const yaw = side * 0.28;
      add(`hl_bucket_${side}`, () => MeshBuilder.chamferedPrism(0.20, 0.11, 0.065, 0.02), dark, [hx, 0.955, 2.345], [0, yaw, 0]);
      // Chrome shroud rings + glowing LED projector optics
      add(`hl_shroud_out_${side}`, () => MeshBuilder.torus(0.044, 0.007, 16, 8, 'z'), chrome, [hx + side * 0.082, 0.968, 2.365], [0, yaw, 0], 'detail');
      add(`hl_proj_outer_${side}`, () => MeshBuilder.cylinder('z', 0.038, 0.034, 0.035, 16), mats.headlightEmitter, [hx + side * 0.082, 0.968, 2.362], [0, yaw, 0]);
      add(`hl_shroud_in_${side}`, () => MeshBuilder.torus(0.039, 0.006, 16, 8, 'z'), chrome, [hx - side * 0.035, 0.968, 2.398], [0, yaw, 0], 'detail');
      add(`hl_proj_inner_${side}`, () => MeshBuilder.cylinder('z', 0.034, 0.030, 0.035, 16), mats.headlightEmitter, [hx - side * 0.035, 0.968, 2.395], [0, yaw, 0]);
      // L-shaped lower DRL light blade
      add(`hl_drl_bot_${side}`, () => MeshBuilder.chamferedPrism(0.17, 0.012, 0.018, 0.004), mats.drlEmitter, [hx, 0.872, 2.382], [0, yaw, 0]);
      // Outer amber indicator module
      add(`hl_ind_${side}`, () => MeshBuilder.chamferedPrism(0.032, 0.044, 0.022, 0.006), side > 0 ? mats.indicatorLeftEmitter : mats.indicatorRightEmitter, [hx + side * 0.16, 0.955, 2.32], [0, yaw + side * 0.25, 0]);
      // Curved polycarbonate transparent outer lens
      add(`hl_lens_${side}`, () => MeshBuilder.chamferedPrism(0.205, 0.115, 0.030, 0.022), mats.headlightLens, [hx, 0.958, 2.388], [0, yaw, 0]);
    }
  }
}
