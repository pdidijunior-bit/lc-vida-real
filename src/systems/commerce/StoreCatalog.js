/**
 * Catálogo unificado de compras para todas as Lojas, Supermercados, Bar e Snack-Bars.
 * Moeda oficial: VL (Valores).
 */

export const STORE_ITEMS = Object.freeze([
  {
    itemId: 'repair_kit',
    name: 'Kit de reparo',
    category: 'tool',
    categoryTab: 'FERRAMENTAS',
    priceVL: 350,
    weightKg: 3.2,
    maxStack: 5,
    glyph: '🧰',
    description: 'Conjunto completo para reparar +45% da integridade mecânica do Land Cruiser 200 V8.'
  },
  {
    itemId: 'adrenaline',
    name: 'Adrenalina',
    category: 'consumable',
    categoryTab: 'CONSUMÍVEIS',
    priceVL: 220,
    weightKg: 0.25,
    maxStack: 10,
    glyph: '💉',
    description: 'Auto-injetor energético: recupera +50 de stamina e reduz fadiga imediata.'
  },
  {
    itemId: 'cigarette',
    name: 'Cigarro',
    category: 'consumable',
    categoryTab: 'CONSUMÍVEIS',
    priceVL: 65,
    weightKg: 0.08,
    maxStack: 20,
    glyph: '🚬',
    description: 'Reduz o stress em 22 pontos com ligeiro aumento de intoxicação (+4).'
  },
  {
    itemId: 'water_bottle',
    name: 'Água',
    category: 'consumable',
    categoryTab: 'CONSUMÍVEIS',
    priceVL: 25,
    weightKg: 0.55,
    maxStack: 12,
    glyph: '💧',
    description: 'Água mineral fresca: +25 stamina e +12 nutrição.'
  },
  {
    itemId: 'soda_can',
    name: 'Refrigerante / Gasosa',
    category: 'consumable',
    categoryTab: 'CONSUMÍVEIS',
    priceVL: 40,
    weightKg: 0.40,
    maxStack: 12,
    glyph: '🥤',
    description: 'Bebida gaseificada refrescante: +18 stamina e +16 nutrição.'
  }
]);

export const STORE_ITEM_MAP = new Map(STORE_ITEMS.map(it => [it.itemId, it]));

export function getStoreCatalogForFacility(facilitySpec) {
  if (!facilitySpec) return [...STORE_ITEMS];
  return STORE_ITEMS.map(item => ({ ...item }));
}
