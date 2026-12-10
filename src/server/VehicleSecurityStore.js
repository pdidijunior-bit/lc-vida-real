/**
 * Authoritative Server Store for Vehicle Key Ownership, Lock/Unlock Verification,
 * Player Main Inventory, 5-Slot Lockable Quick Pockets, and Physical-Gated Vehicle Trunk Cargo.
 *
 * Security rules:
 * - Vehicle keys are bound to exact (vehicleId, keyCode) and verified server-side.
 * - Transfers verify item existence, weight caps, slot caps, and quick-pocket lock status.
 * - Trunk cargo operations enforce physical conditions (player outside, near rear trunk, tailgate open, unlocked/authorized).
 */

const ITEM_CATALOG = Object.freeze({
  key_lc200_vxr_01: {
    itemId: 'key_lc200_vxr_01',
    name: 'Chave Inteligente LC200 V8',
    category: 'key',
    weightKg: 0.08,
    maxStack: 1,
    description: 'Comando presencial 2021 VX-R codificado para o Land Cruiser 200 (LC200-TALATONA-8841).',
    vehicleId: 'lc200_vxr_01',
    keyCode: 'LC200-TALATONA-8841'
  },
  doc_reg_lc200: {
    itemId: 'doc_reg_lc200',
    name: 'Livrete e Seguro LC200',
    category: 'document',
    weightKg: 0.05,
    maxStack: 1,
    description: 'Título de registo automóvel e apólice válida em Talatona, Luanda.'
  },
  doc_id_citizen: {
    itemId: 'doc_id_citizen',
    name: 'Bilhete de Identidade',
    category: 'document',
    weightKg: 0.02,
    maxStack: 1,
    description: 'Documento de identificação civil angolano.'
  },
  water_bottle: {
    itemId: 'water_bottle',
    name: 'Água',
    category: 'consumable',
    weightKg: 0.55,
    maxStack: 12,
    description: 'Garrafa de água fresca (500 ml) para hidratação imediata.'
  },
  soda_can: {
    itemId: 'soda_can',
    name: 'Refrigerante',
    category: 'consumable',
    weightKg: 0.40,
    maxStack: 12,
    description: 'Lata refrescante gelada vendida em lojas e snack-bars.'
  },
  adrenaline: {
    itemId: 'adrenaline',
    name: 'Adrenalina',
    category: 'consumable',
    weightKg: 0.25,
    maxStack: 10,
    description: 'Auto-injetor energético para recuperação rápida de stamina e foco.'
  },
  cigarette: {
    itemId: 'cigarette',
    name: 'Cigarro',
    category: 'consumable',
    weightKg: 0.08,
    maxStack: 20,
    description: 'Maço unitário para redução rápida de stress.'
  },
  repair_kit: {
    itemId: 'repair_kit',
    name: 'Kit de reparo',
    category: 'tool',
    weightKg: 3.20,
    maxStack: 5,
    description: 'Ferramentas, correias, fluidos e diagnóstico rápido para restaurar o estado mecânico do LC200.'
  },
  medkit_compact: {
    itemId: 'medkit_compact',
    name: 'Kit Primeiros Socorros',
    category: 'medical',
    weightKg: 1.4,
    maxStack: 2,
    description: 'Estojo médico homologado com ligaduras, antisséptico e analgésicos.'
  },
  flashlight_led: {
    itemId: 'flashlight_led',
    name: 'Lanterna Tática LED',
    category: 'tool',
    weightKg: 0.42,
    maxStack: 1,
    description: 'Lanterna alumínio de alta intensidade resistente à água.'
  },
  tow_strap_4x4: {
    itemId: 'tow_strap_4x4',
    name: 'Cinta de Reboque 4x4 (10T)',
    category: 'utility',
    weightKg: 3.6,
    maxStack: 2,
    description: 'Cinta reforçada para recuperação todo-o-terreno.'
  },
  warning_triangle: {
    itemId: 'warning_triangle',
    name: 'Triângulo de Sinalização',
    category: 'utility',
    weightKg: 1.8,
    maxStack: 1,
    description: 'Equipamento obrigatório de segurança rodoviária.'
  },
  toolbox_v8: {
    itemId: 'toolbox_v8',
    name: 'Caixa de Ferramentas 4x4',
    category: 'tool',
    weightKg: 8.5,
    maxStack: 1,
    description: 'Chaves de caixa, manómetro de pneus e fusíveis sobresselentes.'
  },
  wrong_sedan_key: {
    itemId: 'wrong_sedan_key',
    name: 'Chave Genérica Sedan',
    category: 'key',
    weightKg: 0.07,
    maxStack: 1,
    description: 'Chave não codificada para o LC200 V8.',
    vehicleId: 'other_vehicle_99',
    keyCode: 'OTHER-9999'
  },
  key_villa_tvn_051: {
    itemId: 'key_villa_tvn_051',
    name: 'Chave Vivenda TVN-051',
    category: 'key',
    weightKg: 0.06,
    maxStack: 1,
    description: 'Chave residencial codificada exclusivamente para a Vivenda TVN-051 (Casa 051 · Talatona Vila Nobre).',
    propertyId: 'TVN-051',
    keyCode: 'TVN-051-KEY-V051'
  },
  key_villa_tvn_001: {
    itemId: 'key_villa_tvn_001',
    name: 'Chave Vivenda TVN-001',
    category: 'key',
    weightKg: 0.06,
    maxStack: 1,
    description: 'Chave residencial codificada exclusivamente para a Vivenda TVN-001 (Casa 001).',
    propertyId: 'TVN-001',
    keyCode: 'TVN-001-KEY-V001'
  }
});

