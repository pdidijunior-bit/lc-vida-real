import { HAIR_COLOR_MAP } from '../customization/hairPalette.js';
import { SKIN_TONE_MAP } from '../customization/skinPalette.js';
import { hexToRgbArray } from '../shared/math3dChar.js';
import { createSharedTextureAtlas } from '../textures/characterTextures.js';

function makeMat(overrides) {
  return {
    color: [1, 1, 1],
    opacity: 1,
    roughness: 0.7,
    metalness: 0.0,
    normalScale: 0.0,
    reflectivity: 0.08,
    aoStrength: 0.06,
    variation: 0.0,
    sheen: 0.0,
    sheenColor: [0, 0, 0],
    emission: [0, 0, 0],
    emissiveIntensity: 0.0,
    emissionMask: 0.0,
    transparent: false,
    texture: null,
    normalMap: null,
    uvScale: [1, 1],
    ...overrides
  };
}

/**
 * Creates Renderer.js-compatible PBR material descriptors for Male (Kairo) or Female (Maya).
 */
export function createCharacterMaterials(
  variant = 'male',
  sharedAtlas = null,
  initialSkin = 'castanho_medio',
  initialHairColor = 'preto_natural'
) {
  const ownsAtlas = !sharedAtlas;
  const atlas = sharedAtlas ?? createSharedTextureAtlas(null);
  const initialSkinSpec = SKIN_TONE_MAP[initialSkin] ?? SKIN_TONE_MAP.castanho_medio;
  const initialColorSpec = HAIR_COLOR_MAP[initialHairColor] ?? HAIR_COLOR_MAP.preto_natural;

  const skin = makeMat({
    name: 'Mat_Skin',
    color: hexToRgbArray(initialSkinSpec.baseHex),
    texture: atlas.skinMap,
    normalMap: atlas.skinNormMap,
    normalScale: 0.25,
    uvScale: [3, 3],
    roughness: initialSkinSpec.roughness,
    metalness: 0.0,
    reflectivity: 0.08,
    sheen: initialSkinSpec.sheen,
    sheenColor: hexToRgbArray(initialSkinSpec.sheenHex)
  });

  const lip = makeMat({
    name: 'Mat_Lips',
    color: hexToRgbArray(variant === 'female' ? initialSkinSpec.lipFemaleHex : initialSkinSpec.lipMaleHex),
    roughness: variant === 'female' ? 0.48 : 0.56,
    metalness: 0.0,
    normalMap: atlas.skinNormMap,
    normalScale: 0.16,
    uvScale: [3, 3],
    reflectivity: 0.12
  });

  const shirt = makeMat({
    name: 'Mat_Shirt',
    color: [1, 1, 1],
    texture: atlas.shirtMap,
    normalMap: atlas.shirtNormMap,
    normalScale: 0.24,
    uvScale: [2, 2],
    roughness: 0.94,
    metalness: 0.0,
    reflectivity: 0.04,
    sheen: 0.22,
    sheenColor: hexToRgbArray(0xd94852)
  });

  const jeans = makeMat({
    name: 'Mat_Jeans',
    color: [1, 1, 1],
    texture: atlas.jeansMap,
    normalMap: atlas.jeansNormMap,
    normalScale: 0.5,
    uvScale: [1, 2],
    roughness: 0.90,
    metalness: 0.01,
    reflectivity: 0.05
  });

  const femaleTop = makeMat({
    name: 'Mat_FemaleTop',
    color: [1, 1, 1],
    texture: atlas.femaleTopMap,
    normalMap: atlas.femaleTopNormMap,
    normalScale: 0.28,
    uvScale: [3, 2],
    roughness: 0.92,
    metalness: 0.0,
    reflectivity: 0.04,
    sheen: 0.24,
    sheenColor: hexToRgbArray(0xa6495a)
  });

  const femaleBottom = makeMat({
    name: 'Mat_FemaleBottom',
    color: [1, 1, 1],
    texture: atlas.femaleJeansMap,
    normalMap: atlas.jeansNormMap,
    normalScale: 0.46,
    uvScale: [1, 2],
    roughness: 0.88,
    metalness: 0.01,
    reflectivity: 0.05
  });

  const socks = makeMat({
    name: 'Mat_Socks',
    color: hexToRgbArray(0xebe9e4),
    roughness: 0.88,
    metalness: 0.0,
    normalMap: atlas.shirtNormMap,
    normalScale: 0.3,
    uvScale: [2, 2],
    reflectivity: 0.04
  });

  const sneakerUpper = makeMat({
    name: 'Mat_SneakerUpper',
    color: hexToRgbArray(variant === 'female' ? 0xd2ccd4 : 0xffffff),
    texture: atlas.shoeMap,
    normalMap: atlas.shoeNorm,
    normalScale: 0.45,
    uvScale: [2, 2],
    roughness: 0.70,
    metalness: 0.04,
    reflectivity: 0.12
  });

  const sneakerSole = makeMat({
    name: 'Mat_SneakerSole',
    color: hexToRgbArray(0xedeae2),
    roughness: 0.58,
    metalness: 0.02,
    reflectivity: 0.10
  });

  const hair = makeMat({
    name: 'Mat_Hair',
    color: hexToRgbArray(initialColorSpec.baseHex),
    texture: atlas.hairMap,
    normalMap: atlas.hairNorm,
    normalScale: 0.45,
    uvScale: [2, 2],
    roughness: initialColorSpec.roughness,
    metalness: 0.0,
    reflectivity: 0.10 * initialColorSpec.envMapIntensity,
    sheen: initialColorSpec.sheen,
    sheenColor: hexToRgbArray(initialColorSpec.sheenHex)
  });

  const eyebrow = makeMat({
    name: 'Mat_Eyebrows',
    color: hexToRgbArray(initialColorSpec.eyebrowHex),
    roughness: 0.88,
    metalness: 0.0,
    normalMap: atlas.hairNorm,
    normalScale: 0.25,
    uvScale: [2, 2],
    reflectivity: 0.05
  });

  const sclera = makeMat({
    name: 'Mat_EyeSclera',
    color: [1, 1, 1],
    texture: atlas.scleraMap,
    roughness: 0.22,
    metalness: 0.0,
    reflectivity: 0.25
  });

  const iris = makeMat({
    name: 'Mat_EyeIris',
    color: [1, 1, 1],
    texture: variant === 'female' ? atlas.femaleIrisMap : atlas.irisMap,
    roughness: 0.06,
    metalness: 0.0,
    reflectivity: 0.45
  });

  const lash = makeMat({
    name: 'Mat_Eyelash',
    color: hexToRgbArray(0x1a1513),
    roughness: 0.72,
    metalness: 0.0,
    reflectivity: 0.05
  });

  const setHairColor = (colorId) => {
    const spec = HAIR_COLOR_MAP[colorId] ?? HAIR_COLOR_MAP.preto_natural;
    hair.color = hexToRgbArray(spec.baseHex);
    hair.sheenColor = hexToRgbArray(spec.sheenHex);
    hair.sheen = spec.sheen;
    hair.roughness = spec.roughness;
    hair.reflectivity = 0.10 * spec.envMapIntensity;
    eyebrow.color = hexToRgbArray(spec.eyebrowHex);
  };

  const setSkinTone = (toneId) => {
    const spec = SKIN_TONE_MAP[toneId] ?? SKIN_TONE_MAP.castanho_medio;
    skin.color = hexToRgbArray(spec.baseHex);
    skin.sheenColor = hexToRgbArray(spec.sheenHex);
    skin.sheen = spec.sheen;
    skin.roughness = spec.roughness;
    lip.color = hexToRgbArray(variant === 'female' ? spec.lipFemaleHex : spec.lipMaleHex);
  };

  return {
    skin,
    shirt,
    jeans,
    femaleTop,
    femaleBottom,
    socks,
    sneakerUpper,
    sneakerSole,
    hair,
    eyebrow,
    sclera,
    iris,
    lip,
    lash,
    setHairColor,
    setSkinTone,
    dispose: () => {
      if (ownsAtlas) atlas.dispose();
    }
  };
}
