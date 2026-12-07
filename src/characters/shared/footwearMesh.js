import { BONE_INDEX_BY_NAME } from '../skeleton/skeletonSpec.js';
import {
  BufferAttr,
  Shape2D,
  createBoxGeometry,
  createCylinderGeometry,
  createExtrudeGeometry
} from './geometryPrimitives.js';
import { buildLoftGeometry, makeXZRing, mergeCompatibleGeometries } from './skinningUtils.js';

function fp(x, zForward) {
  return [x, -zForward];
}

function createFootprintShape(side, inset = 0) {
  const med = -side;
  const lat = side;
  const wHeel = 0.035 - inset;
  const wArchMed = 0.036 - inset;
  const wArchLat = 0.043 - inset;
  const wBallMed = 0.045 - inset;
  const wBallLat = 0.049 - inset;
  const zHeel = -0.076 + inset;
  const zBack = -0.084 + inset;
  const zToe = 0.188 - inset;

  const s = new Shape2D();
  s.moveTo(...fp(lat * wHeel, zHeel));
  s.bezierCurveTo(...fp(lat * wArchLat, -0.030), ...fp(lat * wBallLat, 0.045), ...fp(lat * wBallLat, 0.100));
  s.bezierCurveTo(...fp(lat * (0.046 - inset), 0.155), ...fp(lat * (0.028 - inset), zToe), ...fp(0, zToe));
  s.bezierCurveTo(...fp(med * (0.030 - inset), zToe), ...fp(med * (0.046 - inset), 0.152), ...fp(med * wBallMed, 0.100));
  s.bezierCurveTo(...fp(med * wArchMed, 0.042), ...fp(med * (0.039 - inset), -0.032), ...fp(med * wHeel, zHeel));
  s.bezierCurveTo(...fp(med * (0.018 - inset * 0.5), zBack), ...fp(lat * (0.018 - inset * 0.5), zBack), ...fp(lat * wHeel, zHeel));
  return s;
}

export function skinFootwearGeometry(geo, boneFoot, boneToe) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  const pos = g.attributes.position;
  const count = pos.count;
  const footIdx = BONE_INDEX_BY_NAME[boneFoot] ?? 0;
  const toeIdx = BONE_INDEX_BY_NAME[boneToe] ?? 0;

  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const z = pos.getZ(i);
    const toeW = Math.max(0, Math.min(1, (z - 0.085) / 0.047));
    const footW = 1 - toeW;
    skinIndices[i * 4] = footIdx;
    skinIndices[i * 4 + 1] = toeIdx;
    skinWeights[i * 4] = footW;
    skinWeights[i * 4 + 1] = toeW;
  }
  g.setAttribute('skinIndex', new BufferAttr(skinIndices, 4));
  g.setAttribute('skinWeight', new BufferAttr(skinWeights, 4));
  return g;
}

