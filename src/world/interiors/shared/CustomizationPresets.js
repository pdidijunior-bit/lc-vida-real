export const WALL_FINISH_PRESETS = Object.freeze([
  { id: 'estuque_branco', label: 'Estuque Branco Puro', hex: '#f1eee7', map: 'plaster', roughness: 0.72, reflectivity: 0.14 },
  { id: 'travertino_quente', label: 'Mármore Travertino', hex: '#e5dac8', map: 'marble', roughness: 0.34, reflectivity: 0.32 },
  { id: 'areia_talatona', label: 'Areia Quente Talatona', hex: '#e4cfb3', map: 'plaster', roughness: 0.74, reflectivity: 0.12 },
  { id: 'cinza_mineral', label: 'Cinza Mineral Suave', hex: '#cfd5dc', map: 'plaster', roughness: 0.70, reflectivity: 0.15 },
  { id: 'betao_arquitetonico', label: 'Betão Arquitetónico', hex: '#9ea5ae', map: 'polishedConcrete', roughness: 0.48, reflectivity: 0.24 },
  { id: 'antracite_nobre', label: 'Antracite Contemporâneo', hex: '#343a44', map: 'graphite', roughness: 0.56, reflectivity: 0.22 }
]);

export const WALL_GRADIENT_PRESETS = Object.freeze([
  { id: 'monocromo_suave', label: 'Monocromático Suave', accentHex: '#ded9cf', map: 'plaster', blendStrength: 0.08 },
  { id: 'nogueira_atrio', label: 'Gradiente Nogueira Nobre', accentHex: '#5d3b23', map: 'treatedWood', blendStrength: 0.35 },
  { id: 'bronze_talatona', label: 'Degradê Bronze & Pedra', accentHex: '#876a45', map: 'stone', blendStrength: 0.30 },
  { id: 'obsidian_contraste', label: 'Contraste Obsidiana', accentHex: '#23272f', map: 'graphite', blendStrength: 0.45 },
  { id: 'marmore_dourado', label: 'Mármore & Areia Dourada', accentHex: '#c8b392', map: 'marble', blendStrength: 0.26 }
]);

export const FLOOR_PRESETS = Object.freeze([
  { id: 'marmore_branco_veado', label: 'Mármore Branco Veado', hex: '#f4f1eb', map: 'marble', roughness: 0.16, reflectivity: 0.52, uvScale: [4, 4] },
  { id: 'carvalho_espinha', label: 'Carvalho Espinha-de-Peixe', hex: '#b5865a', map: 'treatedWood', roughness: 0.42, reflectivity: 0.24, uvScale: [5, 5] },
  { id: 'porcelanato_areia', label: 'Porcelanato Bege Liso', hex: '#e6ded0', map: 'porcelain', roughness: 0.22, reflectivity: 0.38, uvScale: [5, 5] },
  { id: 'porcelanato_antracite', label: 'Porcelanato Antracite', hex: '#3a404a', map: 'polishedConcrete', roughness: 0.26, reflectivity: 0.36, uvScale: [4, 4] },
  { id: 'pedra_calcario', label: 'Pedra Calcária Talatona', hex: '#d4c9b8', map: 'stone', roughness: 0.54, reflectivity: 0.18, uvScale: [4, 4] }
]);

export const TRIM_PRESETS = Object.freeze([
  { id: 'preto_anodizado', label: 'Preto Anodizado', hex: '#1e2228', metalness: 0.64, roughness: 0.34, reflectivity: 0.42 },
  { id: 'bronze_escovado', label: 'Bronze Escovado', hex: '#8b6d46', metalness: 0.78, roughness: 0.26, reflectivity: 0.56 },
  { id: 'inox_polido', label: 'Inox Escovado', hex: '#c7cfd8', metalness: 0.88, roughness: 0.18, reflectivity: 0.72 },
  { id: 'nogueira_nobre', label: 'Madeira Nogueira', hex: '#5b3c24', metalness: 0.08, roughness: 0.46, reflectivity: 0.22 }
]);

export const DEFAULT_INTERIOR_CUSTOMIZATION = Object.freeze({
  wallFinishId: 'estuque_branco',
  wallColorHex: '#f1eee7',
  wallGradientId: 'nogueira_atrio',
  accentColorHex: '#5d3b23',
  floorGroundId: 'marmore_branco_veado',
  floorUpperId: 'carvalho_espinha',
  trimFinishId: 'bronze_escovado'
});

