import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';
import { LC200BodyProfile as P } from '../exterior/LC200BodyProfile.js';

/**
 * 4 Functional Sculpted Side Doors for the LC200:
 * - Corner hinge pivots on leading pillar edge matched 1:1 to LC200BodyProfile
 * - Curved lower door skins sharing exact body waist crown & tumblehome with fenders/quarters
 * - Tinted curved door window panes & window frames inclined seamlessly along pillars
 * - Sculpted wing mirrors, chrome beltline & lower body molding, interior leather door cards & armrests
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
      { id: 'frontLeft',  side: 1,  isFront: true,  hinge: [0.92, 0.42, 0.93],  length: 0.91 },
      { id: 'frontRight', side: -1, isFront: true,  hinge: [-0.92, 0.42, 0.93], length: 0.91 },
      { id: 'rearLeft',   side: 1,  isFront: false, hinge: [0.92, 0.42, 0.00],  length: 0.94 },
      { id: 'rearRight',  side: -1, isFront: false, hinge: [-0.92, 0.42, 0.00], length: 0.94 }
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

      // Curved lower outer door skin flush-matched to body waist crown (Y_body: 0.42..1.245)
      add('outer_skin', () => MeshBuilder.curvedPanelShell(8, 8, (u, v) => {
        const zLocal = s > 0 ? (-0.004 - u * (len - 0.008)) : (-(len - 0.004) + u * (len - 0.008));
        const yBody = hy + v * 0.825;
        const zBody = hz + zLocal;
        const xLocal = s * P.lowerSideX(yBody, zBody) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.030, true), paint);

      // Lower body side chrome protective molding + beltline chrome trim
      add('chrome_strip', () => MeshBuilder.box(0.010, 0.018, len * 0.46), chrome, [s * 0.042, 0.14, cz], [0, 0, 0], 'medium');
      add('belt_chrome', () => MeshBuilder.box(0.010, 0.014, len * 0.48), chrome, [0.0, 0.825, cz], [0, 0, 0], 'medium');

      // Chrome exterior pull handle near trailing edge
      add('ext_handle', () => MeshBuilder.chamferedPrism(0.015, 0.019, 0.095, 0.006), chrome, [s * 0.025, 0.67, -len * 0.78], [0, 0, 0], 'medium');

      // Curved door window glass pane matching exact upper pillar tumblehome (Y_body: 1.245..1.81)
      add('window_glass', () => MeshBuilder.curvedPanelShell(8, 6, (u, v) => {
        const topLeadInset = d.isFront ? (v * 0.42) : 0.03;
        const zStart = -0.02 - topLeadInset;
        const zEnd = -len + 0.03;
        const zLocal = s > 0 ? (zStart + u * (zEnd - zStart)) : (zEnd + u * (zStart - zEnd));
        const yBody = 1.245 + v * 0.565;
        const zBody = hz + zLocal;
        const xLocal = s * (P.upperSideX(yBody, zBody) - 0.006) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.008, true), glass);

      // Upper window frame posts & top sash header matching tumblehome curve
      add('frame_rear_post', () => MeshBuilder.curvedPanelShell(2, 6, (u, v) => {
        const zLocal = s > 0 ? (-len + 0.028 - u * 0.024) : (-len + 0.004 + u * 0.024);
        const yBody = 1.245 + v * 0.575;
        const zBody = hz + zLocal;
        const xLocal = s * P.upperSideX(yBody, zBody) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.018, true), cladding, [0, 0, 0], [0, 0, 0], 'medium');

      add('frame_top_rail', () => MeshBuilder.curvedPanelShell(8, 2, (u, v) => {
        const zStart = d.isFront ? -0.43 : -0.015;
        const zEnd = -len + 0.015;
        const zLocal = s > 0 ? (zStart + u * (zEnd - zStart)) : (zEnd + u * (zStart - zEnd));
        const yBody = 1.81 + v * 0.026;
        const zBody = hz + zLocal;
        const xLocal = s * P.upperSideX(yBody, zBody) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.022, true), paint, [0, 0, 0], [0, 0, 0], 'medium');

      add('frame_front_post', () => MeshBuilder.curvedPanelShell(2, 6, (u, v) => {
        const leadZ = d.isFront ? (-0.015 - v * 0.42) : -0.015;
        const zLocal = s > 0 ? (leadZ - u * 0.022) : (leadZ - 0.022 + u * 0.022);
        const yBody = 1.245 + v * 0.575;
        const zBody = hz + zLocal;
        const xLocal = s * P.upperSideX(yBody, zBody) - hx;
        return [xLocal, yBody - hy, zLocal];
      }, 0.018, true), cladding, [0, 0, 0], [0, 0, 0], 'medium');

      // Interior leather door trim panel, walnut accent strip, padded armrest, speaker
      add('inner_card', () => MeshBuilder.chamferedPrism(0.022, 0.36, len * 0.46, 0.01), dash, [-s * 0.035, 0.41, cz], [0, 0, 0], 'medium');
      add('inner_leather', () => MeshBuilder.box(0.010, 0.16, len * 0.36), leather, [-s * 0.052, 0.46, cz], [0, 0, 0], 'medium');
      add('inner_wood', () => MeshBuilder.box(0.008, 0.022, len * 0.38), wood, [-s * 0.055, 0.65, cz], [0, 0, 0], 'detail');
      add('armrest', () => MeshBuilder.chamferedPrism(0.038, 0.024, 0.20, 0.008), leather, [-s * 0.072, 0.42, cz - 0.04], [0, 0, 0], 'medium');
      add('speaker', () => MeshBuilder.cylinder('x', 0.068, 0.068, 0.01, 14), cladding, [-s * 0.056, 0.18, -0.20], [0, 0, 0], 'detail');

      // Sculpted Side Wing Mirror on front doors
      if (d.isFront) {
        add('mirror_stalk', () => MeshBuilder.box(0.055, 0.022, 0.038), cladding, [s * 0.055, 0.85, -0.18], [0, 0, s * 0.22], 'medium');
        add('mirror_cap', () => MeshBuilder.chamferedPrism(0.072, 0.064, 0.048, 0.020), paint, [s * 0.135, 0.90, -0.19], [0, -s * 0.14, 0], 'medium');
        add('mirror_glass', () => MeshBuilder.box(0.060, 0.050, 0.006), chrome, [s * 0.135, 0.90, -0.238], [0, -s * 0.14, 0], 'detail');
        add('mirror_turn', () => MeshBuilder.box(0.044, 0.010, 0.012), s > 0 ? mats.indicatorLeftEmitter : mats.indicatorRightEmitter, [s * 0.145, 0.89, -0.142], [0, -s * 0.14, 0], 'detail');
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