export const STORE_PRICE_VL = Object.freeze({
  repair_kit: 350,
  adrenaline: 220,
  cigarette: 65,
  water_bottle: 25,
  soda_can: 40
});

let _instanceSeq = 1;
function makeItemInstance(catalogId, quantity = 1, overrides = {}) {
  const def = ITEM_CATALOG[catalogId];
  if (!def) throw new Error(`Unknown itemId: ${catalogId}`);
  return {
    instanceId: overrides.instanceId ?? `inst_${catalogId}_${_instanceSeq++}`,
    itemId: def.itemId,
    name: def.name,
    category: def.category,
    weightKg: def.weightKg,
    maxStack: def.maxStack,
    quantity: Math.max(1, Math.min(def.maxStack, quantity)),
    slotIndex: Number.isInteger(overrides.slotIndex) ? overrides.slotIndex : null,
    description: def.description,
    vehicleId: overrides.vehicleId ?? def.vehicleId ?? null,
    propertyId: overrides.propertyId ?? def.propertyId ?? null,
    keyCode: overrides.keyCode ?? def.keyCode ?? null
  };
}

function normalizeSlotIndices(items, maxSlots) {
  const used = new Set();
  for (const it of items) {
    if (Number.isInteger(it.slotIndex) && it.slotIndex >= 0 && it.slotIndex < maxSlots && !used.has(it.slotIndex)) {
      used.add(it.slotIndex);
    } else {
      it.slotIndex = null;
    }
  }
  for (const it of items) {
    if (!Number.isInteger(it.slotIndex)) {
      for (let s = 0; s < maxSlots; s++) {
        if (!used.has(s)) {
          it.slotIndex = s;
          used.add(s);
          break;
        }
      }
    }
  }
}

function findFirstFreeSlot(items, maxSlots) {
  const used = new Set(items.map(i => i.slotIndex).filter(s => Number.isInteger(s)));
  for (let s = 0; s < maxSlots; s++) {
    if (!used.has(s)) return s;
  }
  return null;
}

function calcItemsWeight(items) {
  let sum = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it) sum += (it.weightKg || 0) * (it.quantity || 1);
  }
  return Number(sum.toFixed(3));
}

export class VehicleSecurityStore {
  constructor() {
    this.players = new Map();
    this.vehicles = new Map();
    this.properties = new Map();
    this._lockCooldowns = new Map(); // `${playerId}:${vehicleId}` -> timestamp ms
    this.seedDefaults();
  }

  seedDefaults() {
    this.players.clear();
    this.vehicles.clear();
    this.properties.clear();
    this._lockCooldowns.clear();

    const defaultPlayer = {
      id: 'player_kairo_01',
      name: 'Kairo',
      balanceVL: 2500,
      mainInventory: {
        maxWeightKg: 100,
        maxSlots: 20,
        items: [
          makeItemInstance('doc_id_citizen', 1, { slotIndex: 0 }),
          makeItemInstance('doc_reg_lc200', 1, { slotIndex: 1 }),
          makeItemInstance('water_bottle', 2, { slotIndex: 2 }),
          makeItemInstance('flashlight_led', 1, { slotIndex: 3 })
        ]
      },
      quickPockets: {
        slotCount: 5,
        slots: [
          { index: 0, item: makeItemInstance('key_lc200_vxr_01', 1), locked: true },
          { index: 1, item: makeItemInstance('medkit_compact', 1), locked: false },
          { index: 2, item: makeItemInstance('key_villa_tvn_051', 1), locked: false },
          { index: 3, item: null, locked: false },
          { index: 4, item: null, locked: false }
        ]
      }
    };
    this.players.set(defaultPlayer.id, defaultPlayer);

    const defaultVehicle = {
      id: 'lc200_vxr_01',
      model: 'Toyota Land Cruiser 200 V8 VX-R',
      ownerId: 'player_kairo_01',
      authorizedDrivers: new Set(['player_kairo_01']),
      authorizationState: 'owner', // 'owner' | 'authorized_driver' | 'temporary_user' | 'unauthorized' | 'dev_test_vehicle'
      locked: false,
      linkedKeyId: 'key_lc200_vxr_01',
      keyCode: 'LC200-TALATONA-8841',
      trunk: {
        maxWeightKg: 180,
        maxSlots: 20,
        items: [
          makeItemInstance('tow_strap_4x4', 1, { slotIndex: 0 }),
          makeItemInstance('warning_triangle', 1, { slotIndex: 1 }),
          makeItemInstance('toolbox_v8', 1, { slotIndex: 2 })
        ]
      }
    };
    this.vehicles.set(defaultVehicle.id, defaultVehicle);

    this.properties.set('TVN-051', {
      propertyId: 'TVN-051',
      villaId: 'V051',
      ownerId: 'player_kairo_01',
      ownerName: 'Kairo',
      keyCode: 'TVN-051-KEY-V051',
      locked: true,
      guests: [],
      customization: {
        wallFinishId: 'estuque_branco',
        wallColorHex: '#f1eee7',
        wallGradientId: 'nogueira_atrio',
        accentColorHex: '#5d3b23',
        floorGroundId: 'marmore_branco_veado',
        floorUpperId: 'carvalho_espinha',
        trimFinishId: 'bronze_escovado'
      }
    });
  }

  registerPlayer(player) {
    this.players.set(player.id, player);
    return player;
  }

  registerVehicle(vehicle) {
    this.vehicles.set(vehicle.id, vehicle);
    return vehicle;
  }

  createItem(catalogId, quantity = 1, overrides = {}) {
    return makeItemInstance(catalogId, quantity, overrides);
  }

