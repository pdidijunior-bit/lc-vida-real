import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Modern Flagship Black SUV Front Fascia (Reference-Matched LC300/VX-R Aesthetic):
 * - Bold 4-bar horizontal chrome/silver grille with dark recessed honeycomb core & prominent 3-ellipse Toyota emblem
 * - Wide horizontal triple-projector LED headlamps + full-width bright white DRL blade
 * - Stacked dark horizontal side-intake louver vents under headlamps connecting into sculpted bumper ducts
 * - Muscular full-width wrap-around black bumper + lower aerodynamic splitter lip + LED fog projectors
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

    // Continuous curved wrap-around front bumper flush with fenders (Y: 0.43..0.88)
    add('bumper_shell', () => MeshBuilder.curvedPanelShell(24, 6, (u, v) => {
      const t = u * 2 - 1;
      const angle = t * 1.16;
      const x = Math.sin(angle) * 0.99;
      const y = 0.43 + v * 0.45;
      const zCurve = 2.26 + Math.cos(angle) * 0.275 - (v > 0.65 ? (v - 0.65) * 0.025 : 0);
      return [x, y, zCurve];
    }, 0.048, true), paint);

    // Lower gloss-black aerodynamic chin lip / front splitter matching reference SUV stance
    add('bumper_lip', () => MeshBuilder.curvedPanelShell(20, 4, (u, v) => {
      const t = u * 2 - 1;
      const angle = t * 1.08;
      const x = Math.sin(angle) * 0.955;
      const y = 0.378 + v * 0.068;
      const z = 2.26 + Math.cos(angle) * 0.288 - v * 0.008;
      return [x, y, z];
    }, 0.044, true), paint);

    // Upper bumper corner cheek extensions bridging seamlessly into front fender fronts
    for (const side of [-1, 1]) {
      add(`bumper_cheek_${side}`, () => MeshBuilder.curvedPanelShell(8, 4, (u, v) => {
        const s = side > 0 ? u : (1 - u);
        const x = side * (0.50 + s * 0.41);
        const y = 0.85 + v * 0.26;
        const z = 2.51 - s * 0.16;
        return [x, y, z];
      }, 0.042, true), paint);
    }

    // Recessed lower wide radiator intake & brushed aero trim bar
    add('lower_intake', () => MeshBuilder.chamferedPrism(0.46, 0.092, 0.036, 0.012), dark, [0, 0.56, 2.52]);
    for (const ry of [0.515, 0.605]) {
      add(`lower_intake_rib_${ry}`, () => MeshBuilder.box(0.44, 0.012, 0.020), cladding, [0, ry, 2.534]);
    }

    // Sculpted corner fog-lamp intake ducts with twin horizontal louvers & LED fog projector
    for (const side of [-1, 1]) {
      const fx = side * 0.765;
      add(`fog_housing_${side}`, () => MeshBuilder.chamferedPrism(0.145, 0.095, 0.055, 0.018), dark, [fx, 0.59, 2.435], [0, side * 0.34, 0]);
      add(`fog_vane_a_${side}`, () => MeshBuilder.box(0.135, 0.012, 0.024), paint, [fx + side * 0.006, 0.625, 2.462], [0, side * 0.34, 0]);
      add(`fog_vane_b_${side}`, () => MeshBuilder.box(0.135, 0.010, 0.024), chrome, [fx + side * 0.006, 0.555, 2.462], [0, side * 0.34, 0]);
      add(`fog_bezel_${side}`, () => MeshBuilder.torus(0.036, 0.008, 16, 8, 'z'), chrome, [fx + side * 0.042, 0.59, 2.455], [0, side * 0.34, 0], 'detail');
      add(`fog_lamp_${side}`, () => MeshBuilder.cylinder('z', 0.028, 0.028, 0.018, 14), mats.drlEmitter, [fx + side * 0.042, 0.59, 2.451], [0, side * 0.34, 0]);
    }

    // Signature Bold 4-Bar Horizontal Chrome/Silver Grille Frame (Y: 0.85..1.21, X: ±0.50)
    add('grille_backing', () => MeshBuilder.chamferedPrism(0.50, 0.185, 0.036, 0.012), dark, [0, 1.03, 2.475]);
    add('grille_top_bar', () => MeshBuilder.chamferedPrism(0.51, 0.024, 0.038, 0.010), chrome, [0, 1.205, 2.505]);
    add('grille_bot_bar', () => MeshBuilder.chamferedPrism(0.46, 0.020, 0.036, 0.010), chrome, [0, 0.855, 2.508]);
    for (const side of [-1, 1]) {
      add(`grille_side_${side}`, () => MeshBuilder.chamferedPrism(0.022, 0.185, 0.034, 0.008), chrome, [side * 0.495, 1.03, 2.502], [0, side * 0.10, side * 0.10]);
    }
    // 4 signature crisp horizontal chrome/silver grille slats matching black reference SUV
    for (const barY of [0.895, 0.985, 1.075, 1.165]) {
      add(`grille_bar_${barY}`, () => MeshBuilder.chamferedPrism(0.48, 0.015, 0.032, 0.007), chrome, [0, barY, 2.515]);
    }

    // Central dark-rimmed medallion bezel + prominent 3-ellipse chrome Toyota emblem
    add('emblem_disc', () => MeshBuilder.cylinder('z', 0.088, 0.088, 0.024, 24), cladding, [0, 1.045, 2.522]);
    add('emblem_outer', () => MeshBuilder.torus(0.078, 0.011, 24, 8, 'z'), chrome, [0, 1.045, 2.536]);
    add('emblem_vert', () => MeshBuilder.torus(0.060, 0.008, 18, 6, 'z'), chrome, [0, 1.045, 2.538], [0, 0, 0], 'detail');
    add('emblem_horiz', () => MeshBuilder.box(0.072, 0.013, 0.012), chrome, [0, 1.072, 2.538], [0, 0, 0], 'detail');

    // Front license plate mount
    add('plate_base', () => MeshBuilder.box(0.24, 0.062, 0.014), cladding, [0, 0.65, 2.538]);

    // Sleek Horizontal Multi-Projector LED Headlights + Stacked Side Intake Louvers (exact LC300 match!)
    for (const side of [-1, 1]) {
      const hx = side * 0.725;
      const yaw = side * 0.25;
      add(`hl_bucket_${side}`, () => MeshBuilder.chamferedPrism(0.215, 0.078, 0.065, 0.018), dark, [hx, 1.145, 2.430], [0, yaw, 0]);
      // Triple-cube LED projector optics
      add(`hl_shroud_out_${side}`, () => MeshBuilder.torus(0.032, 0.006, 16, 8, 'z'), chrome, [hx + side * 0.115, 1.158, 2.432], [0, yaw, 0], 'detail');
      add(`hl_proj_outer_${side}`, () => MeshBuilder.cylinder('z', 0.028, 0.025, 0.032, 16), mats.headlightEmitter, [hx + side * 0.115, 1.158, 2.429], [0, yaw, 0]);
      add(`hl_proj_mid_${side}`, () => MeshBuilder.cylinder('z', 0.026, 0.024, 0.032, 16), mats.headlightEmitter, [hx + side * 0.018, 1.158, 2.456], [0, yaw, 0]);
      add(`hl_shroud_in_${side}`, () => MeshBuilder.torus(0.030, 0.005, 16, 8, 'z'), chrome, [hx - side * 0.078, 1.158, 2.478], [0, yaw, 0], 'detail');
      add(`hl_proj_inner_${side}`, () => MeshBuilder.cylinder('z', 0.026, 0.024, 0.032, 16), mats.headlightEmitter, [hx - side * 0.078, 1.158, 2.475], [0, yaw, 0]);
      // Crisp full-width horizontal LED DRL bar along bottom edge of headlamp
      add(`hl_drl_bot_${side}`, () => MeshBuilder.chamferedPrism(0.205, 0.013, 0.020, 0.004), mats.drlEmitter, [hx, 1.092, 2.464], [0, yaw, 0]);
      // Outer amber indicator module
      add(`hl_ind_${side}`, () => MeshBuilder.chamferedPrism(0.028, 0.042, 0.022, 0.006), side > 0 ? mats.indicatorLeftEmitter : mats.indicatorRightEmitter, [hx + side * 0.185, 1.145, 2.388], [0, yaw + side * 0.25, 0]);
      // Clear outer lens
      add(`hl_lens_${side}`, () => MeshBuilder.chamferedPrism(0.220, 0.082, 0.028, 0.018), mats.headlightLens, [hx, 1.148, 2.468], [0, yaw, 0]);

      // Stacked dark horizontal side-intake louver vents directly underneath each headlight
      const lx = side * 0.655;
      add(`side_vent_frame_${side}`, () => MeshBuilder.chamferedPrism(0.115, 0.105, 0.034, 0.010), dark, [lx, 0.96, 2.458], [0, side * 0.18, 0]);
      for (let k = 0; k < 4; k++) {
        const ly = 0.89 + k * 0.046;
        add(`side_vent_slat_${side}_${k}`, () => MeshBuilder.box(0.108, 0.010, 0.022), paint, [lx + side * 0.005, ly, 2.476], [0, side * 0.18, 0], 'medium');
      }
    }
  }
}