export function hexToRgb01(hex, fallback = [0.92, 0.90, 0.86]) {
  if (typeof hex !== 'string') return [...fallback];
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return [...fallback];
  const n = parseInt(clean, 16);
  return [
    Number((((n >> 16) & 255) / 255).toFixed(4)),
    Number((((n >> 8) & 255) / 255).toFixed(4)),
    Number(((n & 255) / 255).toFixed(4))
  ];
}

export function blendRgb01(a, b, t = 0.5) {
  const k = Math.max(0, Math.min(1, Number(t) || 0));
  return [
    Number((a[0] + (b[0] - a[0]) * k).toFixed(4)),
    Number((a[1] + (b[1] - a[1]) * k).toFixed(4)),
    Number((a[2] + (b[2] - a[2]) * k).toFixed(4))
  ];
}

export function normalizeCustomization(raw = {}) {
  const wallPreset = WALL_FINISH_PRESETS.find(p => p.id === raw.wallFinishId) ?? WALL_FINISH_PRESETS[0];
  const gradPreset = WALL_GRADIENT_PRESETS.find(p => p.id === raw.wallGradientId) ?? WALL_GRADIENT_PRESETS[1];
  const floorG = FLOOR_PRESETS.find(p => p.id === raw.floorGroundId) ?? FLOOR_PRESETS[0];
  const floorU = FLOOR_PRESETS.find(p => p.id === raw.floorUpperId) ?? FLOOR_PRESETS[1];
  const trim = TRIM_PRESETS.find(p => p.id === raw.trimFinishId) ?? TRIM_PRESETS[1];

  const validHex = v => (typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v.trim()) ? v.trim().toLowerCase() : null);

  return {
    wallFinishId: wallPreset.id,
    wallColorHex: validHex(raw.wallColorHex) ?? wallPreset.hex,
    wallGradientId: gradPreset.id,
    accentColorHex: validHex(raw.accentColorHex) ?? gradPreset.accentHex,
    floorGroundId: floorG.id,
    floorUpperId: floorU.id,
    trimFinishId: trim.id
  };
}

function makeMaterialInstance(base = {}) {
  return {
    name: base.name ?? 'interior-mat',
    color: base.color ? [...base.color] : [0.92, 0.90, 0.86],
    opacity: base.opacity ?? 1,
    roughness: base.roughness ?? 0.6,
    metalness: base.metalness ?? 0.05,
    normalScale: base.normalScale ?? 0.18,
    reflectivity: base.reflectivity ?? 0.18,
    aoStrength: base.aoStrength ?? 0.18,
    variation: base.variation ?? 0.02,
    sheen: base.sheen ?? 0,
    sheenColor: base.sheenColor ? [...base.sheenColor] : [0, 0, 0],
    emission: base.emission ? [...base.emission] : [0, 0, 0],
    emissiveIntensity: base.emissiveIntensity ?? 0,
    emissionMask: base.emissionMask ?? 0,
    transparent: Boolean(base.transparent),
    uvScale: Array.isArray(base.uvScale) ? [...base.uvScale] : [2, 2],
    texture: base.texture ?? null,
    normalMap: base.normalMap ?? null
  };
}