  _collectPlayerItems(player) {
    const out = [...player.mainInventory.items];
    for (const s of player.quickPockets.slots) {
      if (s.item) out.push(s.item);
    }
    return out;
  }

  hasMatchingVehicleKey(playerId, vehicleId) {
    const player = this.players.get(playerId);
    const vehicle = this.vehicles.get(vehicleId);
    if (!player || !vehicle) return { hasKey: false, keyItem: null, location: null };

    for (const s of player.quickPockets.slots) {
      const it = s.item;
      if (it && it.category === 'key' && it.vehicleId === vehicle.id && it.keyCode === vehicle.keyCode) {
        return { hasKey: true, keyItem: it, location: `pocket:${s.index}` };
      }
    }
    for (const it of player.mainInventory.items) {
      if (it && it.category === 'key' && it.vehicleId === vehicle.id && it.keyCode === vehicle.keyCode) {
        return { hasKey: true, keyItem: it, location: 'main' };
      }
    }
    return { hasKey: false, keyItem: null, location: null };
  }

  getAuthorizationForPlayer(playerId, vehicleId) {
    const vehicle = this.vehicles.get(vehicleId);
    if (!vehicle) return { authorized: false, role: 'unauthorized', reason: 'vehicle_not_found' };
    if (vehicle.ownerId === playerId) return { authorized: true, role: 'owner', reason: 'owner' };
    if (vehicle.authorizedDrivers?.has(playerId)) return { authorized: true, role: 'authorized_driver', reason: 'authorized_driver' };
    if (vehicle.authorizationState === 'dev_test_vehicle') return { authorized: true, role: 'dev_test_vehicle', reason: 'dev_test_vehicle' };
    return { authorized: false, role: 'unauthorized', reason: 'not_authorized' };
  }

  getSnapshot(playerId = 'player_kairo_01', vehicleId = 'lc200_vxr_01') {
    const player = this.players.get(playerId);
    const vehicle = this.vehicles.get(vehicleId);
    if (!player || !vehicle) {
      return { ok: false, status: 404, error: 'player_or_vehicle_not_found' };
    }
    const keyInfo = this.hasMatchingVehicleKey(playerId, vehicleId);
    const auth = this.getAuthorizationForPlayer(playerId, vehicleId);

    normalizeSlotIndices(player.mainInventory.items, player.mainInventory.maxSlots);
    normalizeSlotIndices(vehicle.trunk.items, vehicle.trunk.maxSlots);

    const pocketItems = player.quickPockets.slots.map(s => s.item).filter(Boolean);
    const carriedWeightKg = Number((calcItemsWeight(player.mainInventory.items) + calcItemsWeight(pocketItems)).toFixed(3));
    const trunkWeightKg = calcItemsWeight(vehicle.trunk.items);

    return {
      ok: true,
      status: 200,
      player: {
        id: player.id,
        name: player.name,
        balanceVL: Number(player.balanceVL ?? 0),
        carriedWeightKg,
        maxWeightKg: player.mainInventory.maxWeightKg,
        mainInventory: {
          maxWeightKg: player.mainInventory.maxWeightKg,
          maxSlots: player.mainInventory.maxSlots,
          items: player.mainInventory.items.map(i => ({ ...i }))
        },
        quickPockets: {
          slotCount: player.quickPockets.slotCount,
          slots: player.quickPockets.slots.map(s => ({
            index: s.index,
            locked: Boolean(s.locked),
            item: s.item ? { ...s.item } : null
          }))
        }
      },
      vehicle: {
        id: vehicle.id,
        model: vehicle.model,
        ownerId: vehicle.ownerId,
        locked: Boolean(vehicle.locked),
        authorizationRole: auth.role,
        authorized: auth.authorized,
        hasLinkedKey: keyInfo.hasKey,
        keyLocation: keyInfo.location,
        trunk: {
          maxWeightKg: vehicle.trunk.maxWeightKg,
          maxSlots: vehicle.trunk.maxSlots,
          currentWeightKg: trunkWeightKg,
          items: vehicle.trunk.items.map(i => ({ ...i }))
        }
      },
      properties: Array.from(this.properties.values()).map(p => ({
        propertyId: p.propertyId,
        villaId: p.villaId,
        ownerId: p.ownerId,
        ownerName: p.ownerName,
        locked: Boolean(p.locked),
        guests: p.guests.map(g => ({ ...g, permissions: [...g.permissions] })),
        customization: { ...p.customization }
      }))
    };
  }

  getOrCreateProperty(propertyId) {
    if (!propertyId) return null;
    if (!this.properties.has(propertyId)) {
      const m = /^TVN-(\d{3})$/.exec(propertyId);
      const villaId = m ? `V${m[1]}` : propertyId;
      this.properties.set(propertyId, {
        propertyId,
        villaId,
        ownerId: `resident_${villaId}`,
        ownerName: `Morador ${m?.[1] ?? propertyId}`,
        keyCode: `${propertyId}-KEY-${villaId}`,
        locked: true,
        guests: [],
        customization: {
          wallFinishId: 'estuque_branco',
          wallColorHex: '#f1eee7',
          wallGradientId: 'nogueira_atrio',
          accentColorHex: '#5d3b23',
          floorGroundId: 'marmore_branco_veado',
          floorUpperId: 'carvalho_espinha',
          trimFinishId: 'bronze_escovado'
        }
      });
    }
    return this.properties.get(propertyId);
  }

