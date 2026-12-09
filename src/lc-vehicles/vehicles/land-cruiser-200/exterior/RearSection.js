import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Watertight Rear Fascia Matched to Raised SUV Quarter Panels & Tailgate:
 * - Full curved wrap-around rear bumper (Y: 0.44..0.82)
 * - Flush wrap-around sculpted LED taillight pods cleanly bridging quarter & tailgate
 * - Integrated skid valance, tow hitch cover, step sill pad & corner reflectors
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

    // Curved wrap-around rear bumper (Y: 0.44..0.82, seamless against rear quarters)
    add('bumper_main', () => MeshBuilder.curvedPanelShell(24, 5, (u, v) => {
      const t = 1 - u * 2;
      const angle = t * 1.16;
      const x = Math.sin(angle) * 0.985;
      const y = 0.44 + v * 0.38;
      const z = -2.28 - Math.cos(angle) * 0.255;
      return [x, y, z];
    }, 0.048, true), paint);

    // Lower satin-black rear skid valance, diffuser fins & center hitch cover
    add('bumper_valance', () => MeshBuilder.chamferedPrism(0.76, 0.056, 0.075, 0.022), cladding, [0, 0.43, -2.47]);
    add('hitch_cover', () => MeshBuilder.box(0.18, 0.064, 0.028), cladding, [0, 0.47, -2.52], [0, 0, 0], 'medium');
    for (const fx of [-0.42, -0.24, 0.24, 0.42]) {
      add(`diffuser_fin_${fx}`, () => MeshBuilder.box(0.022, 0.048, 0.055), dark, [fx, 0.41, -2.50], [0, 0, 0], 'detail');
    }

    // Upper bumper step protection sill pad & VX-R trim badge
    add('step_pad', () => MeshBuilder.box(0.74, 0.014, 0.068), cladding, [0, 0.822, -2.475], [0, 0, 0], 'medium');
    add('step_pad_chrome', () => MeshBuilder.box(0.72, 0.008, 0.014), chrome, [0, 0.824, -2.515], [0, 0, 0], 'detail');
    add('anniversary_70_badge', () => MeshBuilder.chamferedPrism(0.052, 0.022, 0.008, 0.003), mats.anniversaryCrimson ?? chrome, [-0.66, 1.03, -2.49], [0, 0, 0], 'detail');
    add('anniversary_70_trim', () => MeshBuilder.box(0.058, 0.026, 0.005), mats.anniversaryBronze ?? chrome, [-0.66, 1.03, -2.487], [0, 0, 0], 'detail');

    // Flush wrap-around LED taillight pods aligned tightly to D-pillar / quarter edge & tailgate lamp
    for (const side of [-1, 1]) {
      const tx = side * 0.818;
      const yaw = side * -0.16;
      add(`reflector_${side}`, () => MeshBuilder.box(0.11, 0.020, 0.014), mats.tailBrakeEmitter, [side * 0.74, 0.59, -2.515], [0, side * -0.18, 0], 'medium');
      add(`tl_housing_${side}`, () => MeshBuilder.chamferedPrism(0.125, 0.125, 0.065, 0.018), dark, [tx, 1.32, -2.425], [0, yaw, 0]);
      add(`tl_brake_${side}`, () => MeshBuilder.chamferedPrism(0.112, 0.072, 0.024, 0.006), mats.tailBrakeEmitter, [tx, 1.355, -2.462], [0, yaw, 0]);
      add(`tl_turn_${side}`, () => MeshBuilder.chamferedPrism(0.105, 0.032, 0.024, 0.006), side > 0 ? mats.indicatorLeftEmitter : mats.indicatorRightEmitter, [tx, 1.252, -2.462], [0, yaw, 0]);
      add(`tl_chrome_${side}`, () => MeshBuilder.box(0.112, 0.012, 0.024), chrome, [tx, 1.300, -2.466], [0, yaw, 0], 'detail');
    }
  }
}