export function createInteriorMaterialSet(palette = null, textures = null, customization = DEFAULT_INTERIOR_CUSTOMIZATION) {
  const matSet = {
    wall: makeMaterialInstance({ name: 'tvn-int-wall', aoStrength: 0.14, uvScale: [2, 2] }),
    wallGradientBand: makeMaterialInstance({ name: 'tvn-int-wall-grad', aoStrength: 0.16, uvScale: [2, 2] }),
    accentWall: makeMaterialInstance({ name: 'tvn-int-accent', aoStrength: 0.18, uvScale: [2, 2] }),
    floorGround: makeMaterialInstance({ name: 'tvn-int-floor-g', aoStrength: 0.10, variation: 0.01 }),
    floorUpper: makeMaterialInstance({ name: 'tvn-int-floor-u', aoStrength: 0.10, variation: 0.01 }),
    ceiling: makeMaterialInstance({ name: 'tvn-int-ceiling', color: [0.96, 0.95, 0.93], roughness: 0.82, reflectivity: 0.08, aoStrength: 0.08, texture: textures?.get?.('plaster') ?? null }),
    trim: makeMaterialInstance({ name: 'tvn-int-trim', aoStrength: 0.16, texture: textures?.get?.('brushedMetal') ?? null }),
    baseboard: makeMaterialInstance({ name: 'tvn-int-baseboard', color: [0.22, 0.24, 0.28], roughness: 0.38, metalness: 0.25, reflectivity: 0.24, aoStrength: 0.12 }),
    doorLeaf: makeMaterialInstance({ name: 'tvn-int-door', color: [0.58, 0.40, 0.26], roughness: 0.44, metalness: 0.05, reflectivity: 0.24, texture: textures?.get?.('treatedWood') ?? null }),
    doorHardware: makeMaterialInstance({ name: 'tvn-int-hardware', color: [0.80, 0.68, 0.42], roughness: 0.20, metalness: 0.88, reflectivity: 0.72 }),
    stairTread: makeMaterialInstance({ name: 'tvn-int-stair-tread', color: [0.64, 0.44, 0.28], roughness: 0.42, reflectivity: 0.24, texture: textures?.get?.('treatedWood') ?? null }),
    stairStringer: makeMaterialInstance({ name: 'tvn-int-stair-stringer', color: [0.22, 0.24, 0.27], roughness: 0.46, metalness: 0.22, texture: textures?.get?.('stone') ?? null }),
    kitchenShell: makeMaterialInstance({ name: 'tvn-int-kitchen', color: [0.92, 0.90, 0.86], roughness: 0.20, reflectivity: 0.48, texture: textures?.get?.('marble') ?? null }),
    bathCeramic: makeMaterialInstance({ name: 'tvn-int-bath', color: [0.92, 0.94, 0.96], roughness: 0.22, reflectivity: 0.42, texture: textures?.get?.('azulejo') ?? null }),
    glass: makeMaterialInstance({ name: 'tvn-int-glass', color: [0.62, 0.78, 0.88], opacity: 0.28, transparent: true, roughness: 0.06, metalness: 0.20, reflectivity: 0.85, aoStrength: 0.02 }),
    windowGlass: makeMaterialInstance({ name: 'tvn-int-win-glass', color: [0.52, 0.72, 0.84], opacity: 0.22, transparent: true, roughness: 0.05, metalness: 0.22, reflectivity: 0.88, aoStrength: 0.02 }),
    smokedGlass: makeMaterialInstance({ name: 'tvn-int-smoked-glass', color: [0.20, 0.26, 0.32], opacity: 0.42, transparent: true, roughness: 0.06, metalness: 0.28, reflectivity: 0.90, aoStrength: 0.02 }),
    ledCove: makeMaterialInstance({ name: 'tvn-int-led-cove', color: [1.0, 0.92, 0.76], roughness: 0.3, emission: [1.0, 0.88, 0.64], emissiveIntensity: 0.78, aoStrength: 0 }),
    terracePaving: makeMaterialInstance({ name: 'tvn-int-terrace', color: [0.80, 0.76, 0.70], roughness: 0.68, reflectivity: 0.16, texture: textures?.get?.('paving') ?? null, uvScale: [4, 4] }),
    gardenGrass: makeMaterialInstance({ name: 'tvn-int-garden', color: [0.56, 0.74, 0.46], roughness: 0.90, texture: textures?.get?.('grass') ?? null, uvScale: [6, 6] }),
    garageFloor: makeMaterialInstance({ name: 'tvn-int-garage-floor', color: [0.26, 0.28, 0.31], roughness: 0.24, metalness: 0.08, reflectivity: 0.38, texture: textures?.get?.('porcelain') ?? null, uvScale: [6, 6] }),
    garageWall: makeMaterialInstance({ name: 'tvn-int-garage-wall', color: [0.20, 0.22, 0.26], roughness: 0.55, metalness: 0.10, reflectivity: 0.18, texture: textures?.get?.('polishedConcrete') ?? null, uvScale: [3, 3] }),
    garageStripe: makeMaterialInstance({ name: 'tvn-int-garage-stripe', color: [0.88, 0.68, 0.22], roughness: 0.42, metalness: 0.1, reflectivity: 0.22, aoStrength: 0.05 }),
    garageShutter: makeMaterialInstance({ name: 'tvn-int-garage-shutter', color: [0.16, 0.18, 0.22], roughness: 0.34, metalness: 0.62, reflectivity: 0.44, texture: textures?.get?.('brushedMetal') ?? null, uvScale: [3, 2] }),
    woodSlat: makeMaterialInstance({ name: 'tvn-int-wood-slat', color: [0.54, 0.35, 0.20], roughness: 0.46, metalness: 0.04, reflectivity: 0.22, texture: textures?.get?.('treatedWood') ?? null, uvScale: [2, 3] }),
    poolTile: makeMaterialInstance({ name: 'tvn-int-pool-tile', color: [0.18, 0.56, 0.68], roughness: 0.24, reflectivity: 0.36, texture: textures?.get?.('ceramic') ?? null, uvScale: [6, 4] }),
    poolWater: makeMaterialInstance({ name: 'tvn-int-pool-water', color: [0.16, 0.68, 0.80], opacity: 0.72, transparent: true, roughness: 0.05, metalness: 0.12, reflectivity: 0.88, aoStrength: 0.02 }),
    slotMarker: makeMaterialInstance({ name: 'tvn-int-slot', color: [0.88, 0.71, 0.34], opacity: 0.34, transparent: true, emission: [0.88, 0.71, 0.34], emissiveIntensity: 0.22, aoStrength: 0 })
  };

  applyCustomizationToMaterials(matSet, textures, customization);
  return matSet;
}