  hasMatchingPropertyKey(playerId, propertyId, preferredInstanceId = null) {
    const player = this.players.get(playerId);
    const prop = this.getOrCreateProperty(propertyId);
    if (!player || !prop) return { hasKey: false, keyItem: null, wrongKey: false };
    const allItems = this._collectPlayerItems(player);

    if (preferredInstanceId) {
      const chosen = allItems.find(it => it.instanceId === preferredInstanceId);
      if (!chosen) return { hasKey: false, keyItem: null, wrongKey: false };
      if (chosen.category === 'key' && chosen.propertyId === prop.propertyId && chosen.keyCode === prop.keyCode) {
        return { hasKey: true, keyItem: chosen, wrongKey: false };
      }
      return { hasKey: false, keyItem: null, wrongKey: true };
    }

    const match = allItems.find(
      it => it.category === 'key' && it.propertyId === prop.propertyId && it.keyCode === prop.keyCode
    );
    if (match) return { hasKey: true, keyItem: match, wrongKey: false };
    const anyPropKey = allItems.find(it => it.category === 'key' && Boolean(it.propertyId));
    return { hasKey: false, keyItem: null, wrongKey: Boolean(anyPropKey) };
  }

  getPropertyAuthorization(playerId, propertyId, requiredPermission = 'enter') {
    const prop = this.getOrCreateProperty(propertyId);
    if (!prop || !playerId) return { authorized: false, role: 'unauthorized' };
    if (prop.ownerId === playerId) return { authorized: true, role: 'owner' };
    const guest = prop.guests.find(g => g.id === playerId);
    if (guest && Array.isArray(guest.permissions) && guest.permissions.includes(requiredPermission)) {
      return { authorized: true, role: 'guest' };
    }
    return { authorized: false, role: 'unauthorized' };
  }

  togglePropertyLock({
    playerId = 'player_kairo_01',
    propertyId = 'TVN-051',
    keyInstanceId = null,
    distanceM = 0,
    forceLocked = null
  } = {}) {
    const player = this.players.get(playerId);
    const prop = this.getOrCreateProperty(propertyId);
    if (!player || !prop) return { ok: false, status: 404, reason: 'property_not_found' };

    const dist = Number(distanceM);
    if (!Number.isFinite(dist) || dist < 0 || dist > 6.5) {
      return { ok: false, status: 403, reason: 'out_of_property_range', locked: prop.locked };
    }

    const keyCheck = this.hasMatchingPropertyKey(playerId, propertyId, keyInstanceId);
    if (!keyCheck.hasKey) {
      return {
        ok: false,
        status: 403,
        reason: keyCheck.wrongKey ? 'wrong_property_key' : 'missing_or_wrong_key',
        locked: prop.locked
      };
    }

    const auth = this.getPropertyAuthorization(playerId, propertyId, 'door_toggle');
    const enterAuth = this.getPropertyAuthorization(playerId, propertyId, 'enter');
    if (!auth.authorized && !enterAuth.authorized) {
      return { ok: false, status: 403, reason: 'unauthorized_property_access', locked: prop.locked };
    }

    prop.locked = typeof forceLocked === 'boolean' ? forceLocked : !prop.locked;
    return {
      ok: true,
      status: 200,
      propertyId: prop.propertyId,
      locked: prop.locked,
      keyInstanceId: keyCheck.keyItem.instanceId,
      snapshot: this.getSnapshot(playerId, 'lc200_vxr_01')
    };
  }

  updatePropertyCustomization({ playerId = 'player_kairo_01', propertyId = 'TVN-051', customization = {} } = {}) {
    const prop = this.getOrCreateProperty(propertyId);
    if (!prop) return { ok: false, status: 404, reason: 'property_not_found' };
    const auth = this.getPropertyAuthorization(playerId, propertyId, 'customize');
    if (!auth.authorized) {
      return { ok: false, status: 403, reason: 'unauthorized_customization' };
    }
    prop.customization = { ...prop.customization, ...customization };
    return {
      ok: true,
      status: 200,
      propertyId: prop.propertyId,
      customization: { ...prop.customization },
      snapshot: this.getSnapshot(playerId, 'lc200_vxr_01')
    };
  }

  updatePropertyPermissions({
    playerId = 'player_kairo_01',
    propertyId = 'TVN-051',
    action = 'add',
    guestId,
    guestName,
    permissions = ['enter', 'door_toggle']
  } = {}) {
    const prop = this.getOrCreateProperty(propertyId);
    if (!prop) return { ok: false, status: 404, reason: 'property_not_found' };
    if (prop.ownerId !== playerId) {
      return { ok: false, status: 403, reason: 'unauthorized_property_access' };
    }
    if (!guestId || guestId === prop.ownerId) {
      return { ok: false, status: 400, reason: 'invalid_guest_id' };
    }

    if (action === 'remove') {
      prop.guests = prop.guests.filter(g => g.id !== guestId);
    } else {
      const cleanPerms = Array.isArray(permissions) && permissions.length ? [...new Set(permissions)] : ['enter', 'door_toggle'];
      const existing = prop.guests.find(g => g.id === guestId);
      if (existing) {
        existing.name = guestName ?? existing.name;
        existing.permissions = cleanPerms;
      } else {
        prop.guests.push({ id: guestId, name: guestName ?? guestId, permissions: cleanPerms });
      }
    }

    return {
      ok: true,
      status: 200,
      propertyId: prop.propertyId,
      guests: prop.guests.map(g => ({ ...g, permissions: [...g.permissions] })),
      snapshot: this.getSnapshot(playerId, 'lc200_vxr_01')
    };
  }

