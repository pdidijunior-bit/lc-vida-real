import { Vector3 } from '../shared/math3dChar.js';
import { BufferAttr, CharBufferGeometry } from '../shared/geometryPrimitives.js';

export const MALE_HEAD_PROFILE = {
  gender: 'male',
  headBindY: 1.58,
  headBindZ: 0.01,
  foreheadHairlineY: 1.694,
  templeHairlineY: 1.674,
  napeY: 1.628,
  crownTopY: 1.778,
  slices: [
    { yWorld: 1.568, czWorld: 0.000, rx: 0.055, rz: 0.058 },
    { yWorld: 1.582, czWorld: 0.011, rx: 0.059, rz: 0.068 },
    { yWorld: 1.595, czWorld: 0.014, rx: 0.064, rz: 0.077 },
    { yWorld: 1.608, czWorld: 0.012, rx: 0.067, rz: 0.081 },
    { yWorld: 1.628, czWorld: 0.010, rx: 0.070, rz: 0.085 },
    { yWorld: 1.646, czWorld: 0.006, rx: 0.074, rz: 0.088 },
    { yWorld: 1.667, czWorld: 0.003, rx: 0.075, rz: 0.091 },
    { yWorld: 1.688, czWorld: 0.002, rx: 0.076, rz: 0.093 },
    { yWorld: 1.706, czWorld: -0.002, rx: 0.076, rz: 0.092 },
    { yWorld: 1.728, czWorld: -0.007, rx: 0.073, rz: 0.088 },
    { yWorld: 1.750, czWorld: -0.011, rx: 0.062, rz: 0.076 },
    { yWorld: 1.768, czWorld: -0.014, rx: 0.040, rz: 0.050 },
    { yWorld: 1.778, czWorld: -0.015, rx: 0.014, rz: 0.018 }
  ]
};

export const FEMALE_HEAD_PROFILE = {
  gender: 'female',
  headBindY: 1.50,
  headBindZ: 0.01,
  foreheadHairlineY: 1.618,
  templeHairlineY: 1.596,
  napeY: 1.546,
  crownTopY: 1.690,
  slices: [
    { yWorld: 1.488, czWorld: 0.000, rx: 0.048, rz: 0.051 },
    { yWorld: 1.502, czWorld: 0.010, rx: 0.053, rz: 0.062 },
    { yWorld: 1.515, czWorld: 0.013, rx: 0.058, rz: 0.070 },
    { yWorld: 1.528, czWorld: 0.011, rx: 0.061, rz: 0.074 },
    { yWorld: 1.548, czWorld: 0.009, rx: 0.064, rz: 0.078 },
    { yWorld: 1.566, czWorld: 0.005, rx: 0.068, rz: 0.082 },
    { yWorld: 1.586, czWorld: 0.003, rx: 0.070, rz: 0.084 },
    { yWorld: 1.606, czWorld: 0.001, rx: 0.071, rz: 0.086 },
    { yWorld: 1.624, czWorld: -0.003, rx: 0.070, rz: 0.085 },
    { yWorld: 1.645, czWorld: -0.008, rx: 0.067, rz: 0.081 },
    { yWorld: 1.665, czWorld: -0.012, rx: 0.057, rz: 0.070 },
    { yWorld: 1.681, czWorld: -0.014, rx: 0.036, rz: 0.045 },
    { yWorld: 1.690, czWorld: -0.015, rx: 0.013, rz: 0.016 }
  ]
};

export function getHeadFitProfile(gender) {
  return gender === 'female' ? FEMALE_HEAD_PROFILE : MALE_HEAD_PROFILE;
}

export function sampleSkullSlice(profile, yWorld) {
  const { slices } = profile;
  if (yWorld <= slices[0].yWorld) return slices[0];
  const last = slices[slices.length - 1];
  if (yWorld >= last.yWorld) return last;

  for (let i = 0; i < slices.length - 1; i++) {
    const a = slices[i];
    const b = slices[i + 1];
    if (yWorld >= a.yWorld && yWorld <= b.yWorld) {
      const t = (yWorld - a.yWorld) / Math.max(1e-5, b.yWorld - a.yWorld);
      return {
        yWorld,
        czWorld: a.czWorld + (b.czWorld - a.czWorld) * t,
        rx: a.rx + (b.rx - a.rx) * t,
        rz: a.rz + (b.rz - a.rz) * t
      };
    }
  }
  return last;
}

export function hairlineBottomY(profile, cosT) {
  if (cosT >= 0) {
    return profile.templeHairlineY + (profile.foreheadHairlineY - profile.templeHairlineY) * Math.pow(cosT, 0.85);
  }
  const backT = -cosT;
  return profile.templeHairlineY - (profile.templeHairlineY - profile.napeY) * Math.pow(backT, 0.92);
}

