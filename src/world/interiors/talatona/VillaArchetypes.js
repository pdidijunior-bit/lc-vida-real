/**
 * Architectural Archetypes for all 412 Talatona Vila Nobre residences.
 * Deterministically assigns distinct spatial variants, finish themes, stair layouts,
 * 4-suite upper configurations, and rear pool/garden pavilions while aligning 1:1
 * with every villa's real exterior envelope and integrated 7.8m x 7.5m garage bay.
 */
export const VILLA_ARCHETYPES = Object.freeze({
  tvn_resort_pool: Object.freeze({
    id: 'tvn_resort_pool',
    label: 'Vivenda Resort com Piscina & Galeria Vidrada',
    hasPool: true,
    reverseStair: false,
    fourSuitesUpper: false,
    woodSlatColor: [0.54, 0.35, 0.20],
    garageStripeColor: [0.88, 0.68, 0.22],
    poolTileColor: [0.16, 0.60, 0.72],
    defaultCustomization: Object.freeze({
      wallFinishId: 'estuque_branco',
      wallGradientId: 'nogueira_atrio',
      floorGroundId: 'marmore_branco_veado',
      floorUpperId: 'carvalho_espinha',
      trimFinishId: 'bronze_escovado'
    })
  }),
  tvn_atrium_executive: Object.freeze({
    id: 'tvn_atrium_executive',
    label: 'Vivenda Executiva Pé-Direito Duplo & Antracite',
    hasPool: true,
    reverseStair: true,
    fourSuitesUpper: false,
    woodSlatColor: [0.36, 0.24, 0.16],
    garageStripeColor: [0.82, 0.84, 0.88],
    poolTileColor: [0.14, 0.44, 0.60],
    defaultCustomization: Object.freeze({
      wallFinishId: 'cinza_mineral',
      wallGradientId: 'obsidian_contraste',
      floorGroundId: 'porcelanato_antracite',
      floorUpperId: 'carvalho_espinha',
      trimFinishId: 'preto_anodizado'
    })
  }),
  tvn_family_four_suite: Object.freeze({
    id: 'tvn_family_four_suite',
    label: 'Vivenda Familiar 4 Suítes & Terraço Jardim',
    hasPool: true,
    reverseStair: false,
    fourSuitesUpper: true,
    woodSlatColor: [0.62, 0.44, 0.26],
    garageStripeColor: [0.86, 0.66, 0.20],
    poolTileColor: [0.20, 0.64, 0.70],
    defaultCustomization: Object.freeze({
      wallFinishId: 'travertino_quente',
      wallGradientId: 'marmore_dourado',
      floorGroundId: 'porcelanato_areia',
      floorUpperId: 'carvalho_espinha',
      trimFinishId: 'bronze_escovado'
    })
  }),
  tvn_gallery_courtyard: Object.freeze({
    id: 'tvn_gallery_courtyard',
    label: 'Vivenda Galeria Contemporânea & Pedra Calcária',
    hasPool: false,
    reverseStair: true,
    fourSuitesUpper: true,
    woodSlatColor: [0.46, 0.30, 0.18],
    garageStripeColor: [0.90, 0.72, 0.28],
    poolTileColor: [0.18, 0.56, 0.68],
    defaultCustomization: Object.freeze({
      wallFinishId: 'betao_arquitetonico',
      wallGradientId: 'bronze_talatona',
      floorGroundId: 'pedra_calcario',
      floorUpperId: 'porcelanato_areia',
      trimFinishId: 'inox_polido'
    })
  }),
  tvn_modern_terracotta: Object.freeze({
    id: 'tvn_modern_terracotta',
    label: 'Vivenda Contemporânea Areia & Nogueira',
    hasPool: true,
    reverseStair: false,
    fourSuitesUpper: false,
    woodSlatColor: [0.58, 0.38, 0.22],
    garageStripeColor: [0.84, 0.64, 0.22],
    poolTileColor: [0.15, 0.58, 0.66],
    defaultCustomization: Object.freeze({
      wallFinishId: 'areia_talatona',
      wallGradientId: 'nogueira_atrio',
      floorGroundId: 'marmore_branco_veado',
      floorUpperId: 'carvalho_espinha',
      trimFinishId: 'nogueira_nobre'
    })
  })
});

const ARCHETYPE_LIST = Object.freeze(Object.values(VILLA_ARCHETYPES));

export function resolveVillaArchetype(numericId, blockId = 'Q01', variantHint = null) {
  if (numericId === 51) return VILLA_ARCHETYPES.tvn_resort_pool;
  if (variantHint === 'cantilever') return VILLA_ARCHETYPES.tvn_atrium_executive;
  if (variantHint === 'terracotta') return VILLA_ARCHETYPES.tvn_modern_terracotta;
  if (variantHint === 'courtyard') return VILLA_ARCHETYPES.tvn_gallery_courtyard;
  const blockNum = parseInt(String(blockId).replace(/\D/g, ''), 10) || 1;
  const idx = (Math.max(1, numericId) + blockNum - 1) % ARCHETYPE_LIST.length;
  return ARCHETYPE_LIST[idx];
}
