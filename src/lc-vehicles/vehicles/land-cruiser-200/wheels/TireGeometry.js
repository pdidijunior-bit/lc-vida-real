import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Procedural 285/50R20 Tire Geometry:
 * - Rounded shoulder & curved sidewall carcass (lathe around X)
 * - Outer tread crown with circumferential ribs & 3D staggered shoulder tread lugs
 * - Annular sidewall disc rings with polar UVs aligned to LC200Textures.tireSidewall curved text
 */
export class TireGeometry {
  static buildTreadAndCarcass(spec) {
    const rRim = spec.wheels.visualRimRadius ?? spec.wheels.rimRadius;
    const rOut = spec.wheels.visualOuterRadius ?? spec.wheels.outerRadius;
    const halfW = (spec.wheels.visualSectionWidth ?? spec.wheels.sectionWidth) * 0.5;
    const rShoulder = rOut - 0.022;
    const rMidWall = rRim + (rOut - rRim) * 0.52;

    // Cross-section from inner bead (-X) around rounded crown to outer bead (+X)
    const profile = [
      [-halfW * 0.84, rRim + 0.004],
      [-halfW * 0.96, rRim + 0.048],
      [-halfW * 1.02, rMidWall],
      [-halfW * 0.96, rShoulder],
      [-halfW * 0.80, rOut - 0.005],
      [-halfW * 0.42, rOut - 0.003],
      [0, rOut - 0.002],
      [halfW * 0.42, rOut - 0.003],
      [halfW * 0.80, rOut - 0.005],
      [halfW * 0.96, rShoulder],
      [halfW * 1.02, rMidWall],
      [halfW * 0.96, rRim + 0.048],
      [halfW * 0.84, rRim + 0.004]
    ];

    const carcass = MeshBuilder.latheX(profile, 36, false, true);

    // Sculpted 3D circumferential tread ribs + aggressive all-terrain staggered shoulder blocks
    const blocks = [carcass];
    const lugCount = 34;
    const lugArc = (Math.PI * 2) / lugCount;
    for (let i = 0; i < lugCount; i++) {
      const a0 = i * lugArc + 0.012;
      const a1 = (i + 1) * lugArc - 0.012;
      const rTop = rOut + 0.004;
      const rBase = rOut - 0.008;
      // Left & right staggered shoulder tread blocks
      for (const [x0, x1, phase] of [
        [-halfW * 0.88, -halfW * 0.50, 0],
        [-halfW * 0.42, -halfW * 0.06, 0.35],
        [halfW * 0.06, halfW * 0.42, 0.15],
        [halfW * 0.50, halfW * 0.88, 0.50]
      ]) {
        const ang0 = a0 + phase * lugArc * 0.35;
        const ang1 = a1 + phase * lugArc * 0.35;
        const angM = (ang0 + ang1) * 0.5;
        const p = (x, r, a) => [x, Math.cos(a) * r, Math.sin(a) * r];
        const b0 = p(x0, rBase, ang0), b1 = p(x1, rBase, ang0), b2 = p(x1, rBase, ang1), b3 = p(x0, rBase, ang1);
        const t0 = p(x0 + 0.004, rTop, ang0 + 0.012), t1 = p(x1 - 0.004, rTop, ang0 + 0.012);
        const t2 = p(x1 - 0.004, rTop, ang1 - 0.012), t3 = p(x0 + 0.004, rTop, ang1 - 0.012);
        const out = [];
        const nTop = [0, Math.cos(angM), Math.sin(angM)];
        MeshBuilder.pushQuad(out, t0, t3, t2, t1, [0, 0], [0, 1], [1, 1], [1, 0], nTop, nTop, nTop, nTop);
        MeshBuilder.pushQuad(out, b0, b1, t1, t0);
        MeshBuilder.pushQuad(out, b2, b3, t3, t2);
        MeshBuilder.pushQuad(out, b3, b0, t0, t3);
        MeshBuilder.pushQuad(out, b1, b2, t2, t1);
        blocks.push(new Float32Array(out));
      }
    }

    return MeshBuilder.merge(blocks);
  }

  // Annular sidewall overlay ring (+X outer & -X inner faces) mapped to curved sidewall CanvasTexture
  static buildSidewallMarkings(spec) {
    const rInner = (spec.wheels.visualRimRadius ?? spec.wheels.rimRadius) + 0.016;
    const rOuter = (spec.wheels.visualOuterRadius ?? spec.wheels.outerRadius) - 0.028;
    const xFace = (spec.wheels.visualSectionWidth ?? spec.wheels.sectionWidth) * 0.508;
    const segs = 36;
    const out = [];

    for (const side of [-1, 1]) {
      const x = side * xFace;
      const n = [side, 0, 0];
      for (let i = 0; i < segs; i++) {
        const a0 = (i * Math.PI * 2) / segs;
        const a1 = ((i + 1) * Math.PI * 2) / segs;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);

        const pi0 = [x, c0 * rInner, s0 * rInner];
        const pi1 = [x, c1 * rInner, s1 * rInner];
        const po0 = [x, c0 * rOuter, s0 * rOuter];
        const po1 = [x, c1 * rOuter, s1 * rOuter];

        // Polar UVs matching concentric Canvas2D rings at radius 174..242 out of 256
        const uvIn = 0.34;
        const uvOut = 0.475;
        const uvi0 = [0.5 + c0 * uvIn, 0.5 + s0 * uvIn];
        const uvi1 = [0.5 + c1 * uvIn, 0.5 + s1 * uvIn];
        const uvo0 = [0.5 + c0 * uvOut, 0.5 + s0 * uvOut];
        const uvo1 = [0.5 + c1 * uvOut, 0.5 + s1 * uvOut];

        if (side > 0) {
          MeshBuilder.pushQuad(out, pi0, po0, po1, pi1, uvi0, uvo0, uvo1, uvi1, n, n, n, n);
        } else {
          MeshBuilder.pushQuad(out, pi0, pi1, po1, po0, uvi0, uvi1, uvo1, uvo0, n, n, n, n);
        }
      }
    }
    return new Float32Array(out);
  }
}