export function applyCustomizationToMaterials(matSet, textures = null, rawCustomization = DEFAULT_INTERIOR_CUSTOMIZATION) {
  if (!matSet) return null;
  const c = normalizeCustomization(rawCustomization);
  const wallPreset = WALL_FINISH_PRESETS.find(p => p.id === c.wallFinishId) ?? WALL_FINISH_PRESETS[0];
  const gradPreset = WALL_GRADIENT_PRESETS.find(p => p.id === c.wallGradientId) ?? WALL_GRADIENT_PRESETS[1];
  const floorG = FLOOR_PRESETS.find(p => p.id === c.floorGroundId) ?? FLOOR_PRESETS[0];
  const floorU = FLOOR_PRESETS.find(p => p.id === c.floorUpperId) ?? FLOOR_PRESETS[1];
  const trim = TRIM_PRESETS.find(p => p.id === c.trimFinishId) ?? TRIM_PRESETS[1];

  const wallRgb = hexToRgb01(c.wallColorHex);
  const accentRgb = hexToRgb01(c.accentColorHex);
  const gradMidRgb = blendRgb01(wallRgb, accentRgb, gradPreset.blendStrength ?? 0.3);

  matSet.wall.color = wallRgb;
  matSet.wall.roughness = wallPreset.roughness;
  matSet.wall.reflectivity = wallPreset.reflectivity;
  if (textures?.get) matSet.wall.texture = textures.get(wallPreset.map);

  matSet.wallGradientBand.color = gradMidRgb;
  matSet.wallGradientBand.roughness = Math.max(0.32, wallPreset.roughness * 0.9);
  if (textures?.get) matSet.wallGradientBand.texture = textures.get(wallPreset.map);

  matSet.accentWall.color = accentRgb;
  matSet.accentWall.roughness = gradPreset.map === 'marble' ? 0.28 : 0.56;
  matSet.accentWall.reflectivity = gradPreset.map === 'marble' ? 0.36 : 0.22;
  if (textures?.get) matSet.accentWall.texture = textures.get(gradPreset.map);

  matSet.floorGround.color = hexToRgb01(floorG.hex);
  matSet.floorGround.roughness = floorG.roughness;
  matSet.floorGround.reflectivity = floorG.reflectivity;
  matSet.floorGround.uvScale = [...floorG.uvScale];
  if (textures?.get) matSet.floorGround.texture = textures.get(floorG.map);

  matSet.floorUpper.color = hexToRgb01(floorU.hex);
  matSet.floorUpper.roughness = floorU.roughness;
  matSet.floorUpper.reflectivity = floorU.reflectivity;
  matSet.floorUpper.uvScale = [...floorU.uvScale];
  if (textures?.get) matSet.floorUpper.texture = textures.get(floorU.map);

  matSet.trim.color = hexToRgb01(trim.hex);
  matSet.trim.metalness = trim.metalness;
  matSet.trim.roughness = trim.roughness;
  matSet.trim.reflectivity = trim.reflectivity;
  if (textures?.get) {
    matSet.trim.texture = trim.id === 'nogueira_nobre' ? textures.get('treatedWood') : textures.get('brushedMetal');
  }

  return c;
}
