import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * 20-inch VX-R Twin-5-Spoke Alloy Rim Geometry:
 * - Stepped outer & inner bead barrel + lip flange
 * - Machined 10-spoke (5 split V-spokes) outer face
 * - Center hub cap, 5 chrome lug nuts, and valve stem
 */
export class AlloyRimGeometry {
  static buildRimFace(spec) {
    const rRim = spec.wheels.visualRimRadius ?? spec.wheels.rimRadius;
    const halfW = (spec.wheels.visualSectionWidth ?? spec.wheels.sectionWidth) * 0.44;
    const parts = [];

    // Outer stepped lip flange (lathe around X)
    parts.push(
      MeshBuilder.latheX([
        [halfW - 0.034, rRim - 0.024],
        [halfW + 0.008, rRim - 0.015],
        [halfW + 0.012, rRim + 0.004],
        [halfW - 0.008, rRim + 0.006],
        [halfW - 0.038, rRim - 0.018]
      ], 32, false, true)
    );

    // Center hub boss
    parts.push(
      MeshBuilder.cylinder('x', 0.078, 0.072, 0.056, 20, true, [halfW - 0.022, 0, 0])
    );

    // 6 Twin split-spokes radiating from center hub to outer lip (like reference LC300 alloy wheel)
    const spokeGroups = 6;
    for (let i = 0; i < spokeGroups; i++) {
      const baseAngle = (i * Math.PI * 2) / spokeGroups;
      for (const offsetRad of [-0.125, 0.125]) {
        const a = baseAngle + offsetRad * 0.68;
        const rMid = (0.070 + (rRim - 0.022)) * 0.5;
        const spokeLen = (rRim - 0.022) - 0.068;
        const raw = MeshBuilder.chamferedPrism(0.014, spokeLen * 0.5, 0.015, 0.004);
        parts.push(
          MeshBuilder.transformGeometry(
            raw,
            [halfW - 0.015, Math.cos(a) * rMid, Math.sin(a) * rMid],
            [a, 0, -0.09],
            [1, 1, 1]
          )
        );
      }
    }

    return MeshBuilder.merge(parts);
  }

  static buildInnerBarrel(spec) {
    const rRim = spec.wheels.visualRimRadius ?? spec.wheels.rimRadius;
    const halfW = (spec.wheels.visualSectionWidth ?? spec.wheels.sectionWidth) * 0.43;
    return MeshBuilder.latheX([
      [-halfW, rRim - 0.004],
      [-halfW + 0.02, rRim - 0.024],
      [0, rRim - 0.028],
      [halfW - 0.03, rRim - 0.022],
      [halfW - 0.03, rRim - 0.032],
      [-halfW, rRim - 0.014]
    ], 32, false, true);
  }

  static buildHardware(spec) {
    const halfW = (spec.wheels.visualSectionWidth ?? spec.wheels.sectionWidth) * 0.44;
    const rRim = spec.wheels.visualRimRadius ?? spec.wheels.rimRadius;
    const parts = [];

    // 5 chrome lug nuts on 5x150mm PCD circle
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5 + 0.314;
      const rPcd = 0.052;
      parts.push(
        MeshBuilder.cylinder('x', 0.009, 0.007, 0.024, 6, true, [
          halfW - 0.004,
          Math.cos(a) * rPcd,
          Math.sin(a) * rPcd
        ])
      );
    }

    // Center hub cap plate
    parts.push(
      MeshBuilder.cylinder('x', 0.034, 0.032, 0.012, 18, true, [halfW + 0.005, 0, 0])
    );

    // Valve stem near rim edge
    parts.push(
      MeshBuilder.cylinder('x', 0.005, 0.004, 0.026, 8, true, [halfW - 0.006, rRim - 0.028, 0])
    );

    return MeshBuilder.merge(parts);
  }
}
