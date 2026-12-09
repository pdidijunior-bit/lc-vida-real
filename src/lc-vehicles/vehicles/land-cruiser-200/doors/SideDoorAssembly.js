import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from '../exterior/LC200BodyProfile.js';

/**
 * 4 Functional Sculpted Side Doors for the LC200/300 Stance:
 * - Hinge geometry aligned 1:1 with BodyShell fenders/quarters (zero door-pillar gaps)
 * - Window glass & door window sash tucked -0.014m..-0.018m inboard of structural pillars (zero z-fighting dots!)
 * - Continuous luxury chrome window trim surround & sleek chrome-capped door mirrors
 * - Tall interior luxury leather door cards & armrests matched to raised SUV beltline
 */
export class SideDoorAssembly {
  static buildAll(vehicle, mats, cache) {
    const paint = mats.bodyPaint;
    const chrome = mats.chrome;
    const cladding = mats.claddingBlack;
    const leather = mats.seatLeather;
    const dash = mats.dashDark;
    const wood = mats.woodTrim;
    const glass = mats.cabinGlass;

    const specs = [
      { id: 'frontLeft',  side: 1,  isFront: true,  hinge: [0.97, 0.44, 0.895],  length: 0.905 },
      { id: 'frontRight', side: -1, isFront: true,  hinge: [-0.97, 0.44, 0.895], length: 0.905 },
      { id: 'rearLeft',   side: 1,  isFront: false, hinge: [0.97, 0.44, -0.015], length: 0.900 },
      { id: 'rearRight',  side: -1, isFront: false, hinge: [-0.97, 0.44, -0.015], length: 0.900 }
    ];

    const doors = {};

    for (const d of specs) {
      const hingeNode = new VehicleNode(`door_hinge_${d.id}`);
      hingeNode.setPosition(d.hinge[0], d.hinge[1], d.hinge[2]);
      vehicle.bodyNode.addChild(hingeNode);

      const s = d.side;
      const len = d.length;
      const cz = -len * 0.5;
      const tag = d.isFront ? 'f' : 'r';
      const hx = d.hinge[0];
      const hy = d.hinge[1];
      const hz = d.hinge[2];

      const add = (partKey, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'primary') =>
        vehicle.createPart({
          name: `door_${d.id}_${partKey}`,
          parentNode: hingeNode,
          geometry: cache.getGeometry(`lc200_door_${tag}_${s}_${partKey}`, buildFn),
          material,
          position: pos,
          rotation: rot,
          lod
        });

      // Curved lower outer door skin flush-matched to body waist crown (Y_body: 0.445..1.36)
      add('outer_skin', () => MeshBuilder.curvedPanelShell(8, 8, (u, v) => {
        const zLocal = s > 0 ? (-0.002 - u * (len - 0.004)) : (-(len - 0.002) + u * (len - 0.004));
        const yBody = hy + 0.005 + v * 0.915;
        const zBody = hz + zLocal;
        const xLocal = s * P.lowerSideX(yBody, zBody) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.032, true), paint);

      // Lower body side chrome protective molding + continuous beltline chrome trim
      add('chrome_strip', () => MeshBuilder.box(0.010, 0.016, len * 0.46), chrome, [s * 0.044, 0.16, cz], [0, 0, 0], 'medium');
      add('belt_chrome', () => MeshBuilder.box(0.011, 0.016, len * 0.49), chrome, [s * 0.006, 0.922, cz], [0, 0, 0], 'medium');

      // Chrome exterior pull handle near trailing edge
      add('ext_handle', () => MeshBuilder.chamferedPrism(0.016, 0.020, 0.098, 0.006), chrome, [s * 0.032, 0.74, -len * 0.78], [0, 0, 0], 'medium');

      // Curved door window glass recessed -0.014m inboard of structural pillars (zero z-fighting!)
      add('window_glass', () => MeshBuilder.curvedPanelShell(8, 6, (u, v) => {
        const topLeadInset = d.isFront ? (v * 0.44) : 0.025;
        const zStart = -0.02 - topLeadInset;
        const zEnd = -len + 0.025;
        const zLocal = s > 0 ? (zStart + u * (zEnd - zStart)) : (zEnd + u * (zStart - zEnd));
        const yBody = 1.36 + v * 0.59;
        const zBody = hz + zLocal;
        const xLocal = s * (P.upperSideX(yBody, zBody) - 0.014) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.008, true), glass);

      // Inner window sash frames strictly inboard (-0.018m) of structural BodyShell pillars
      add('frame_rear_post', () => MeshBuilder.curvedPanelShell(2, 6, (u, v) => {
        const zLocal = s > 0 ? (-len + 0.028 - u * 0.022) : (-len + 0.006 + u * 0.022);
        const yBody = 1.36 + v * 0.595;
        const zBody = hz + zLocal;
        const xLocal = s * (P.upperSideX(yBody, zBody) - 0.018) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.018, true), cladding, [0, 0, 0], [0, 0, 0], 'medium');

      add('frame_top_rail', () => MeshBuilder.curvedPanelShell(8, 2, (u, v) => {
        const zStart = d.isFront ? -0.45 : -0.015;
        const zEnd = -len + 0.015;
        const zLocal = s > 0 ? (zStart + u * (zEnd - zStart)) : (zEnd + u * (zStart - zEnd));
        const yBody = 1.94 + v * 0.024;
        const zBody = hz + zLocal;
        const xLocal = s * (P.upperSideX(yBody, zBody) - 0.018) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.022, true), paint, [0, 0, 0], [0, 0, 0], 'medium');

      // Upper window frame chrome strip matching reference SUV
      add('frame_chrome_top', () => MeshBuilder.curvedPanelShell(8, 2, (u, v) => {
        const zStart = d.isFront ? -0.45 : -0.010;
        const zEnd = -len + 0.010;
        const zLocal = s > 0 ? (zStart + u * (zEnd - zStart)) : (zEnd + u * (zStart - zEnd));
        const yBody = 1.936 + v * 0.015;
        const zBody = hz + zLocal;
        const xLocal = s * (P.upperSideX(yBody, zBody) + 0.004) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.010, false), chrome, [0, 0, 0], [0, 0, 0], 'medium');

      add('frame_front_post', () => MeshBuilder.curvedPanelShell(2, 6, (u, v) => {
        const leadZ = d.isFront ? (-0.015 - v * 0.44) : -0.015;
        const zLocal = s > 0 ? (leadZ - u * 0.022) : (leadZ - 0.022 + u * 0.022);
        const yBody = 1.36 + v * 0.595;
        const zBody = hz + zLocal;
        const xLocal = s * (P.upperSideX(yBody, zBody) - 0.018) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.018, true), cladding, [0, 0, 0], [0, 0, 0], 'medium');

      // Taller luxury interior leather door card, walnut wood trim, padded armrest, speaker & lock pull
      add('inner_card', () => MeshBuilder.chamferedPrism(0.024, 0.41, len * 0.47, 0.01), dash, [-s * 0.036, 0.46, cz], [0, 0, 0], 'medium');
      add('inner_leather', () => MeshBuilder.box(0.012, 0.19, len * 0.38), leather, [-s * 0.054, 0.50, cz], [0, 0, 0], 'medium');
      add('inner_wood', () => MeshBuilder.box(0.008, 0.024, len * 0.40), wood, [-s * 0.058, 0.72, cz], [0, 0, 0], 'detail');
      add('armrest', () => MeshBuilder.chamferedPrism(0.042, 0.026, 0.22, 0.009), leather, [-s * 0.076, 0.46, cz - 0.04], [0, 0, 0], 'medium');
      add('speaker', () => MeshBuilder.cylinder('x', 0.072, 0.072, 0.01, 14), cladding, [-s * 0.058, 0.22, -0.20], [0, 0, 0], 'detail');

      // Sleek Chrome-Capped Door Wing Mirror (like reference SUV)
      if (d.isFront) {
        add('mirror_stalk', () => MeshBuilder.box(0.058, 0.024, 0.040), cladding, [s * 0.056, 0.94, -0.17], [0, 0, s * 0.20], 'medium');
        add('mirror_cap', () => MeshBuilder.chamferedPrism(0.078, 0.066, 0.052, 0.024), chrome, [s * 0.142, 0.99, -0.18], [0, -s * 0.15, 0], 'medium');
        add('mirror_base', () => MeshBuilder.chamferedPrism(0.074, 0.020, 0.048, 0.014), paint, [s * 0.138, 0.935, -0.18], [0, -s * 0.15, 0], 'medium');
        add('mirror_glass', () => MeshBuilder.box(0.064, 0.052, 0.006), chrome, [s * 0.142, 0.99, -0.232], [0, -s * 0.15, 0], 'detail');
        add('mirror_turn', () => MeshBuilder.box(0.048, 0.010, 0.012), s > 0 ? mats.indicatorLeftEmitter : mats.indicatorRightEmitter, [s * 0.152, 0.985, -0.130], [0, -s * 0.15, 0], 'detail');
      }

      doors[d.id] = {
        id: d.id,
        side: s,
        hingeNode,
        closedAngle: 0,
        openAngle: s > 0 ? -1.14 : 1.14
      };
    }

    return doors;
  }
}