  toggleVehicleLock({ playerId = 'player_kairo_01', vehicleId = 'lc200_vxr_01', distanceM = 0, nowMs = Date.now() } = {}) {
    const player = this.players.get(playerId);
    const vehicle = this.vehicles.get(vehicleId);
    if (!player || !vehicle) {
      return { ok: false, status: 404, reason: 'vehicle_or_player_not_found' };
    }

    const dist = Number(distanceM);
    if (!Number.isFinite(dist) || dist < 0 || dist > 6.5) {
      return { ok: false, status: 403, reason: 'out_of_range', locked: vehicle.locked };
    }

    const auth = this.getAuthorizationForPlayer(playerId, vehicleId);
    if (!auth.authorized) {
      return { ok: false, status: 403, reason: 'unauthorized_driver', locked: vehicle.locked };
    }

    const keyCheck = this.hasMatchingVehicleKey(playerId, vehicleId);
    if (!keyCheck.hasKey) {
      return { ok: false, status: 403, reason: 'missing_or_wrong_key', locked: vehicle.locked };
    }

    const coolKey = `${playerId}:${vehicleId}`;
    const lastTs = this._lockCooldowns.get(coolKey) ?? 0;
    if (nowMs - lastTs < 300) {
      return { ok: false, status: 429, reason: 'cooldown_active', locked: vehicle.locked };
    }
    this._lockCooldowns.set(coolKey, nowMs);

    vehicle.locked = !vehicle.locked;
    return {
      ok: true,
      status: 200,
      locked: vehicle.locked,
      vehicleId: vehicle.id,
      keyInstanceId: keyCheck.keyItem.instanceId,
      authorizationRole: auth.role
    };
  }

  verifyIgnition({ playerId = 'player_kairo_01', vehicleId = 'lc200_vxr_01' } = {}) {
    const player = this.players.get(playerId);
    const vehicle = this.vehicles.get(vehicleId);
    if (!player || !vehicle) {
      return { ok: false, status: 404, allowed: false, reason: 'vehicle_or_player_not_found' };
    }
    if (vehicle.locked) {
      return { ok: false, status: 403, allowed: false, reason: 'vehicle_locked' };
    }
    const auth = this.getAuthorizationForPlayer(playerId, vehicleId);
    if (!auth.authorized) {
      return { ok: false, status: 403, allowed: false, reason: 'unauthorized_driver' };
    }
    const keyCheck = this.hasMatchingVehicleKey(playerId, vehicleId);
    if (!keyCheck.hasKey) {
      return { ok: false, status: 403, allowed: false, reason: 'missing_matching_key' };
    }
    return { ok: true, status: 200, allowed: true, role: auth.role };
  }

  togglePocketLock({ playerId = 'player_kairo_01', slotIndex, locked } = {}) {
    const player = this.players.get(playerId);
    if (!player) return { ok: false, status: 404, reason: 'player_not_found' };
    const idx = Number(slotIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx >= player.quickPockets.slotCount) {
      return { ok: false, status: 400, reason: 'invalid_slot_index' };
    }
    const slot = player.quickPockets.slots[idx];
    slot.locked = typeof locked === 'boolean' ? locked : !slot.locked;
    return { ok: true, status: 200, slotIndex: idx, locked: slot.locked };
  }

  _validateTrunkPhysicalAccess(playerId, vehicle, physicalContext = {}) {
    if (!physicalContext || typeof physicalContext !== 'object') {
      return { ok: false, reason: 'missing_physical_context' };
    }
    if (!physicalContext.outsideVehicle) {
      return { ok: false, reason: 'player_inside_vehicle' };
    }
    if (!physicalContext.nearRearTrunk) {
      return { ok: false, reason: 'not_near_rear_trunk' };
    }
    const dist = Number(physicalContext.trunkDistanceM ?? 999);
    if (!Number.isFinite(dist) || dist > 3.6) {
      return { ok: false, reason: 'too_far_from_trunk' };
    }
    if (!physicalContext.tailgateOpen) {
      return { ok: false, reason: 'tailgate_closed' };
    }
    if (vehicle.locked) {
      return { ok: false, reason: 'vehicle_locked' };
    }
    const auth = this.getAuthorizationForPlayer(playerId, vehicle.id);
    if (!auth.authorized) {
      return { ok: false, reason: 'unauthorized_trunk_access' };
    }
    const keyCheck = this.hasMatchingVehicleKey(playerId, vehicle.id);
    if (!keyCheck.hasKey && auth.role !== 'dev_test_vehicle') {
      return { ok: false, reason: 'missing_vehicle_key' };
    }
    return { ok: true };
  }

