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

export function buildHeadDetailMeshes() {
  const skinParts = [];
  const scleraParts = [];
  const irisParts = [];
  const lipParts = [];
  const browParts = [];

  for (const side of [-1, 1]) {
    const eyeX = side * 0.0286;
    const eyeY = 1.6662;
    const eyeZ = 0.0782;

    const sclera = createSphereGeometry(0.0098, 22, 16);
    sclera.scale(1.06, 0.86, 0.96);
    sclera.translate(eyeX, eyeY, eyeZ);
    scleraParts.push(attachStaticGeometryToBone(sclera, 'Head'));
    sclera.dispose();

    const iris = createSphereGeometry(0.0061, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.44);
    iris.rotateX(Math.PI / 2);
    iris.scale(1.0, 1.0, 0.46);
    iris.translate(eyeX, eyeY - 0.0003, eyeZ + 0.0072);
    irisParts.push(attachStaticGeometryToBone(iris, 'Head'));
    iris.dispose();

    const upperHood = createSphereGeometry(0.0107, 20, 10, -0.1 * Math.PI, Math.PI * 1.2, 0, Math.PI * 0.37);
    upperHood.scale(1.08, 0.92, 1.02);
    upperHood.translate(eyeX, eyeY + 0.0005, eyeZ - 0.0002);
    skinParts.push(attachStaticGeometryToBone(upperHood, 'Head'));
    upperHood.dispose();

    const upperLidPts = [
      new Vector3(eyeX - side * 0.0124, eyeY - 0.0012, eyeZ + 0.0028),
      new Vector3(eyeX - side * 0.0062, eyeY + 0.0038, eyeZ + 0.0086),
      new Vector3(eyeX, eyeY + 0.0049, eyeZ + 0.0098),
      new Vector3(eyeX + side * 0.0064, eyeY + 0.0036, eyeZ + 0.0085),
      new Vector3(eyeX + side * 0.0126, eyeY - 0.0006, eyeZ + 0.0024)
    ];
    skinParts.push(buildTaperedArcStrip(upperLidPts, [0.0008, 0.0017, 0.0021, 0.0017, 0.0008], [0.0008, 0.0022, 0.0026, 0.0021, 0.0008], 16, 8, 'Head'));

    const lowerLidPts = [
      new Vector3(eyeX - side * 0.0120, eyeY - 0.0015, eyeZ + 0.0030),
      new Vector3(eyeX - side * 0.0055, eyeY - 0.0044, eyeZ + 0.0084),
      new Vector3(eyeX, eyeY - 0.0050, eyeZ + 0.0093),
      new Vector3(eyeX + side * 0.0060, eyeY - 0.0042, eyeZ + 0.0082),
      new Vector3(eyeX + side * 0.0122, eyeY - 0.0009, eyeZ + 0.0025)
    ];
    skinParts.push(buildTaperedArcStrip(lowerLidPts, [0.0007, 0.0014, 0.0016, 0.0014, 0.0007], [0.0007, 0.0014, 0.0016, 0.0014, 0.0007], 14, 7, 'Head'));

    const earShape = new Shape2D();
    earShape.moveTo(0, 0.023);
    earShape.bezierCurveTo(0.015, 0.026, 0.019, 0.009, 0.014, -0.008);
    earShape.bezierCurveTo(0.011, -0.022, 0.002, -0.025, -0.004, -0.017);
    earShape.bezierCurveTo(-0.008, -0.007, -0.007, 0.017, 0, 0.023);
    const earGeo = createExtrudeGeometry(earShape, {
      depth: 0.0065,
      bevelEnabled: true,
      bevelThickness: 0.003,
      bevelSize: 0.0025,
      bevelSegments: 2
    });
    earGeo.rotateY(side * (Math.PI / 2 - 0.24));
    earGeo.rotateX(-0.12);
    earGeo.translate(side * 0.0725, 1.656, -0.008);
    skinParts.push(attachStaticGeometryToBone(earGeo, 'Head'));
    earGeo.dispose();

    const browPts = [
      new Vector3(side * 0.0135, 1.6812, 0.0982),
      new Vector3(side * 0.0245, 1.6852, 0.0968),
      new Vector3(side * 0.0370, 1.6844, 0.0895),
      new Vector3(side * 0.0490, 1.6792, 0.0792)
    ];
    browParts.push(buildTaperedArcStrip(browPts, [0.0028, 0.0025, 0.0019, 0.0009], [0.0021, 0.0023, 0.0017, 0.0008], 14, 8, 'Head'));
  }

  const upperLipPts = [
    new Vector3(-0.0185, 1.6172, 0.0910),
    new Vector3(-0.0075, 1.6202, 0.0962),
    new Vector3(0.0, 1.6194, 0.0968),
    new Vector3(0.0075, 1.6202, 0.0962),
    new Vector3(0.0185, 1.6172, 0.0910)
  ];
  const lowerLipPts = [
    new Vector3(-0.0165, 1.6162, 0.0902),
    new Vector3(-0.007, 1.6132, 0.0952),
    new Vector3(0.0, 1.6126, 0.0958),
    new Vector3(0.007, 1.6132, 0.0952),
    new Vector3(0.0165, 1.6162, 0.0902)
  ];
  lipParts.push(buildTaperedArcStrip(upperLipPts, [0.0014, 0.0030, 0.0031, 0.0030, 0.0014], [0.0014, 0.0028, 0.0027, 0.0028, 0.0014], 18, 8, 'Head'));
  lipParts.push(buildTaperedArcStrip(lowerLipPts, [0.0013, 0.0034, 0.0037, 0.0034, 0.0013], [0.0013, 0.0033, 0.0035, 0.0033, 0.0013], 18, 8, 'Head'));

  const skinDetails = mergeCompatibleGeometries(skinParts);
  const scleraGeo = mergeCompatibleGeometries(scleraParts);
  const irisGeo = mergeCompatibleGeometries(irisParts);
  const lipGeo = mergeCompatibleGeometries(lipParts);
  const browsGeo = mergeCompatibleGeometries(browParts);
  for (const g of [...skinParts, ...scleraParts, ...irisParts, ...lipParts, ...browParts]) g.dispose();

  return { skinDetails, scleraGeo, irisGeo, lipGeo, browsGeo };
}
