import {
  applyCustomizationToMaterials,
  DEFAULT_INTERIOR_CUSTOMIZATION
} from '../../shared/CustomizationPresets.js';

export function prepareHouseMaterials(baseMatSet, textures = null, customization = DEFAULT_INTERIOR_CUSTOMIZATION, archetypeOverrides = null) {
  if (!baseMatSet) return baseMatSet;
  applyCustomizationToMaterials(baseMatSet, textures, customization);
  if (archetypeOverrides?.woodSlatColor && baseMatSet.woodSlat) {
    baseMatSet.woodSlat.color = [...archetypeOverrides.woodSlatColor];
  }
  if (archetypeOverrides?.garageStripeColor && baseMatSet.garageStripe) {
    baseMatSet.garageStripe.color = [...archetypeOverrides.garageStripeColor];
  }
  if (archetypeOverrides?.poolTileColor && baseMatSet.poolTile) {
    baseMatSet.poolTile.color = [...archetypeOverrides.poolTileColor];
  }
  return baseMatSet;
}