export function hairNoise(x, y, z) {
  return (
    Math.sin(x * 26.0 + y * 19.0) * 0.35 +
    Math.cos(z * 24.0 - y * 22.0) * 0.35 +
    Math.sin((x + z) * 38.0 + y * 31.0) * 0.3
  );
}

export function applyVolumetricHairShading(geo, profile = MALE_HEAD_PROFILE, minAo = 0.72, maxAo = 1.08) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const pos = g.attributes.position;
  const count = pos.count;

  if (!g.attributes.uv) {
    g.setAttribute('uv', new BufferAttr(new Float32Array(count * 2), 2));
  }
  g.deleteAttribute('tangent');

  const centerLocalY = profile.crownTopY - profile.headBindY - 0.088;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const dist = Math.hypot(x, y - centerLocalY, z + 0.014);
    const radialT = Math.min(1, Math.max(0, (dist - 0.070) / 0.135));
    const heightT = Math.min(1, Math.max(0, (y - 0.02) / 0.24));
    const micro = hairNoise(x * 16, y * 16, z * 16) * 0.05;
    const shade = Math.min(
      maxAo,
      Math.max(minAo, minAo + (maxAo - minAo) * (radialT * 0.65 + heightT * 0.35) + micro)
    );

    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = shade;
  }
  g.setAttribute('color', new BufferAttr(colors, 3));
  return g;
}