  transferItem({
    playerId = 'player_kairo_01',
    vehicleId = 'lc200_vxr_01',
    from,
    to,
    instanceId,
    fromSlotIndex = null,
    targetSlotIndex = null,
    physicalContext = null
  } = {}) {
    const player = this.players.get(playerId);
    const vehicle = this.vehicles.get(vehicleId);
    if (!player || !vehicle) {
      return { ok: false, status: 404, reason: 'player_or_vehicle_not_found' };
    }
    if (!['main', 'pocket', 'trunk'].includes(from) || !['main', 'pocket', 'trunk'].includes(to)) {
      return { ok: false, status: 400, reason: 'invalid_container' };
    }
    if (!instanceId || typeof instanceId !== 'string') {
      return { ok: false, status: 400, reason: 'missing_instance_id' };
    }

    // 1. Physical trunk gating if trunk is either source or destination
    if (from === 'trunk' || to === 'trunk') {
      const gate = this._validateTrunkPhysicalAccess(playerId, vehicle, physicalContext);
      if (!gate.ok) {
        return { ok: false, status: 403, reason: gate.reason };
      }
    }

    // 2. Locate source item & verify source pocket is NOT locked
    let item = null;
    let sourceSlot = null;
    let sourceList = null;
    let sourceIdx = -1;

    if (from === 'pocket') {
      if (Number.isInteger(fromSlotIndex) && player.quickPockets.slots[fromSlotIndex]?.item?.instanceId === instanceId) {
        sourceSlot = player.quickPockets.slots[fromSlotIndex];
      } else {
        sourceSlot = player.quickPockets.slots.find(s => s.item?.instanceId === instanceId) ?? null;
      }
      if (!sourceSlot || !sourceSlot.item) {
        return { ok: false, status: 404, reason: 'item_not_found_in_pocket' };
      }
      if (sourceSlot.locked && from !== to) {
        return { ok: false, status: 403, reason: 'source_pocket_locked' };
      }
      if (sourceSlot.locked && from === to) {
        return { ok: false, status: 403, reason: 'source_pocket_locked' };
      }
      item = sourceSlot.item;
    } else {
      sourceList = from === 'main' ? player.mainInventory.items : vehicle.trunk.items;
      sourceIdx = sourceList.findIndex(i => i.instanceId === instanceId);
      if (sourceIdx < 0) {
        return { ok: false, status: 404, reason: 'item_not_found' };
      }
      item = sourceList[sourceIdx];
    }

    const itemWeight = (item.weightKg || 0) * (item.quantity || 1);

    // 3. Validate destination constraints atomically BEFORE mutating
    if (to === 'pocket') {
      let dstIdx = Number.isInteger(targetSlotIndex)
        ? targetSlotIndex
        : player.quickPockets.slots.findIndex(s => !s.item && !s.locked);
      if (!Number.isInteger(dstIdx) || dstIdx < 0 || dstIdx >= player.quickPockets.slotCount) {
        return { ok: false, status: 400, reason: 'no_available_pocket_slot' };
      }
      const dstSlot = player.quickPockets.slots[dstIdx];
      if (dstSlot.locked) {
        return { ok: false, status: 403, reason: 'target_pocket_locked' };
      }
      if (dstSlot.item && dstSlot.item.instanceId !== item.instanceId) {
        return { ok: false, status: 400, reason: 'target_pocket_occupied' };
      }
      // If moving from trunk into player pocket, check player's total carry weight
      if (from === 'trunk') {
        const pocketItems = player.quickPockets.slots.map(s => s.item).filter(Boolean);
        const curCarried = calcItemsWeight(player.mainInventory.items) + calcItemsWeight(pocketItems);
        if (curCarried + itemWeight > player.mainInventory.maxWeightKg + 1e-6) {
          return { ok: false, status: 400, reason: 'player_weight_limit_exceeded' };
        }
      }

      // Execute atomic move
      if (sourceSlot) sourceSlot.item = null;
      else sourceList.splice(sourceIdx, 1);
      item.slotIndex = null;
      dstSlot.item = item;
    } else if (to === 'main') {
      if (from === 'main') return { ok: true, status: 200, reason: 'noop', snapshot: this.getSnapshot(playerId, vehicleId) };
      if (player.mainInventory.items.length >= player.mainInventory.maxSlots) {
        return { ok: false, status: 400, reason: 'main_inventory_full' };
      }
      if (from === 'trunk') {
        const pocketItems = player.quickPockets.slots.map(s => s.item).filter(Boolean);
        const curCarried = calcItemsWeight(player.mainInventory.items) + calcItemsWeight(pocketItems);
        if (curCarried + itemWeight > player.mainInventory.maxWeightKg + 1e-6) {
          return { ok: false, status: 400, reason: 'player_weight_limit_exceeded' };
        }
      }
      normalizeSlotIndices(player.mainInventory.items, player.mainInventory.maxSlots);
      const occupiedTarget = Number.isInteger(targetSlotIndex)
        && targetSlotIndex >= 0
        && targetSlotIndex < player.mainInventory.maxSlots
        && !player.mainInventory.items.some(i => i.slotIndex === targetSlotIndex);
      item.slotIndex = occupiedTarget
        ? targetSlotIndex
        : findFirstFreeSlot(player.mainInventory.items, player.mainInventory.maxSlots);
      if (sourceSlot) sourceSlot.item = null;
      else sourceList.splice(sourceIdx, 1);
      player.mainInventory.items.push(item);
    } else if (to === 'trunk') {
      if (from === 'trunk') return { ok: true, status: 200, reason: 'noop', snapshot: this.getSnapshot(playerId, vehicleId) };
      if (vehicle.trunk.items.length >= vehicle.trunk.maxSlots) {
        return { ok: false, status: 400, reason: 'trunk_full' };
      }
      const curTrunkW = calcItemsWeight(vehicle.trunk.items);
      if (curTrunkW + itemWeight > vehicle.trunk.maxWeightKg + 1e-6) {
        return { ok: false, status: 400, reason: 'trunk_weight_limit_exceeded' };
      }
      normalizeSlotIndices(vehicle.trunk.items, vehicle.trunk.maxSlots);
      const occupiedTarget = Number.isInteger(targetSlotIndex)
        && targetSlotIndex >= 0
        && targetSlotIndex < vehicle.trunk.maxSlots
        && !vehicle.trunk.items.some(i => i.slotIndex === targetSlotIndex);
      item.slotIndex = occupiedTarget
        ? targetSlotIndex
        : findFirstFreeSlot(vehicle.trunk.items, vehicle.trunk.maxSlots);
      if (sourceSlot) sourceSlot.item = null;
      else sourceList.splice(sourceIdx, 1);
      vehicle.trunk.items.push(item);
    }

    return {
      ok: true,
      status: 200,
      snapshot: this.getSnapshot(playerId, vehicleId)
    };
  }

