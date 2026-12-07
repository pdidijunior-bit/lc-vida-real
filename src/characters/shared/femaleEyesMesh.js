import { CatmullRomCurve3, Vector3 } from './math3dChar.js';
import { Shape2D, createExtrudeGeometry, createSphereGeometry } from './geometryPrimitives.js';
import { attachStaticGeometryToBone, buildLoftGeometry, mergeCompatibleGeometries } from './skinningUtils.js';

function buildTaperedArcStrip(points, radiiX, radiiY, segments = 16, radialSegs = 8, boneName = 'Head') {
  const curve = new CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(segments, false);
  const rings = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const scaled = t * (radiiX.length - 1);
    const i0 = Math.min(radiiX.length - 1, Math.floor(scaled));
    const i1 = Math.min(radiiX.length - 1, i0 + 1);
    const frac = scaled - i0;
    const rx = radiiX[i0] * (1 - frac) + radiiX[i1] * frac;
    const ry = radiiY[i0] * (1 - frac) + radiiY[i1] * frac;

    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    const ringPts = [];

    for (let s = 0; s < radialSegs; s++) {
      const phi = (s / radialSegs) * Math.PI * 2;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      ringPts.push({
        x: center.x + normal.x * cosP * rx + binormal.x * sinP * ry,
        y: center.y + normal.y * cosP * rx + binormal.y * sinP * ry,
        z: center.z + normal.z * cosP * rx + binormal.z * sinP * ry
      });
    }
    rings.push({ points: ringPts, vCoord: t, weights: [[boneName, 1.0]] });
  }

  return buildLoftGeometry(rings, true, true);
}