export function buildFittedScalpCap(profile, opts = {}) {
  const {
    baseThickness = 0.0028,
    topVolume = 0.0,
    sideVolume = 0.0,
    backVolume = 0.0,
    topHeightBoost = 0.0,
    bumpAmp = 0.0018,
    waveFreq = 0,
    fadeSides = 0,
    fadeStartT = 0.25,
    napeTrimY = 0,
    segsLon = 36,
    segsLat = 20
  } = opts;

  const positions = [];
  const uvs = [];
  const indices = [];
  const crownTop = profile.crownTopY + 0.002 + topHeightBoost;

  for (let lat = 0; lat <= segsLat; lat++) {
    const vT = lat / segsLat;
    const domeAngle = vT * (Math.PI * 0.5);
    const sinV = Math.sin(domeAngle);

    for (let lon = 0; lon <= segsLon; lon++) {
      const uT = lon / segsLon;
      const theta = Math.PI + uT * Math.PI * 2;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const edgeY = hairlineBottomY(profile, cosT) + Math.max(-cosT, 0) * napeTrimY;
      const yWorld = edgeY + (crownTop - edgeY) * sinV;
      const clampedSkullY = Math.min(profile.crownTopY, Math.max(profile.slices[0].yWorld, yWorld));
      const slice = sampleSkullSlice(profile, clampedSkullY);

      const poleTaper = Math.cos(domeAngle);
      const rScale = Math.pow(Math.max(0, poleTaper), 0.72);

      const hairlineFeather = Math.min(1, vT / 0.14);
      const crownWeight = Math.pow(vT, 0.85);
      const sideFactor = Math.abs(sinT);
      const backFactor = Math.max(0, -cosT);
      const frontFactor = Math.max(0, cosT);

      const aboveFade = Math.max(0, (vT - fadeStartT) / Math.max(0.1, 1 - fadeStartT));
      const sideGain = 1 - fadeSides * (1 - Math.pow(aboveFade, 1.35)) * Math.max(sideFactor, backFactor * 0.75);

      let extraRadial =
        topVolume * Math.pow(vT, 0.75) * sideGain +
        sideVolume * sideFactor * crownWeight * sideGain +
        backVolume * backFactor * Math.pow(vT, 1.05) * sideGain;

      extraRadial += frontFactor * topVolume * 0.25 * Math.pow(vT, 1.2);

      const rawNoise = hairNoise(sinT * rScale, vT * 2.1, cosT * rScale);
      let positiveBump = ((rawNoise + 1.0) * 0.5) * bumpAmp * hairlineFeather * Math.max(0.25, sideGain);
      if (waveFreq > 0) {
        const wave = (Math.sin((vT * 1.45 + cosT * 0.55) * waveFreq) + 1.0) * 0.5;
        positiveBump += wave * bumpAmp * 0.75 * hairlineFeather;
      }

      const rimClearance = lat === 0 ? -0.0012 : baseThickness * Math.max(0.55, hairlineFeather);
      const totalRadialPad = rimClearance + (extraRadial + positiveBump) * hairlineFeather;

      const rx = Math.max(0.001, slice.rx * rScale + totalRadialPad * Math.max(0.18, rScale));
      const rz = Math.max(0.001, slice.rz * rScale + totalRadialPad * Math.max(0.18, rScale));

      const xWorld = sinT * rx;
      const zWorld = slice.czWorld + cosT * rz;

      positions.push(xWorld, yWorld - profile.headBindY, zWorld - profile.headBindZ);
      uvs.push(uT, vT);
    }
  }

  const stride = segsLon + 1;
  for (let lat = 0; lat < segsLat; lat++) {
    for (let lon = 0; lon < segsLon; lon++) {
      const a = lat * stride + lon;
      const b = lat * stride + (lon + 1);
      const c = (lat + 1) * stride + (lon + 1);
      const d = (lat + 1) * stride + lon;
      indices.push(a, b, c, a, c, d);
    }
  }

  const geo = new CharBufferGeometry();
  geo.setAttribute('position', new BufferAttr(new Float32Array(positions), 3));
  geo.setAttribute('uv', new BufferAttr(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const normAttr = geo.attributes.normal;
  for (let lat = 0; lat <= segsLat; lat++) {
    const i0 = lat * stride;
    const i1 = lat * stride + segsLon;
    const nx = normAttr.getX(i0) + normAttr.getX(i1);
    const ny = normAttr.getY(i0) + normAttr.getY(i1);
    const nz = normAttr.getZ(i0) + normAttr.getZ(i1);
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(i0, nx / len, ny / len, nz / len);
    normAttr.setXYZ(i1, nx / len, ny / len, nz / len);
  }

  return applyVolumetricHairShading(geo, profile);
}

export function enforceHairSkullClearance(geoLocal, profile, minClearance = 0.0024, preserveBelowRim = true) {
  const pos = geoLocal.attributes.position;
  const submentalY = profile.slices[0].yWorld + 0.015;
  let modified = false;

  for (let i = 0; i < pos.count; i++) {
    const xL = pos.getX(i);
    const yL = pos.getY(i);
    const zL = pos.getZ(i);

    const yW = yL + profile.headBindY;
    const zW = zL + profile.headBindZ;

    if (yW < submentalY || yW > profile.crownTopY + 0.015) continue;

    const slice = sampleSkullSlice(profile, Math.min(profile.crownTopY, Math.max(profile.slices[0].yWorld, yW)));
    const dx = xL;
    const dz = zW - slice.czWorld;
    const theta = Math.atan2(dx, dz);
    const cosT = Math.cos(theta);

    const rimY = hairlineBottomY(profile, cosT);
    const normDist = Math.hypot(
      dx / Math.max(0.005, slice.rx + minClearance),
      dz / Math.max(0.005, slice.rz + minClearance)
    );

    if (normDist < 1.0) {
      if (preserveBelowRim && yW <= rimY + 0.003 && normDist > 0.94) continue;

      if (yW >= rimY - 0.005 || cosT < 0.25) {
        if (normDist < 0.45 && yW >= profile.foreheadHairlineY - 0.012) {
          let targetYW = profile.crownTopY + minClearance;
          for (let step = 1; step <= 24; step++) {
            const testY = yW + (profile.crownTopY + minClearance - yW) * (step / 24);
            if (testY >= profile.crownTopY) {
              targetYW = profile.crownTopY + minClearance;
              break;
            }
            const upSlice = sampleSkullSlice(profile, testY);
            const upDz = zW - upSlice.czWorld;
            const upNorm = Math.hypot(
              dx / Math.max(0.005, upSlice.rx + minClearance),
              upDz / Math.max(0.005, upSlice.rz + minClearance)
            );
            if (upNorm >= 1.0) {
              targetYW = testY;
              break;
            }
          }
          pos.setY(i, targetYW - profile.headBindY);
          modified = true;
        } else if (normDist > 1e-4) {
          const scale = 1.004 / normDist;
          const clampedX = dx * scale;
          const clampedZW = slice.czWorld + dz * scale;
          pos.setXYZ(i, clampedX, yL, clampedZW - profile.headBindZ);
          modified = true;
        }
      }
    }
  }

  if (modified) {
    geoLocal.computeVertexNormals();
  }
  return geoLocal;
}

export function skullSurfaceLocalPoint(profile, yWorld, theta, clearanceMeters) {
  const slice = sampleSkullSlice(profile, Math.min(profile.crownTopY, Math.max(profile.slices[0].yWorld, yWorld)));
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const rx = slice.rx + clearanceMeters;
  const rz = slice.rz + clearanceMeters;
  return new Vector3(
    sinT * rx,
    yWorld - profile.headBindY,
    slice.czWorld + cosT * rz - profile.headBindZ
  );
}
