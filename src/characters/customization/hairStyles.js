import { CatmullRomCurve3, Vector3 } from '../shared/math3dChar.js';
import {
  BufferAttr,
  CharBufferGeometry,
  createSphereGeometry,
  createTorusGeometry,
  mergeGeometries
} from '../shared/geometryPrimitives.js';
import {
  applyVolumetricHairShading,
  buildFittedScalpCap,
  enforceHairSkullClearance,
  getHeadFitProfile,
  hairNoise,
  skullSurfaceLocalPoint
} from './hairFitting.js';

export const HAIR_CATEGORIES_BY_GENDER = {
  male: ['Afro', 'Curtos', 'Tranças', 'Dreadlocks', 'Outros'],
  female: ['Afro', 'Tranças', 'Dreadlocks', 'Ondulados', 'Apanhados']
};

export const HAIR_CATEGORIES = ['Afro', 'Curtos', 'Tranças', 'Dreadlocks', 'Outros'];

export const HAIR_STYLE_OPTIONS = [
  // ================= MALE CATALOG (26 styles) =================
  { id: 'afro', label: 'Afro volumoso', category: 'Afro', genders: ['male'], description: 'Coroa natural volumosa esculpida com cachos orgânicos' },
  { id: 'afroLow', label: 'Afro baixo', category: 'Afro', genders: ['male'], description: 'Afro natural compacto com contorno suave e alinhado' },
  { id: 'afroMed', label: 'Afro médio', category: 'Afro', genders: ['male'], description: 'Volume equilibrado em auréola texturizada' },
  { id: 'afroRound', label: 'Afro arredondado', category: 'Afro', genders: ['male'], description: 'Silhueta esférica clássica com cachos densos' },
  { id: 'afroFade', label: 'Afro c/ degradê', category: 'Afro', genders: ['male'], description: 'Topo afro volumoso combinado com laterais baixas' },

  { id: 'fade', label: 'Degradê médio', category: 'Curtos', genders: ['male'], description: 'Corte urbano moderno com topo texturizado e laterais baixas' },
  { id: 'lowFade', label: 'Degradê baixo', category: 'Curtos', genders: ['male'], description: 'Transição suave nas têmporas com topo natural definido' },
  { id: 'highFade', label: 'Degradê alto', category: 'Curtos', genders: ['male'], description: 'Topo alto texturizado com recorte lateral marcado' },
  { id: 'buzz', label: 'Corte baixo', category: 'Curtos', genders: ['male'], description: 'Corte rente anatómico com linha frontal e nuca limpas' },
  { id: 'texturedTop', label: 'Topo texturizado', category: 'Curtos', genders: ['male'], description: 'Camadas curtas direcionadas no topo com volume leve' },
  { id: 'waves', label: 'Corte c/ ondas', category: 'Curtos', genders: ['male'], description: 'Ondas definidas alinhadas ao contorno do crânio' },
  { id: 'shortCurly', label: 'Curto encaracolado', category: 'Curtos', genders: ['male'], description: 'Cachos curtos e definidos em torno da coroa' },

  { id: 'braids', label: 'Cornrows', category: 'Tranças', genders: ['male'], description: 'Tranças alinhadas da testa à nuca com volume contínuo' },
  { id: 'braidsShort', label: 'Tranças curtas', category: 'Tranças', genders: ['male'], description: 'Tranças soltas curtas até à altura do maxilar' },
  { id: 'boxBraids', label: 'Box braids', category: 'Tranças', genders: ['male'], description: 'Divisão quadriculada com tranças médias soltas em camadas' },
  { id: 'braidsBack', label: 'Tranças p/ trás', category: 'Tranças', genders: ['male'], description: 'Tranças grossas recolhidas para a nuca' },

  { id: 'dreads', label: 'Dreads médios', category: 'Dreadlocks', genders: ['male'], description: 'Dreads médios em camadas com movimento natural' },
  { id: 'dreadsShort', label: 'Dreads curtos', category: 'Dreadlocks', genders: ['male'], description: 'Dreads curtos dinâmicos em torno da coroa e têmporas' },
  { id: 'dreadsLong', label: 'Dreads compridos', category: 'Dreadlocks', genders: ['male'], description: 'Dreadlocks longos até aos ombros e costas' },
  { id: 'dreadsUp', label: 'Dreads presos', category: 'Dreadlocks', genders: ['male'], description: 'Dreadlocks apanhados em coroa alta na nuca' },
  { id: 'dreadsTop', label: 'Dreads topo alto', category: 'Dreadlocks', genders: ['male'], description: 'Laterais baixas com dreads caídos do topo' },

  { id: 'bun', label: 'Coque estruturado', category: 'Outros', genders: ['male'], description: 'Laterais baixas com coque alto estruturado' },
  { id: 'wavy', label: 'Ondulado', category: 'Outros', genders: ['male'], description: 'Mechas onduladas fluidas penteadas com movimento natural' },
  { id: 'curly', label: 'Encaracolado', category: 'Outros', genders: ['male'], description: 'Cachos médios definidos emoldurando testa e laterais' },
  { id: 'slickBack', label: 'Penteado p/ trás', category: 'Outros', genders: ['male'], description: 'Volume contínuo penteado para trás com textura marcada' },
  { id: 'sidePart', label: 'Risco lateral', category: 'Outros', genders: ['male'], description: 'Divisão lateral definida com volume assimétrico elegante' },

  // ================= FEMALE DEDICATED CATALOG (31 styles) =================
  { id: 'afroCurtoF', label: 'Afro curto', category: 'Afro', genders: ['female'], description: 'Afro curto feminino natural com recorte limpo nas têmporas' },
  { id: 'afroMedioF', label: 'Afro médio', category: 'Afro', genders: ['female'], description: 'Afro médio equilibrado emoldurando o rosto feminino' },
  { id: 'afroVolumosoF', label: 'Afro volumoso', category: 'Afro', genders: ['female'], description: 'Afro exuberante com cachos densos e volume em auréola' },
  { id: 'afroArredondadoF', label: 'Afro arredondado', category: 'Afro', genders: ['female'], description: 'Silhueta afro redonda clássica com textura rica' },
  { id: 'afroCaracoisF', label: 'Caracóis naturais', category: 'Afro', genders: ['female'], description: 'Afro com espirais definidos e coroa volumosa' },
  { id: 'afroLateraisF', label: 'Laterais trabalhadas', category: 'Afro', genders: ['female'], description: 'Afro volumoso no topo com laterais baixas e desenho fino' },

  { id: 'boxBraidsCurtasF', label: 'Box braids curtas', category: 'Tranças', genders: ['female'], description: 'Box braids pelo queixo com pontas seladas e balanço leve' },
  { id: 'boxBraidsMediasF', label: 'Box braids médias', category: 'Tranças', genders: ['female'], description: 'Box braids até aos ombros com risca definida' },
  { id: 'boxBraidsCompridasF', label: 'Box braids compridas', category: 'Tranças', genders: ['female'], description: 'Box braids longas caídas pelos ombros e costas' },
  { id: 'cornrowsF', label: 'Cornrows', category: 'Tranças', genders: ['female'], description: 'Tranças rasteiras alinhadas ao contorno feminino do crânio' },
  { id: 'trancasTrasF', label: 'Tranças p/ trás', category: 'Tranças', genders: ['female'], description: 'Tranças recolhidas em cascata contínua para as costas' },
  { id: 'trancasLateraisF', label: 'Tranças laterais', category: 'Tranças', genders: ['female'], description: 'Tranças caídas assimetricamente sobre um ombro' },
  { id: 'trancasGeometricasF', label: 'Tranças geométricas', category: 'Tranças', genders: ['female'], description: 'Desenho geométrico simétrico na coroa com pontas soltas' },

  { id: 'dreadsCurtosF', label: 'Dreads curtos', category: 'Dreadlocks', genders: ['female'], description: 'Dreadlocks curtos leves moldados à face' },
  { id: 'dreadsMediosF', label: 'Dreads médios', category: 'Dreadlocks', genders: ['female'], description: 'Dreadlocks médios pelos ombros com textura orgânica' },
  { id: 'dreadsCompridosF', label: 'Dreads compridos', category: 'Dreadlocks', genders: ['female'], description: 'Dreadlocks longos elegantes até ao meio das costas' },
  { id: 'dreadsPresosF', label: 'Dreads presos', category: 'Dreadlocks', genders: ['female'], description: 'Dreadlocks meio-presos com volume no topo da coroa' },
  { id: 'dreadsCoqueF', label: 'Dreads c/ coque', category: 'Dreadlocks', genders: ['female'], description: 'Dreadlocks recolhidos em coque alto na coroa' },
  { id: 'dreadsNaturaisF', label: 'Dreads naturais', category: 'Dreadlocks', genders: ['female'], description: 'Dreadlocks naturais de espessura variada e pontas livres' },

  { id: 'caracoisDefinidosF', label: 'Caracóis definidos', category: 'Ondulados', genders: ['female'], description: 'Caracóis volumosos definidos caindo pelos ombros' },
  { id: 'ondasMediasF', label: 'Ondas médias', category: 'Ondulados', genders: ['female'], description: 'Corte médio ondulado com movimento suave nas pontas' },
  { id: 'ondasCompridasF', label: 'Ondas compridas', category: 'Ondulados', genders: ['female'], description: 'Ondas longas fluidas em camadas sobre ombros e costas' },
  { id: 'cabeloVolumosoF', label: 'Cabelo volumoso', category: 'Ondulados', genders: ['female'], description: 'Ondas amplas com grande densidade lateral e traseira' },
  { id: 'cabeloFranjaF', label: 'Cabelo c/ franja', category: 'Ondulados', genders: ['female'], description: 'Comprimento médio com franja suave acima dos olhos' },
  { id: 'riscaLateralF', label: 'Risca lateral', category: 'Ondulados', genders: ['female'], description: 'Ondas fluidas com risca lateral profunda e caimento elegante' },

  { id: 'coqueAltoF', label: 'Coque alto', category: 'Apanhados', genders: ['female'], description: 'Coque alto polido com volume esculpido na coroa' },
  { id: 'coqueBaixoF', label: 'Coque baixo', category: 'Apanhados', genders: ['female'], description: 'Coque elegante na nuca com fios laterais suaves' },
  { id: 'raboCavaloF', label: 'Rabo de cavalo', category: 'Apanhados', genders: ['female'], description: 'Rabo de cavalo alto e fluido com caimento nas costas' },
  { id: 'cabeloApanhadoF', label: 'Cabelo apanhado', category: 'Apanhados', genders: ['female'], description: 'Apanhado clássico com volume frontal e mechas soltas' },
  { id: 'cabeloSoltoF', label: 'Cabelo solto', category: 'Apanhados', genders: ['female'], description: 'Cabelo liso-suave solto em camadas com caimento natural' },
  { id: 'trancasIncorporadasF', label: 'Tranças incorporadas', category: 'Apanhados', genders: ['female'], description: 'Coroa com tranças laterais integradas num apanhado alto' }
];