  useItem({ playerId = 'player_kairo_01', source = 'main', instanceId, slotIndex = null } = {}) {
    const player = this.players.get(playerId);
    if (!player) return { ok: false, status: 404, reason: 'player_not_found' };

    let item = null;
    let pocketSlot = null;
    let mainIdx = -1;

    if (source === 'pocket') {
      pocketSlot = Number.isInteger(slotIndex)
        ? player.quickPockets.slots[slotIndex]
        : player.quickPockets.slots.find(s => s.item?.instanceId === instanceId);
      if (!pocketSlot?.item) return { ok: false, status: 404, reason: 'item_not_found' };
      // Locked pocket protects item from accidental drop/replacement or unintended consumption
      if (pocketSlot.locked && pocketSlot.item.category !== 'key') {
        return { ok: false, status: 403, reason: 'pocket_slot_locked' };
      }
      item = pocketSlot.item;
    } else {
      mainIdx = player.mainInventory.items.findIndex(i => i.instanceId === instanceId);
      if (mainIdx < 0) return { ok: false, status: 404, reason: 'item_not_found' };
      item = player.mainInventory.items[mainIdx];
    }

    let consumed = false;
    if (item.category === 'consumable' || item.category === 'medical' || item.itemId === 'repair_kit') {
      if (item.quantity > 1) {
        item.quantity -= 1;
      } else {
        if (pocketSlot) pocketSlot.item = null;
        else player.mainInventory.items.splice(mainIdx, 1);
      }
      consumed = true;
    }

    return {
      ok: true,
      status: 200,
      consumed,
      usedItem: { ...item },
      snapshot: this.getSnapshot(playerId, 'lc200_vxr_01')
    };
  }

  purchaseItem({ playerId = 'player_kairo_01', vehicleId = 'lc200_vxr_01', itemId, quantity = 1 } = {}) {
    const player = this.players.get(playerId);
    if (!player) return { ok: false, status: 404, reason: 'player_not_found' };

    const unitPriceVL = STORE_PRICE_VL[itemId];
    const def = ITEM_CATALOG[itemId];
    if (!def || !Number.isFinite(unitPriceVL)) {
      return { ok: false, status: 400, reason: 'invalid_item' };
    }

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > def.maxStack) {
      return { ok: false, status: 400, reason: 'invalid_quantity' };
    }

    const totalCostVL = unitPriceVL * qty;
    const currentBalance = Number(player.balanceVL ?? 0);
    if (currentBalance < totalCostVL) {
      return { ok: false, status: 400, reason: 'insufficient_funds' };
    }

    const addedWeightKg = def.weightKg * qty;
    const pocketItems = player.quickPockets.slots.map(s => s.item).filter(Boolean);
    const curCarried = calcItemsWeight(player.mainInventory.items) + calcItemsWeight(pocketItems);
    if (curCarried + addedWeightKg > player.mainInventory.maxWeightKg + 1e-6) {
      return { ok: false, status: 400, reason: 'player_weight_limit_exceeded' };
    }

    normalizeSlotIndices(player.mainInventory.items, player.mainInventory.maxSlots);
    let remaining = qty;

    // 1. Tentar empilhar em pilhas existentes parciais
    for (const existing of player.mainInventory.items) {
      if (existing.itemId === itemId && existing.quantity < existing.maxStack) {
        const room = existing.maxStack - existing.quantity;
        const add = Math.min(room, remaining);
        existing.quantity += add;
        remaining -= add;
        if (remaining <= 0) break;
      }
    }

    // 2. Se sobrar quantidade, verificar slot livre
    if (remaining > 0) {
      if (player.mainInventory.items.length >= player.mainInventory.maxSlots) {
        return { ok: false, status: 400, reason: 'main_inventory_full' };
      }
      const freeSlot = findFirstFreeSlot(player.mainInventory.items, player.mainInventory.maxSlots);
      player.mainInventory.items.push(makeItemInstance(itemId, remaining, { slotIndex: freeSlot }));
    }