export function buildFootwearGeometries(opts = {}) {
  const stanceX = opts.stanceX ?? 0.095;
  const scaleX = opts.scaleX ?? 1.0;
  const scaleZ = opts.scaleZ ?? 1.0;

  const sockParts = [];
  const upperParts = [];
  const soleParts = [];

  for (const side of [-1, 1]) {
    const boneCalf = side === 1 ? 'LeftCalf' : 'RightCalf';
    const boneFoot = side === 1 ? 'LeftFoot' : 'RightFoot';
    const boneToe = side === 1 ? 'LeftToe' : 'RightToe';
    const fx = side * stanceX;

    const sockRings = [
      { points: makeXZRing(18, fx, 0.056, -0.006, 0.039 * scaleX, 0.044 * scaleZ), vCoord: 0.0, weights: [[boneFoot, 0.85], [boneCalf, 0.15]] },
      { points: makeXZRing(18, fx, 0.096, -0.009, 0.039 * scaleX, 0.042 * scaleZ), vCoord: 0.4, weights: [[boneFoot, 0.45], [boneCalf, 0.55]] },
      { points: makeXZRing(18, fx, 0.128, -0.010, 0.041 * scaleX, 0.044 * scaleZ), vCoord: 0.72, weights: [[boneCalf, 0.85], [boneFoot, 0.15]] },
      { points: makeXZRing(18, fx, 0.156, -0.010, 0.043 * scaleX, 0.046 * scaleZ), vCoord: 1.0, weights: [[boneCalf, 0.96], [boneFoot, 0.04]] }
    ];
    sockParts.push(buildLoftGeometry(sockRings, true, true));

    const soleShape = createFootprintShape(side, 0);
    const soleGeo = createExtrudeGeometry(soleShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.0035,
      bevelSize: 0.0025,
      bevelSegments: 2,
      curveSegments: 18
    });
    soleGeo.rotateX(-Math.PI / 2);
    if (scaleX !== 1 || scaleZ !== 1) soleGeo.scale(scaleX, 1, scaleZ);
    const solePos = soleGeo.attributes.position;
    const springThreshold = 0.135 * scaleZ;
    for (let i = 0; i < solePos.count; i++) {
      const pz = solePos.getZ(i);
      if (pz > springThreshold) {
        const spring = Math.pow((pz - springThreshold) / (0.055 * scaleZ), 1.5) * 0.0055;
        solePos.setY(i, solePos.getY(i) + spring);
      }
    }
    soleGeo.computeVertexNormals();
    soleGeo.translate(fx, 0.0035, 0);
    soleParts.push(skinFootwearGeometry(soleGeo, boneFoot, boneToe));
    soleGeo.dispose();

    const upperShape = createFootprintShape(side, 0.003);
    const upperBase = createExtrudeGeometry(upperShape, {
      depth: 0.048,
      bevelEnabled: true,
      bevelThickness: 0.0085,
      bevelSize: 0.0035,
      bevelSegments: 3,
      curveSegments: 18
    });
    upperBase.rotateX(-Math.PI / 2);
    if (scaleX !== 1 || scaleZ !== 1) upperBase.scale(scaleX, 0.96, scaleZ);

    const upPos = upperBase.attributes.position;
    const vampStart = 0.025 * scaleZ;
    const vampLen = 0.16 * scaleZ;
    for (let i = 0; i < upPos.count; i++) {
      const py = upPos.getY(i);
      const pz = upPos.getZ(i);

      if (pz > vampStart && py > 0.004) {
        const toeT = Math.min(1, (pz - vampStart) / vampLen);
        const slope = 1 - Math.pow(toeT, 0.92) * 0.54;
        upPos.setY(i, py * slope);
      } else if (pz < -0.01 * scaleZ && py > 0.025) {
        const heelT = Math.min(1, (-0.01 * scaleZ - pz) / (0.07 * scaleZ));
        upPos.setY(i, py + heelT * 0.014);
      }

      if (pz > springThreshold) {
        const spring = Math.pow((pz - springThreshold) / (0.055 * scaleZ), 1.5) * 0.005;
        upPos.setY(i, upPos.getY(i) + spring);
      }
    }
    upperBase.computeVertexNormals();
    upperBase.translate(fx, 0.024, 0);
    upperParts.push(skinFootwearGeometry(upperBase, boneFoot, boneToe));
    upperBase.dispose();

    const collarRings = [
      {
        points: makeXZRing(18, fx, 0.064, -0.012 * scaleZ, 0.044 * scaleX, 0.056 * scaleZ),
        vCoord: 0.0,
        weights: [[boneFoot, 0.92], [boneCalf, 0.08]]
      },
      {
        points: makeXZRing(18, fx, 0.086, -0.014 * scaleZ, 0.046 * scaleX, 0.058 * scaleZ, (theta) => {
          const dip = Math.max(0, Math.cos(theta)) * -0.012 + Math.max(0, -Math.cos(theta)) * 0.007;
          return [0, dip, 0];
        }),
        vCoord: 0.55,
        weights: [[boneFoot, 0.86], [boneCalf, 0.14]]
      },
      {
        points: makeXZRing(18, fx, 0.088, -0.012 * scaleZ, 0.039 * scaleX, 0.047 * scaleZ, (theta) => {
          const dip = Math.max(0, Math.cos(theta)) * -0.012 + Math.max(0, -Math.cos(theta)) * 0.005;
          return [0, dip, 0];
        }),
        vCoord: 1.0,
        weights: [[boneFoot, 0.85], [boneCalf, 0.15]]
      }
    ];
    upperParts.push(buildLoftGeometry(collarRings, false, false));

    const tongueGeo = createBoxGeometry(0.044 * scaleX, 0.044, 0.020 * scaleZ, 2, 2, 2);
    tongueGeo.rotateX(0.48);
    tongueGeo.translate(fx, 0.080, 0.036 * scaleZ);
    upperParts.push(skinFootwearGeometry(tongueGeo, boneFoot, boneToe));
    tongueGeo.dispose();

    for (let l = 0; l < 5; l++) {
      const t = l / 4;
      const lz = (0.042 + t * 0.066) * scaleZ;
      const ly = 0.078 - t * 0.021;
      const laceWidth = (0.044 + t * 0.006) * scaleX;
      const laceBar = createCylinderGeometry(0.0026, 0.0026, laceWidth, 8);
      laceBar.rotateZ(Math.PI / 2);
      laceBar.rotateY((l % 2 === 0 ? 1 : -1) * 0.24);
      laceBar.translate(fx, ly, lz);
      soleParts.push(skinFootwearGeometry(laceBar, boneFoot, boneToe));
      laceBar.dispose();
    }
  }

  const socksGeo = mergeCompatibleGeometries(sockParts);
  const upperGeo = mergeCompatibleGeometries(upperParts);
  const soleGeo = mergeCompatibleGeometries(soleParts);
  for (const g of [...sockParts, ...upperParts, ...soleParts]) g.dispose();

  return { socksGeo, upperGeo, soleGeo };
}