export function getHairStylesForGender(gender) {
  return HAIR_STYLE_OPTIONS.filter((opt) => opt.genders.includes(gender));
}

function addCurlLobes(parts, profile, lobes, noiseAmp = 0.09, segs = 18) {
  for (let k = 0; k < lobes.length; k++) {
    const [lx, ly, lz, lr] = lobes[k];
    const lobe = createSphereGeometry(lr, segs, Math.max(10, Math.round(segs * 0.7)));
    const lp = lobe.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const vx = lp.getX(i);
      const vy = lp.getY(i);
      const vz = lp.getZ(i);
      const d = 1 + hairNoise(vx * 7 + k, vy * 7, vz * 7) * noiseAmp;
      lp.setXYZ(i, vx * d + lx, vy * d + ly, vz * d + lz);
    }
    lobe.computeVertexNormals();
    parts.push(applyVolumetricHairShading(lobe, profile));
  }
}

function buildTaperedStrand(
  curve,
  segments,
  radiusStart,
  radiusEnd,
  radialSegs,
  profile,
  plaitFreq = 0,
  plaitAmp = 0,
  aspectX = 1.0
) {
  const frames = curve.computeFrenetFrames(segments, false);
  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const center = curve.getPointAt(t);
    const normal = frames.normals[i];
    const binormal = frames.binormals[i];
    const tipClose = i === segments ? 0.38 : 1.0;
    const baseR = (radiusStart * (1 - t) + radiusEnd * t) * tipClose;

    for (let s = 0; s <= radialSegs; s++) {
      const u = s / radialSegs;
      const phi = u * Math.PI * 2;
      const plait = plaitFreq > 0 ? 1 + Math.sin(t * plaitFreq + phi * 2.0) * plaitAmp : 1.0;
      const rx = baseR * plait * aspectX;
      const ry = baseR * plait;

      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      positions.push(
        center.x + normal.x * cosP * rx + binormal.x * sinP * ry,
        center.y + normal.y * cosP * rx + binormal.y * sinP * ry,
        center.z + normal.z * cosP * rx + binormal.z * sinP * ry
      );
      uvs.push(u, t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < segments; i++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = i * stride + s;
      const b = i * stride + (s + 1);
      const c = (i + 1) * stride + (s + 1);
      const d = (i + 1) * stride + s;
      indices.push(a, b, c, a, c, d);
    }
  }

  const tipCenter = curve.getPointAt(1.0);
  const tangentEnd = curve.getTangentAt(1.0);
  const tipIdx = positions.length / 3;
  positions.push(
    tipCenter.x + tangentEnd.x * radiusEnd * 0.45,
    tipCenter.y + tangentEnd.y * radiusEnd * 0.45,
    tipCenter.z + tangentEnd.z * radiusEnd * 0.45
  );
  uvs.push(0.5, 1.0);
  const lastBase = segments * stride;
  for (let s = 0; s < radialSegs; s++) {
    indices.push(tipIdx, lastBase + s, lastBase + s + 1);
  }

  const rootCenter = curve.getPointAt(0.0);
  const rootIdx = positions.length / 3;
  positions.push(rootCenter.x, rootCenter.y, rootCenter.z);
  uvs.push(0.5, 0.0);
  for (let s = 0; s < radialSegs; s++) {
    indices.push(rootIdx, s + 1, s);
  }

  const geo = new CharBufferGeometry();
  geo.setAttribute('position', new BufferAttr(new Float32Array(positions), 3));
  geo.setAttribute('uv', new BufferAttr(new Float32Array(uvs), 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return applyVolumetricHairShading(geo, profile);
}

function buildSkullHuggingRow(
  profile,
  xFrac,
  radius,
  tailDrop = 0.0,
  plaitFreq = 26,
  clearance = 0.0055
) {
  const s = profile.gender === 'female' ? 0.93 : 1.0;
  const pts = [];

  const arcSteps = 6;
  for (let k = 0; k <= arcSteps; k++) {
    const t = k / arcSteps;
    const elevAngle = -0.35 + t * (Math.PI + 0.52);
    const cosE = Math.cos(elevAngle);
    const sinE = Math.sin(elevAngle);

    const latOffset = xFrac * 0.060 * s * (0.78 + 0.28 * Math.sin(t * Math.PI));
    const yW = profile.slices[5].yWorld + 0.02 + Math.max(0.0, sinE) * (profile.crownTopY - profile.slices[5].yWorld - 0.012);
    const yClamped = t < 0.15
      ? profile.foreheadHairlineY + t * 0.18
      : t > 0.82
        ? (tailDrop > 0 ? profile.napeY + (1 - t) * 0.25 : profile.napeY + radius * 0.65 + (1 - t) * 0.25)
        : Math.max(profile.foreheadHairlineY, yW);

    const theta = Math.atan2(latOffset, cosE * 0.085);
    pts.push(skullSurfaceLocalPoint(profile, yClamped, theta, clearance));
  }

  if (tailDrop > 0) {
    const last = pts[pts.length - 1];
    pts.push(new Vector3(last.x * 1.03, last.y - tailDrop * 0.5, last.z - 0.008));
    pts.push(new Vector3(last.x * 1.06, last.y - tailDrop, last.z - 0.012));
  }

  const curve = new CatmullRomCurve3(pts);
  return buildTaperedStrand(curve, 18, radius, radius * (tailDrop > 0 ? 0.65 : 0.48), 8, profile, plaitFreq, plaitFreq > 0 ? 0.14 : 0);
}

function buildCrownHangingStrands(profile, opts) {
  const parts = [];
  const shoulderGuardZ = -0.028;
  const minClearZ = profile.gender === 'female' ? 0.086 : 0.092;

  for (let i = 0; i < opts.count; i++) {
    const frac = opts.backOnly ? -0.82 + (i / Math.max(1, opts.count - 1)) * 1.64 : (i / opts.count) * Math.PI * 2;
    const ang = opts.backOnly ? Math.PI + frac : frac;
    const cosA = Math.cos(ang);
    const sinA = Math.sin(ang);
    const isFront = cosA > 0.12;
    const sideSign = sinA >= 0 ? 1 : -1;

    let rootTheta = ang;
    if (isFront) {
      if (opts.sidePartSign) {
        const pushSign = Math.sin(ang) >= -0.22 ? 1 : -1;
        rootTheta = Math.atan2(
          Math.sin(ang) * 0.65 + pushSign * 0.45,
          cosA * 0.72
        );
      } else if (opts.centerPart !== false && Math.abs(sinA) < 0.42) {
        rootTheta = Math.atan2(sideSign * (0.44 + (i % 2) * 0.12), cosA * 0.85);
      }
    }

    const rootY = profile.crownTopY - 0.005;
    const shoulderY = profile.crownTopY - 0.056 - (isFront ? 0.0 : 0.008);
    const p0 = skullSurfaceLocalPoint(profile, rootY, rootTheta, 0.0035);
    const p1 = skullSurfaceLocalPoint(profile, shoulderY, rootTheta, 0.0085);

    const flare = Math.min(1.26, opts.flare) * (isFront ? 1.04 : 1.0);
    const midY = p1.y - opts.lengthMeters * 0.46;
    const endY = p1.y - opts.lengthMeters - (i % 3) * 0.010;

    const midX = p1.x * flare + (isFront ? sideSign * 0.018 : 0) + (opts.sideSweep ?? 0) * 0.45;
    const endX = p1.x * (flare * 0.99) + (isFront ? sideSign * 0.020 : 0) + (opts.sideSweep ?? 0);

    const midZ = isFront
      ? Math.min(0.014, p1.z * 0.48)
      : Math.min(shoulderGuardZ, p1.z * flare - 0.010);
    const endZ = isFront
      ? Math.min(-0.012, p1.z * 0.14 - 0.014)
      : Math.min(shoulderGuardZ - 0.014, p1.z * flare - 0.016);

    const safeMidZ = cosA < -0.3 ? Math.min(midZ, -minClearZ * 0.96) : midZ;
    const safeEndZ = cosA < -0.3 ? Math.min(endZ, -minClearZ * 1.05) : endZ;

    const ctrlPts = [p0, p1];
    if (opts.waveAmp && opts.waveFreq) {
      const steps = 4;
      for (let w = 1; w <= steps; w++) {
        const wt = w / steps;
        const wy = p1.y + (endY - p1.y) * wt;
        const wx = p1.x + (endX - p1.x) * wt + Math.sin(wt * Math.PI * opts.waveFreq + i * 0.8) * opts.waveAmp;
        const wz =
          (wt < 0.5 ? p1.z + (safeMidZ - p1.z) * (wt * 2) : safeMidZ + (safeEndZ - safeMidZ) * ((wt - 0.5) * 2)) +
          Math.cos(wt * Math.PI * opts.waveFreq + i * 0.6) * opts.waveAmp * 0.65;
        ctrlPts.push(new Vector3(wx, wy, wz));
      }
    } else {
      ctrlPts.push(new Vector3(midX, midY, safeMidZ));
      ctrlPts.push(new Vector3(endX, endY, safeEndZ));
    }

    const curve = new CatmullRomCurve3(ctrlPts);
    parts.push(
      buildTaperedStrand(
        curve,
        opts.waveAmp ? 18 : 14,
        opts.radius,
        opts.radius * 0.68,
        opts.radialSegs ?? 8,
        profile,
        opts.plaitFreq ?? 0,
        opts.plaitAmp ?? 0,
        opts.waveAmp ? 1.45 : 1.0
      )
    );
  }
  return parts;
}

export function buildHairGeometry(style, gender = 'male') {
  const profile = getHeadFitProfile(gender);
  const parts = [];
  const s = gender === 'female' ? 0.94 : 1.0;

  parts.push(
    buildFittedScalpCap(profile, {
      baseThickness: 0.0024,
      bumpAmp: 0.0014
    })
  );

  if (style === 'afro' || style === 'afroVolumosoF') {
    const vol = style === 'afroVolumosoF' ? 1.04 : 1.0;
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.008,
        topVolume: 0.046 * vol,
        sideVolume: 0.044 * vol,
        backVolume: 0.036 * vol,
        topHeightBoost: 0.046 * vol,
        bumpAmp: 0.011,
        fadeSides: 0.12
      })
    );
    addCurlLobes(
      parts,
      profile,
      [
        [0.0, 0.214 * s, -0.016, 0.078 * vol],
        [0.072 * s, 0.188 * s, -0.010, 0.066 * vol],
        [-0.072 * s, 0.188 * s, -0.010, 0.066 * vol],
        [0.090 * s, 0.146 * s, -0.022, 0.060 * vol],
        [-0.090 * s, 0.146 * s, -0.022, 0.060 * vol],
        [0.058 * s, 0.166 * s, -0.072 * s, 0.064 * vol],
        [-0.058 * s, 0.166 * s, -0.072 * s, 0.064 * vol],
        [0.0, 0.142 * s, -0.084 * s, 0.066 * vol],
        [0.052 * s, 0.178 * s, 0.042 * s, 0.054 * vol],
        [-0.052 * s, 0.178 * s, 0.042 * s, 0.054 * vol],
        [0.0, 0.188 * s, 0.048 * s, 0.056 * vol]
      ],
      0.09,
      16
    );
  } else if (style === 'afroLow' || style === 'afroCurtoF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.006,
        topVolume: 0.020,
        sideVolume: 0.016,
        backVolume: 0.014,
        topHeightBoost: 0.020,
        bumpAmp: 0.0065,
        fadeSides: style === 'afroCurtoF' ? 0.22 : 0.16
      })
    );
    addCurlLobes(
      parts,
      profile,
      [
        [0.0, 0.190 * s, -0.008, 0.050],
        [0.052 * s, 0.172 * s, 0.002, 0.042],
        [-0.052 * s, 0.172 * s, 0.002, 0.042],
        [0.0, 0.164 * s, -0.066 * s, 0.048]
      ],
      0.07,
      14
    );
  } else if (style === 'afroMed' || style === 'afroMedioF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.007,
        topVolume: 0.034,
        sideVolume: 0.030,
        backVolume: 0.026,
        topHeightBoost: 0.034,
        bumpAmp: 0.0085,
        fadeSides: 0.14
      })
    );
    addCurlLobes(
      parts,
      profile,
      [
        [0.0, 0.200 * s, -0.012, 0.066],
        [0.064 * s, 0.180 * s, -0.006, 0.056],
        [-0.064 * s, 0.180 * s, -0.006, 0.056],
        [0.076 * s, 0.142 * s, -0.020, 0.050],
        [-0.076 * s, 0.142 * s, -0.020, 0.050],
        [0.0, 0.150 * s, -0.076 * s, 0.058],
        [0.038 * s, 0.176 * s, 0.044 * s, 0.046],
        [-0.038 * s, 0.176 * s, 0.044 * s, 0.046]
      ],
      0.08,
      16
    );
  } else if (style === 'afroRound' || style === 'afroArredondadoF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.009,
        topVolume: 0.052,
        sideVolume: 0.052,
        backVolume: 0.046,
        topHeightBoost: 0.050,
        bumpAmp: 0.009,
        fadeSides: 0.06
      })
    );
    addCurlLobes(
      parts,
      profile,
      [
        [0.0, 0.220 * s, -0.012, 0.082],
        [0.082 * s, 0.186 * s, -0.012, 0.070],
        [-0.082 * s, 0.186 * s, -0.012, 0.070],
        [0.096 * s, 0.140 * s, -0.020, 0.064],
        [-0.096 * s, 0.140 * s, -0.020, 0.064],
        [0.0, 0.152 * s, -0.088 * s, 0.072],
        [0.052 * s, 0.182 * s, 0.048 * s, 0.056],
        [-0.052 * s, 0.182 * s, 0.048 * s, 0.056],
        [0.0, 0.194 * s, 0.052 * s, 0.058]
      ],
      0.08,
      16
    );
  } else if (style === 'afroFade' || style === 'afroLateraisF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0032,
        topVolume: 0.042,
        sideVolume: 0.012,
        backVolume: 0.014,
        topHeightBoost: 0.046,
        bumpAmp: 0.0095,
        fadeSides: 0.88,
        fadeStartT: 0.42
      })
    );
    addCurlLobes(
      parts,
      profile,
      [
        [0.0, 0.214 * s, -0.008, 0.058],
        [0.048 * s, 0.200 * s, 0.004, 0.048],
        [-0.048 * s, 0.200 * s, 0.004, 0.048],
        [0.0, 0.194 * s, 0.044 * s, 0.046],
        [0.0, 0.188 * s, -0.062 * s, 0.050]
      ],
      0.10,
      16
    );
  } else if (style === 'afroCaracoisF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.006,
        topVolume: 0.036,
        sideVolume: 0.036,
        backVolume: 0.030,
        topHeightBoost: 0.034,
        bumpAmp: 0.009
      })
    );
    const curls = [];
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2;
      const r = 0.086 * s;
      curls.push([Math.sin(a) * r * 0.94, (0.172 + (i % 3) * 0.016) * s, Math.cos(a) * r - 0.014, 0.034]);
    }
    curls.push([0, 0.216 * s, -0.01, 0.048], [0.042 * s, 0.205 * s, 0.015, 0.040], [-0.042 * s, 0.205 * s, 0.015, 0.040]);
    addCurlLobes(parts, profile, curls, 0.13, 12);
  } else if (style === 'buzz') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0038,
        topVolume: 0.0022,
        bumpAmp: 0.0018,
        napeTrimY: 0.004
      })
    );
  } else if (style === 'lowFade') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0032,
        topVolume: 0.018,
        sideVolume: 0.008,
        backVolume: 0.008,
        topHeightBoost: 0.016,
        bumpAmp: 0.0055,
        fadeSides: 0.72,
        fadeStartT: 0.28
      })
    );
    addCurlLobes(
      parts,
      profile,
      [
        [0.0, 0.184, 0.010, 0.042],
        [0.038, 0.178, 0.006, 0.036],
        [-0.038, 0.178, 0.006, 0.036]
      ],
      0.07,
      14
    );
  } else if (style === 'fade') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0030,
        topVolume: 0.025,
        sideVolume: 0.006,
        backVolume: 0.007,
        topHeightBoost: 0.022,
        bumpAmp: 0.007,
        fadeSides: 0.85,
        fadeStartT: 0.36
      })
    );
  } else if (style === 'highFade') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0028,
        topVolume: 0.036,
        sideVolume: 0.003,
        backVolume: 0.004,
        topHeightBoost: 0.036,
        bumpAmp: 0.0085,
        fadeSides: 0.94,
        fadeStartT: 0.46
      })
    );
    addCurlLobes(
      parts,
      profile,
      [
        [0.0, 0.212, 0.008, 0.044],
        [0.035, 0.205, 0.010, 0.036],
        [-0.035, 0.205, 0.010, 0.036]
      ],
      0.09,
      14
    );
  } else if (style === 'texturedTop') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0030,
        topVolume: 0.022,
        sideVolume: 0.005,
        backVolume: 0.006,
        topHeightBoost: 0.020,
        bumpAmp: 0.006,
        fadeSides: 0.82,
        fadeStartT: 0.35
      })
    );
    for (let i = 0; i < 14; i++) {
      const rx = ((i % 5) - 2) * 0.021;
      const rz = (Math.floor(i / 5) - 1) * 0.036;
      const curve = new CatmullRomCurve3([
        new Vector3(rx * 0.85, 0.174, rz - 0.018),
        new Vector3(rx, 0.202 + (i % 2) * 0.008, rz + 0.008),
        new Vector3(rx * 1.04, 0.194, rz + 0.034)
      ]);
      parts.push(buildTaperedStrand(curve, 10, 0.013, 0.007, 8, profile));
    }
  } else if (style === 'waves') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0042,
        topVolume: 0.004,
        bumpAmp: 0.0036,
        waveFreq: 18.0,
        napeTrimY: 0.003
      })
    );
  } else if (style === 'shortCurly') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.004,
        topVolume: 0.020,
        sideVolume: 0.014,
        backVolume: 0.014,
        topHeightBoost: 0.018,
        bumpAmp: 0.0055,
        fadeSides: 0.45,
        fadeStartT: 0.24
      })
    );
    const ringPts = 18;
    const curls = [];
    for (let i = 0; i < ringPts; i++) {
      const a = (i / ringPts) * Math.PI * 2;
      const r = 0.064;
      curls.push([Math.sin(a) * r * 0.9, 0.186 - Math.max(0, Math.cos(a)) * 0.01, Math.cos(a) * r - 0.012, 0.024]);
    }
    curls.push([0, 0.202, -0.008, 0.032], [0.03, 0.198, 0.018, 0.026], [-0.03, 0.198, 0.018, 0.026]);
    addCurlLobes(parts, profile, curls, 0.11, 12);
  } else if (style === 'braids' || style === 'cornrowsF') {
    const numRows = style === 'cornrowsF' ? 13 : 11;
    for (let r = 0; r < numRows; r++) {
      const frac = (r / (numRows - 1)) * 2 - 1;
      parts.push(buildSkullHuggingRow(profile, frac, style === 'cornrowsF' ? 0.0095 : 0.0105, 0.035, 28, 0.0055));
    }
  } else if (style === 'braidsBack' || style === 'trancasTrasF') {
    const numRows = style === 'trancasTrasF' ? 9 : 7;
    for (let r = 0; r < numRows; r++) {
      const frac = (r / (numRows - 1)) * 2 - 1;
      parts.push(
        buildSkullHuggingRow(
          profile,
          frac * 0.85,
          style === 'trancasTrasF' ? 0.012 : 0.0135,
          style === 'trancasTrasF' ? 0.16 : 0.085,
          24,
          0.0065
        )
      );
    }
  } else if (style === 'braidsShort' || style === 'boxBraidsCurtasF') {
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: style === 'boxBraidsCurtasF' ? 24 : 18,
        lengthMeters: style === 'boxBraidsCurtasF' ? 0.145 : 0.125,
        radius: 0.0092,
        flare: 1.20,
        plaitFreq: 26,
        plaitAmp: 0.14
      })
    );
  } else if (style === 'boxBraids' || style === 'boxBraidsMediasF') {
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: style === 'boxBraidsMediasF' ? 28 : 22,
        lengthMeters: style === 'boxBraidsMediasF' ? 0.215 : 0.185,
        radius: 0.0096,
        flare: 1.22,
        plaitFreq: 30,
        plaitAmp: 0.15
      })
    );
  } else if (style === 'boxBraidsCompridasF') {
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: 30,
        lengthMeters: 0.30,
        radius: 0.0095,
        flare: 1.24,
        plaitFreq: 34,
        plaitAmp: 0.15
      })
    );
  } else if (style === 'trancasLateraisF') {
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: 20,
        lengthMeters: 0.24,
        radius: 0.010,
        flare: 1.28,
        sideSweep: 0.055,
        sidePartSign: 1,
        plaitFreq: 30,
        plaitAmp: 0.14
      })
    );
  } else if (style === 'trancasGeometricasF') {
    for (let r = -3; r <= 3; r++) {
      parts.push(buildSkullHuggingRow(profile, r / 3.4, 0.0095, 0.11, 28, 0.0055));
    }
    const crossA = new CatmullRomCurve3([
      skullSurfaceLocalPoint(profile, profile.foreheadHairlineY + 0.015, -0.55, 0.006),
      skullSurfaceLocalPoint(profile, profile.crownTopY - 0.005, 0.0, 0.007),
      skullSurfaceLocalPoint(profile, profile.crownTopY - 0.040, Math.PI - 0.55, 0.006)
    ]);
    const crossB = new CatmullRomCurve3([
      skullSurfaceLocalPoint(profile, profile.foreheadHairlineY + 0.015, 0.55, 0.006),
      skullSurfaceLocalPoint(profile, profile.crownTopY - 0.005, 0.0, 0.007),
      skullSurfaceLocalPoint(profile, profile.crownTopY - 0.040, Math.PI + 0.55, 0.006)
    ]);
    parts.push(buildTaperedStrand(crossA, 14, 0.0085, 0.0085, 8, profile, 22, 0.12));
    parts.push(buildTaperedStrand(crossB, 14, 0.0085, 0.0085, 8, profile, 22, 0.12));
  } else if (style === 'dreadsShort' || style === 'dreadsCurtosF') {
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: 16,
        lengthMeters: 0.09,
        radius: 0.0115,
        flare: 1.24,
        plaitFreq: 18,
        plaitAmp: 0.10
      })
    );
    addCurlLobes(parts, profile, [[0, 0.200 * s, -0.010, 0.042]], 0.08, 12);
  } else if (style === 'dreads' || style === 'dreadsMediosF' || style === 'dreadsNaturaisF') {
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: style === 'dreadsNaturaisF' ? 20 : 17,
        lengthMeters: style === 'dreadsNaturaisF' ? 0.20 : 0.155,
        radius: style === 'dreadsNaturaisF' ? 0.0115 : 0.0125,
        flare: 1.32,
        plaitFreq: 22,
        plaitAmp: 0.12
      })
    );
  } else if (style === 'dreadsLong' || style === 'dreadsCompridosF') {
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: 19,
        lengthMeters: style === 'dreadsCompridosF' ? 0.29 : 0.24,
        radius: 0.0122,
        flare: 1.38,
        plaitFreq: 26,
        plaitAmp: 0.12
      })
    );
  } else if (style === 'dreadsUp' || style === 'dreadsPresosF' || style === 'dreadsCoqueF') {
    const tieY = style === 'dreadsCoqueF' ? 0.214 * s : 0.206 * s;
    const tieZ = -0.046 * s;
    for (let i = 0; i < 14; i++) {
      const ang = (i / 14) * Math.PI * 2;
      const p0 = skullSurfaceLocalPoint(profile, profile.templeHairlineY + 0.025, ang, 0.004);
      const pGather = new Vector3(Math.sin(ang) * 0.032, tieY, Math.cos(ang) * 0.032 + tieZ);
      const pTip = style === 'dreadsCoqueF'
        ? new Vector3(Math.sin(ang + 0.6) * 0.044, tieY + 0.020 + (i % 2) * 0.010, tieZ + Math.cos(ang + 0.6) * 0.044)
        : new Vector3(Math.sin(ang) * 0.068, tieY + 0.034 + (i % 2) * 0.012, tieZ + Math.cos(ang) * 0.062);
      parts.push(buildTaperedStrand(new CatmullRomCurve3([p0, pGather, pTip]), 14, 0.0125, 0.010, 8, profile, 18, 0.11));
    }
    if (style === 'dreadsPresosF') {
      parts.push(
        ...buildCrownHangingStrands(profile, {
          count: 10,
          lengthMeters: 0.20,
          radius: 0.011,
          flare: 1.28,
          backOnly: true,
          plaitFreq: 22,
          plaitAmp: 0.10
        })
      );
    }
    const tie = createTorusGeometry(0.038, 0.0065, 10, 20);
    tie.rotateX(Math.PI / 2 - 0.25);
    tie.translate(0, tieY - 0.004, tieZ);
    parts.push(applyVolumetricHairShading(tie, profile));
  } else if (style === 'dreadsTop') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.003,
        topVolume: 0.012,
        fadeSides: 0.85,
        fadeStartT: 0.42
      })
    );
    for (let i = 0; i < 12; i++) {
      const tx = ((i % 4) - 1.5) * 0.030;
      const tz = (Math.floor(i / 4) - 1) * 0.036;
      const curve = new CatmullRomCurve3([
        new Vector3(tx * 0.6, 0.188, tz - 0.014),
        new Vector3(tx * 1.15, 0.222, tz + 0.012),
        new Vector3(tx * 1.52, 0.165 - (i % 2) * 0.014, tz + 0.044)
      ]);
      parts.push(buildTaperedStrand(curve, 12, 0.013, 0.010, 8, profile, 16, 0.10));
    }
  } else if (style === 'wavy' || style === 'ondasMediasF' || style === 'ondasCompridasF' || style === 'cabeloVolumosoF') {
    const isLong = style === 'ondasCompridasF' || style === 'cabeloVolumosoF';
    const isVol = style === 'cabeloVolumosoF';
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.006,
        topVolume: isVol ? 0.028 : 0.018,
        sideVolume: isVol ? 0.024 : 0.012,
        backVolume: isVol ? 0.020 : 0.012,
        topHeightBoost: isVol ? 0.022 : 0.014,
        bumpAmp: 0.0055,
        waveFreq: 14.0
      })
    );
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: isVol ? 22 : 16,
        lengthMeters: isLong ? 0.28 : style === 'ondasMediasF' ? 0.19 : 0.145,
        radius: isVol ? 0.020 : 0.017,
        flare: isVol ? 1.46 : 1.32,
        waveAmp: isVol ? 0.016 : 0.011,
        waveFreq: isLong ? 2.4 : 1.8,
        radialSegs: 9
      })
    );
  } else if (style === 'curly' || style === 'caracoisDefinidosF') {
    const isFemaleCurls = style === 'caracoisDefinidosF';
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.006,
        topVolume: isFemaleCurls ? 0.028 : 0.024,
        sideVolume: isFemaleCurls ? 0.026 : 0.020,
        backVolume: isFemaleCurls ? 0.022 : 0.018,
        topHeightBoost: 0.024,
        bumpAmp: 0.007
      })
    );
    const lobes = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      const r = 0.082 * s;
      lobes.push([
        Math.sin(a) * r * 0.94,
        (0.168 + (i % 3) * 0.015 - Math.max(0, Math.cos(a)) * 0.01) * s,
        Math.cos(a) * r - 0.015,
        0.032
      ]);
    }
    addCurlLobes(parts, profile, lobes, 0.12, 13);
    if (isFemaleCurls) {
      parts.push(
        ...buildCrownHangingStrands(profile, {
          count: 16,
          lengthMeters: 0.21,
          radius: 0.016,
          flare: 1.38,
          waveAmp: 0.018,
          waveFreq: 3.2
        })
      );
    }
  } else if (style === 'slickBack') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0055,
        topVolume: 0.018,
        sideVolume: 0.008,
        backVolume: 0.010,
        topHeightBoost: 0.016,
        bumpAmp: 0.0032,
        fadeSides: 0.35
      })
    );
    for (let r = -2; r <= 2; r++) {
      const thetaFrac = r * 0.32;
      parts.push(buildSkullHuggingRow(profile, thetaFrac, 0.013, 0, 0, 0.0065));
    }
  } else if (style === 'sidePart' || style === 'riscaLateralF') {
    const isFemale = style === 'riscaLateralF';
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0055,
        topVolume: isFemale ? 0.020 : 0.016,
        sideVolume: 0.012,
        backVolume: 0.010,
        topHeightBoost: 0.014,
        bumpAmp: 0.0032
      })
    );
    for (let r = 0; r < 6; r++) {
      const zOff = 0.048 - r * 0.022;
      const curve = new CatmullRomCurve3([
        new Vector3(-0.040 * s, (0.184 - r * 0.005) * s, zOff - 0.008),
        new Vector3(0.012 * s, (0.204 - r * 0.005) * s, zOff - 0.012),
        new Vector3(0.072 * s, (0.174 - r * 0.007) * s, zOff - 0.020)
      ]);
      parts.push(buildTaperedStrand(curve, 14, 0.018, 0.012, 9, profile));
    }
    if (isFemale) {
      parts.push(
        ...buildCrownHangingStrands(profile, {
          count: 16,
          lengthMeters: 0.22,
          radius: 0.016,
          flare: 1.32,
          sidePartSign: 1,
          waveAmp: 0.009,
          waveFreq: 1.8
        })
      );
    }
  } else if (style === 'cabeloFranjaF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0055,
        topVolume: 0.016,
        sideVolume: 0.012,
        backVolume: 0.012,
        topHeightBoost: 0.014,
        bumpAmp: 0.0035
      })
    );
    for (let b = -3; b <= 3; b++) {
      const bx = b * 0.015;
      const rootPt = skullSurfaceLocalPoint(profile, profile.foreheadHairlineY + 0.022, b * 0.22, 0.007);
      const midPt = new Vector3(bx * 1.15, profile.foreheadHairlineY - profile.headBindY + 0.006, 0.084 - Math.abs(b) * 0.006);
      const tipPt = new Vector3(bx * 1.28, profile.foreheadHairlineY - profile.headBindY - 0.013, 0.082 - Math.abs(b) * 0.007);
      parts.push(buildTaperedStrand(new CatmullRomCurve3([rootPt, midPt, tipPt]), 10, 0.0125, 0.0045, 8, profile, 0, 0, 1.5));
    }
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: 16,
        lengthMeters: 0.19,
        radius: 0.016,
        flare: 1.30,
        waveAmp: 0.006,
        waveFreq: 1.4
      })
    );
  } else if (style === 'cabeloSoltoF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0055,
        topVolume: 0.015,
        sideVolume: 0.011,
        backVolume: 0.011,
        topHeightBoost: 0.012,
        bumpAmp: 0.0028
      })
    );
    parts.push(
      ...buildCrownHangingStrands(profile, {
        count: 20,
        lengthMeters: 0.26,
        radius: 0.0165,
        flare: 1.28,
        waveAmp: 0.004,
        waveFreq: 1.1
      })
    );
  } else if (style === 'bun' || style === 'coqueAltoF' || style === 'cabeloApanhadoF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.0048,
        topVolume: 0.012,
        sideVolume: 0.006,
        backVolume: 0.008,
        topHeightBoost: 0.010,
        bumpAmp: 0.0024
      })
    );
    const bunScale = style === 'coqueAltoF' ? 1.12 : style === 'cabeloApanhadoF' ? 1.18 : 1.0;
    const bun = createSphereGeometry(0.052 * bunScale, 22, 16);
    bun.scale(0.96, 0.86, 1.06);
    bun.translate(0, 0.214 * s, -0.066 * s);
    parts.push(applyVolumetricHairShading(bun, profile));

    const tie = createTorusGeometry(0.036 * bunScale, 0.006, 10, 20);
    tie.rotateX(Math.PI / 2 - 0.35);
    tie.translate(0, 0.190 * s, -0.056 * s);
    parts.push(applyVolumetricHairShading(tie, profile));

    if (style === 'cabeloApanhadoF') {
      for (const side of [-1, 1]) {
        const wisp = new CatmullRomCurve3([
          skullSurfaceLocalPoint(profile, profile.templeHairlineY + 0.015, side * 0.72, 0.004),
          new Vector3(side * 0.068, 0.065, 0.032),
          new Vector3(side * 0.062, 0.015, 0.025)
        ]);
        parts.push(buildTaperedStrand(wisp, 10, 0.0075, 0.0025, 7, profile));
      }
    }
  } else if (style === 'coqueBaixoF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.005,
        topVolume: 0.012,
        sideVolume: 0.008,
        backVolume: 0.009,
        topHeightBoost: 0.010,
        bumpAmp: 0.0025
      })
    );
    const lowBun = createSphereGeometry(0.052, 22, 16);
    lowBun.scale(1.06, 0.88, 0.94);
    lowBun.translate(0, 0.072, -0.098);
    parts.push(applyVolumetricHairShading(lowBun, profile));
    const tie = createTorusGeometry(0.034, 0.0055, 10, 20);
    tie.rotateX(Math.PI / 2 + 0.35);
    tie.translate(0, 0.082, -0.088);
    parts.push(applyVolumetricHairShading(tie, profile));
  } else if (style === 'raboCavaloF') {
    parts.push(
      buildFittedScalpCap(profile, {
        baseThickness: 0.005,
        topVolume: 0.012,
        sideVolume: 0.006,
        backVolume: 0.008,
        topHeightBoost: 0.010,
        bumpAmp: 0.0025
      })
    );
    const tailAnchorY = 0.145;
    const tailAnchorZ = -0.096;
    const tie = createTorusGeometry(0.026, 0.006, 10, 20);
    tie.rotateX(Math.PI / 2 - 0.55);
    tie.translate(0, tailAnchorY, tailAnchorZ);
    parts.push(applyVolumetricHairShading(tie, profile));

    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const ox = Math.sin(ang) * 0.022;
      const curve = new CatmullRomCurve3([
        new Vector3(ox * 0.6, tailAnchorY, tailAnchorZ + 0.010),
        new Vector3(ox * 1.4, tailAnchorY + 0.010, tailAnchorZ - 0.042),
        new Vector3(ox * 2.1, tailAnchorY - 0.105, tailAnchorZ - 0.068),
        new Vector3(ox * 2.3 + Math.sin(i) * 0.008, tailAnchorY - 0.245 - (i % 3) * 0.014, tailAnchorZ - 0.056)
      ]);
      parts.push(buildTaperedStrand(curve, 16, 0.015, 0.006, 8, profile));
    }
  } else if (style === 'trancasIncorporadasF') {
    for (let r = -3; r <= 3; r++) {
      parts.push(buildSkullHuggingRow(profile, r / 3.4, 0.010, 0, 26, 0.0055));
    }
    const bun = createSphereGeometry(0.054, 22, 16);
    bun.scale(0.98, 0.88, 1.04);
    bun.translate(0, 0.214 * s, -0.060 * s);
    parts.push(applyVolumetricHairShading(bun, profile));
    const tie = createTorusGeometry(0.036, 0.006, 10, 20);
    tie.rotateX(Math.PI / 2 - 0.35);
    tie.translate(0, 0.190 * s, -0.050 * s);
    parts.push(applyVolumetricHairShading(tie, profile));
  }

  const merged = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error(`Failed to build hair geometry for style "${style}" (${gender})`);
  }

  return enforceHairSkullClearance(merged, profile, 0.0024, true);
}
