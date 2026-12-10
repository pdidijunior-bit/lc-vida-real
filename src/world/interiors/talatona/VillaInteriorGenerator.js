import { buildVillaTVN051Interior } from './TVN-051/index.js';
import { VILLA_ARCHETYPES, resolveVillaArchetype } from './VillaArchetypes.js';

/**
 * Generates an architectural interior + private garage instance for any of the
 * 412 Talatona Vila Nobre residences (`TVN-001`..`TVN-412`), applying its
 * archetype layout, finish palette, staircase configuration, and pool/terrace variant
 * strictly anchored at its real lot transform (Y = 0).
 */
export function buildTalatonaVillaInterior({ engine, collisionSystem, materials, propertyRecord }) {
  const archetype =
    VILLA_ARCHETYPES[propertyRecord?.archetypeId] ??
    resolveVillaArchetype(Number(propertyRecord?.houseNumber ?? 1), propertyRecord?.blockId);

  return buildVillaTVN051Interior({
    engine,
    collisionSystem,
    materials,
    propertyRecord,
    archetype
  });
}