    player.balanceVL = currentBalance - totalCostVL;
    return {
      ok: true,
      status: 200,
      purchased: { itemId, name: def.name, quantity: qty },
      totalCostVL,
      snapshot: this.getSnapshot(playerId, vehicleId)
    };
  }

  splitItem({
    playerId = 'player_kairo_01',
    vehicleId = 'lc200_vxr_01',
    source = 'main',
    instanceId,
    splitQuantity,
    physicalContext = null
  } = {}) {
    const player = this.players.get(playerId);
    const vehicle = this.vehicles.get(vehicleId);
    if (!player || !vehicle) return { ok: false, status: 404, reason: 'player_or_vehicle_not_found' };
    if (source !== 'main' && source !== 'trunk') {
      return { ok: false, status: 400, reason: 'cannot_split' };
    }
    if (source === 'trunk') {
      const gate = this._validateTrunkPhysicalAccess(playerId, vehicle, physicalContext);
      if (!gate.ok) return { ok: false, status: 403, reason: gate.reason };
    }

    const container = source === 'main' ? player.mainInventory : vehicle.trunk;
    normalizeSlotIndices(container.items, container.maxSlots);
    const item = container.items.find(i => i.instanceId === instanceId);
    if (!item) return { ok: false, status: 404, reason: 'item_not_found' };

    const qty = Number(splitQuantity);
    if (!Number.isInteger(qty) || qty < 1 || qty >= item.quantity) {
      return { ok: false, status: 400, reason: 'invalid_quantity' };
    }
    if (container.items.length >= container.maxSlots) {
      return { ok: false, status: 400, reason: source === 'main' ? 'main_inventory_full' : 'trunk_full' };
    }

    const freeSlot = findFirstFreeSlot(container.items, container.maxSlots);
    item.quantity -= qty;
    container.items.push(
      makeItemInstance(item.itemId, qty, {
        slotIndex: freeSlot,
        vehicleId: item.vehicleId,
        keyCode: item.keyCode
      })
    );

    return {
      ok: true,
      status: 200,
      snapshot: this.getSnapshot(playerId, vehicleId)
    };
  }

  deleteItem({
    playerId = 'player_kairo_01',
    vehicleId = 'lc200_vxr_01',
    source = 'main',
    instanceId,
    slotIndex = null,
    physicalContext = null
  } = {}) {
    const player = this.players.get(playerId);
    const vehicle = this.vehicles.get(vehicleId);
    if (!player || !vehicle) return { ok: false, status: 404, reason: 'player_or_vehicle_not_found' };

    if (source === 'pocket') {
      const slot = Number.isInteger(slotIndex)
        ? player.quickPockets.slots[slotIndex]
        : player.quickPockets.slots.find(s => s.item?.instanceId === instanceId);
      if (!slot?.item) return { ok: false, status: 404, reason: 'item_not_found' };
      if (slot.locked) return { ok: false, status: 403, reason: 'cannot_delete_locked' };
      slot.item = null;
    } else if (source === 'main' || source === 'trunk') {
      if (source === 'trunk') {
        const gate = this._validateTrunkPhysicalAccess(playerId, vehicle, physicalContext);
        if (!gate.ok) return { ok: false, status: 403, reason: gate.reason };
      }
      const list = source === 'main' ? player.mainInventory.items : vehicle.trunk.items;
      const idx = list.findIndex(i => i.instanceId === instanceId);
      if (idx < 0) return { ok: false, status: 404, reason: 'item_not_found' };
      list.splice(idx, 1);
    } else {
      return { ok: false, status: 400, reason: 'invalid_container' };
    }

    return {
      ok: true,
      status: 200,
      snapshot: this.getSnapshot(playerId, vehicleId)
    };
  }

  reorderItem({
    playerId = 'player_kairo_01',
    vehicleId = 'lc200_vxr_01',
    from,
    to,
    instanceId,
    fromSlotIndex = null,
    targetSlotIndex = null,
    physicalContext = null
  } = {}) {
    const player = this.players.get(playerId);
    const vehicle = this.vehicles.get(vehicleId);
    if (!player || !vehicle) return { ok: false, status: 404, reason: 'player_or_vehicle_not_found' };

    // Se mudar de contentor, delegar para transferItem (garante regras físicas, peso e cadeados)
    if (from !== to) {
      return this.transferItem({
        playerId,
        vehicleId,
        from,
        to,
        instanceId,
        fromSlotIndex,
        targetSlotIndex,
        physicalContext
      });
    }

    if (from === 'pocket') {
      const dstIdx = Number(targetSlotIndex);
      if (!Number.isInteger(dstIdx) || dstIdx < 0 || dstIdx >= player.quickPockets.slotCount) {
        return { ok: false, status: 400, reason: 'invalid_slot_index' };
      }
      const srcSlot = Number.isInteger(fromSlotIndex)
        ? player.quickPockets.slots[fromSlotIndex]
        : player.quickPockets.slots.find(s => s.item?.instanceId === instanceId);
      const dstSlot = player.quickPockets.slots[dstIdx];
      if (!srcSlot?.item) return { ok: false, status: 404, reason: 'item_not_found' };
      if (srcSlot.locked) return { ok: false, status: 403, reason: 'source_pocket_locked' };
      if (dstSlot.locked) return { ok: false, status: 403, reason: 'target_pocket_locked' };
      if (srcSlot === dstSlot) return { ok: true, status: 200, snapshot: this.getSnapshot(playerId, vehicleId) };
      const tmp = dstSlot.item;
      dstSlot.item = srcSlot.item;
      srcSlot.item = tmp;
      return { ok: true, status: 200, snapshot: this.getSnapshot(playerId, vehicleId) };
    }

    if (from === 'main' || from === 'trunk') {
      if (from === 'trunk') {
        const gate = this._validateTrunkPhysicalAccess(playerId, vehicle, physicalContext);
        if (!gate.ok) return { ok: false, status: 403, reason: gate.reason };
      }
      const container = from === 'main' ? player.mainInventory : vehicle.trunk;
      normalizeSlotIndices(container.items, container.maxSlots);
      const dstSlot = Number(targetSlotIndex);
      if (!Number.isInteger(dstSlot) || dstSlot < 0 || dstSlot >= container.maxSlots) {
        return { ok: false, status: 400, reason: 'invalid_slot_index' };
      }
      const srcItem = container.items.find(i => i.instanceId === instanceId);
      if (!srcItem) return { ok: false, status: 404, reason: 'item_not_found' };
      const dstItem = container.items.find(i => i.slotIndex === dstSlot);
      if (dstItem && dstItem !== srcItem) {
        // Mesma família empilhável: juntar quantidades até maxStack
        if (dstItem.itemId === srcItem.itemId && dstItem.quantity < dstItem.maxStack) {
          const add = Math.min(dstItem.maxStack - dstItem.quantity, srcItem.quantity);
          dstItem.quantity += add;
          srcItem.quantity -= add;
          if (srcItem.quantity <= 0) {
            const idx = container.items.indexOf(srcItem);
            if (idx >= 0) container.items.splice(idx, 1);
          }
        } else {
          dstItem.slotIndex = srcItem.slotIndex;
          srcItem.slotIndex = dstSlot;
        }
      } else {
        srcItem.slotIndex = dstSlot;
      }
      return { ok: true, status: 200, snapshot: this.getSnapshot(playerId, vehicleId) };
    }

    return { ok: false, status: 400, reason: 'invalid_container' };
  }
}