export function buildFemaleHeadDetailMeshes() {
  const skinParts = [];
  const scleraParts = [];
  const irisParts = [];
  const lipParts = [];
  const browParts = [];
  const lashParts = [];

  for (const side of [-1, 1]) {
    const eyeX = side * 0.0270;
    const eyeY = 1.5855;
    const eyeZ = 0.0725;

    const sclera = createSphereGeometry(0.0096, 22, 16);
    sclera.scale(1.08, 0.90, 0.96);
    sclera.translate(eyeX, eyeY, eyeZ);
    scleraParts.push(attachStaticGeometryToBone(sclera, 'Head'));
    sclera.dispose();

    const iris = createSphereGeometry(0.0063, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44);
    iris.rotateX(Math.PI / 2);
    iris.scale(1.0, 1.0, 0.46);
    iris.translate(eyeX, eyeY - 0.0002, eyeZ + 0.0070);
    irisParts.push(attachStaticGeometryToBone(iris, 'Head'));
    iris.dispose();

    const upperHood = createSphereGeometry(0.0105, 20, 10, -0.1 * Math.PI, Math.PI * 1.2, 0, Math.PI * 0.36);
    upperHood.scale(1.10, 0.94, 1.02);
    upperHood.translate(eyeX, eyeY + 0.0006, eyeZ - 0.0002);
    skinParts.push(attachStaticGeometryToBone(upperHood, 'Head'));
    upperHood.dispose();

    const upperLidPts = [
      new Vector3(eyeX - side * 0.0122, eyeY - 0.0012, eyeZ + 0.0026),
      new Vector3(eyeX - side * 0.0058, eyeY + 0.0040, eyeZ + 0.0085),
      new Vector3(eyeX, eyeY + 0.0051, eyeZ + 0.0097),
      new Vector3(eyeX + side * 0.0065, eyeY + 0.0038, eyeZ + 0.0084),
      new Vector3(eyeX + side * 0.0128, eyeY - 0.0002, eyeZ + 0.0022)
    ];
    skinParts.push(buildTaperedArcStrip(upperLidPts, [0.0007, 0.0016, 0.0019, 0.0016, 0.0007], [0.0007, 0.0020, 0.0023, 0.0019, 0.0007], 16, 8, 'Head'));

    const lashPts = [
      new Vector3(eyeX - side * 0.0105, eyeY - 0.0004, eyeZ + 0.0042),
      new Vector3(eyeX - side * 0.0045, eyeY + 0.0037, eyeZ + 0.0091),
      new Vector3(eyeX + side * 0.0015, eyeY + 0.0046, eyeZ + 0.0101),
      new Vector3(eyeX + side * 0.0080, eyeY + 0.0032, eyeZ + 0.0084),
      new Vector3(eyeX + side * 0.0138, eyeY + 0.0006, eyeZ + 0.0025)
    ];
    lashParts.push(buildTaperedArcStrip(lashPts, [0.0003, 0.0008, 0.0010, 0.0010, 0.0005], [0.0003, 0.0008, 0.0010, 0.0011, 0.0004], 14, 6, 'Head'));

    const lowerLidPts = [
      new Vector3(eyeX - side * 0.0118, eyeY - 0.0015, eyeZ + 0.0028),
      new Vector3(eyeX - side * 0.0052, eyeY - 0.0044, eyeZ + 0.0082),
      new Vector3(eyeX, eyeY - 0.0050, eyeZ + 0.0091),
      new Vector3(eyeX + side * 0.0058, eyeY - 0.0042, eyeZ + 0.0080),
      new Vector3(eyeX + side * 0.0124, eyeY - 0.0006, eyeZ + 0.0022)
    ];
    skinParts.push(buildTaperedArcStrip(lowerLidPts, [0.0006, 0.0013, 0.0015, 0.0013, 0.0006], [0.0006, 0.0013, 0.0015, 0.0013, 0.0006], 14, 7, 'Head'));

    const earShape = new Shape2D();
    earShape.moveTo(0, 0.021);
    earShape.bezierCurveTo(0.013, 0.024, 0.017, 0.008, 0.012, -0.007);
    earShape.bezierCurveTo(0.010, -0.020, 0.002, -0.023, -0.004, -0.015);
    earShape.bezierCurveTo(-0.007, -0.006, -0.006, 0.015, 0, 0.021);
    const earGeo = createExtrudeGeometry(earShape, {
      depth: 0.0058,
      bevelEnabled: true,
      bevelThickness: 0.0026,
      bevelSize: 0.0022,
      bevelSegments: 2
    });
    earGeo.rotateY(side * (Math.PI / 2 - 0.24));
    earGeo.rotateX(-0.12);
    earGeo.translate(side * 0.0672, 1.576, -0.008);
    skinParts.push(attachStaticGeometryToBone(earGeo, 'Head'));
    earGeo.dispose();

    const browPts = [
      new Vector3(side * 0.0130, 1.6002, 0.0908),
      new Vector3(side * 0.0240, 1.6054, 0.0894),
      new Vector3(side * 0.0355, 1.6062, 0.0825),
      new Vector3(side * 0.0475, 1.6005, 0.0725)
    ];
    browParts.push(buildTaperedArcStrip(browPts, [0.0020, 0.0018, 0.0013, 0.0006], [0.0015, 0.0016, 0.0012, 0.0005], 14, 8, 'Head'));
  }

  const upperLipPts = [
    new Vector3(-0.0175, 1.5390, 0.0842),
    new Vector3(-0.0068, 1.5425, 0.0895),
    new Vector3(0.0, 1.5413, 0.0902),
    new Vector3(0.0068, 1.5425, 0.0895),
    new Vector3(0.0175, 1.5390, 0.0842)
  ];
  const lowerLipPts = [
    new Vector3(-0.0158, 1.5380, 0.0835),
    new Vector3(-0.0065, 1.5344, 0.0888),
    new Vector3(0.0, 1.5338, 0.0896),
    new Vector3(0.0065, 1.5344, 0.0888),
    new Vector3(0.0158, 1.5380, 0.0835)
  ];
  lipParts.push(buildTaperedArcStrip(upperLipPts, [0.0012, 0.0031, 0.0032, 0.0031, 0.0012], [0.0012, 0.0029, 0.0028, 0.0029, 0.0012], 18, 8, 'Head'));
  lipParts.push(buildTaperedArcStrip(lowerLipPts, [0.0012, 0.0036, 0.0040, 0.0036, 0.0012], [0.0012, 0.0036, 0.0039, 0.0036, 0.0012], 18, 8, 'Head'));

  const skinDetails = mergeCompatibleGeometries(skinParts);
  const scleraGeo = mergeCompatibleGeometries(scleraParts);
  const irisGeo = mergeCompatibleGeometries(irisParts);
  const lipGeo = mergeCompatibleGeometries(lipParts);
  const browsGeo = mergeCompatibleGeometries(browParts);
  const lashGeo = mergeCompatibleGeometries(lashParts);
  for (const g of [...skinParts, ...scleraParts, ...irisParts, ...lipParts, ...browParts, ...lashParts]) g.dispose();

  return { skinDetails, scleraGeo, irisGeo, lipGeo, browsGeo, lashGeo };
}
