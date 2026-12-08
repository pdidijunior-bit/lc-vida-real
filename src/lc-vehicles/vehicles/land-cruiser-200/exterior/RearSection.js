import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Reconstructed Late-Facelift LC200 Rear Fascia:
 * - Curved corner-wrapping rear bumper flush with rear quarter panels
 * - Integrated skid valance, tow hitch cover, step sill pad & corner reflectors
 * - Sculpted wrap-around outer LED taillight pods matching D-pillar & quarter taper
 */
export class RearSection {
  static build(vehicle, mats, cache) {
    const paint = mats.bodyPaint;
    const cladding = mats.claddingBlack;
    const chrome = mats.chrome;
    const dark = mats.grilleDark;

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'primary') =>
      vehicle.createPart({
        name: `rear_${key}`,
        parentNode: vehicle.bodyNode,
        geometry: cache.getGeometry(`lc200_rear_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod
      });

    // Curved wrap-around rear bumper (outward normal -Z: u right->left (+X -> -X) => -X, v bottom->top (+Y): (-X)x(+Y) = -Z!)
    add('bumper_main', () => MeshBuilder.curvedPanelShell(22, 5, (u, v) => {
      const t = 1 - u * 2; // +1 (left +X) -> -1 (right -X)
      const angle = t * 1.15;
      const x = Math.sin(angle) * 0.945;
      const y = 0.35 + v * 0.36;
      const z = -2.23 - Math.cos(angle) * 0.24;
      return [x, y, z];
    }, 0.042, true), paint);

    // Lower satin-black rear skid valance, diffuser fins & center hitch cover
    add('bumper_valance', () => MeshBuilder.chamferedPrism(0.74, 0.058, 0.075, 0.022), cladding, [0, 0.352, -2.415]);
    add('hitch_cover', () => MeshBuilder.box(0.18, 0.064, 0.028), cladding, [0, 0.39, -2.468], [0, 0, 0], 'medium');
    for (const fx of [-0.42, -0.24, 0.24, 0.42]) {
      add(`diffuser_fin_${fx}`, () => MeshBuilder.box(0.022, 0.048, 0.055), dark, [fx, 0.33, -2.445], [0, 0, 0], 'detail');
    }

    // Upper bumper step protection sill pad & 70th Anniversary badge accent
    add('step_pad', () => MeshBuilder.box(0.70, 0.014, 0.068), cladding, [0, 0.712, -2.42], [0, 0, 0], 'medium');
    add('step_pad_chrome', () => MeshBuilder.box(0.68, 0.008, 0.014), chrome, [0, 0.714, -2.46], [0, 0, 0], 'detail');
    add('anniversary_70_badge', () => MeshBuilder.chamferedPrism(0.052, 0.022, 0.008, 0.003), mats.anniversaryCrimson ?? chrome, [-0.62, 0.92, -2.415], [0, 0, 0], 'detail');
    add('anniversary_70_trim', () => MeshBuilder.box(0.058, 0.026, 0.005), mats.anniversaryBronze ?? chrome, [-0.62, 0.92, -2.412], [0, 0, 0], 'detail');

    // Outer wrap-around LED taillight pods on rear quarter corners
    for (const side of [-1, 1]) {
      const tx = side * 0.785;
      const yaw = side * -0.26;
      add(`reflector_${side}`, () => MeshBuilder.box(0.11, 0.020, 0.014), mats.tailBrakeEmitter, [side * 0.72, 0.51, -2.455], [0, side * -0.18, 0], 'medium');
      add(`tl_housing_${side}`, () => MeshBuilder.chamferedPrism(0.135, 0.14, 0.072, 0.020), dark, [tx, 1.13, -2.33], [0, yaw, 0]);
      add(`tl_brake_${side}`, () => MeshBuilder.chamferedPrism(0.120, 0.082, 0.022, 0.006), mats.tailBrakeEmitter, [tx, 1.165, -2.368], [0, yaw, 0]);
      add(`tl_turn_${side}`, () => MeshBuilder.chamferedPrism(0.110, 0.034, 0.022, 0.006), side > 0 ? mats.indicatorLeftEmitter : mats.indicatorRightEmitter, [tx, 1.055, -2.368], [0, yaw, 0]);
      add(`tl_chrome_${side}`, () => MeshBuilder.box(0.120, 0.012, 0.024), chrome, [tx, 1.108, -2.372], [0, yaw, 0], 'detail');
    }
  }
}
