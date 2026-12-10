import { SpatialTransform } from '../../core/WorldSpace.js';
import { WORLD_CONFIG } from '../talatona-vila-nobre/WorldConfig.js';
import {
  DEFAULT_INTERIOR_CUSTOMIZATION,
  normalizeCustomization
} from './shared/CustomizationPresets.js';
import { resolveVillaArchetype } from './talatona/VillaArchetypes.js';

export const PILOT_PROPERTY_ID = 'TVN-051';

/**
 * Unified Registry mapping all 412 residences in Talatona Vila Nobre 1:1
 * to independent architectural interior modules, integrated garages, unified property keys,
 * permissions, customization presets, and furniture slots anchored at real lot coordinates (Y = 0).
 */
export class InteriorRegistry {
  constructor(lots = [], options = {}) {
    this.properties = [];
    this.byPropertyId = new Map();
    this.byVillaId = new Map();
    this.byLotId = new Map();
    this.byHouseNumber = new Map();
    this.pilotPropertyId = options.pilotPropertyId ?? PILOT_PROPERTY_ID;
    this.defaultOwnerId = options.defaultOwnerId ?? 'player_kairo_01';

    if (lots.length) {
      this.registerAll(lots);
    }
  }

  static propertyIdFromNumber(numericId) {
    return `TVN-${String(numericId).padStart(3, '0')}`;
  }

  static computeWorldDoorway(lot) {
    const tf = new SpatialTransform([lot.cx, 0, lot.cz], [0, lot.rotationY ?? 0, 0]);
    const doorCenter = tf.localToWorld([-4.4, 0.24, -10.82]);
    const exitStand = tf.localToWorld([-4.4, 0.24, -12.35]);
    const outwardVec = tf.localToWorld([0, 0, -1]);
    const fx = outwardVec[0] - lot.cx;
    const fz = outwardVec[2] - lot.cz;
    const outwardYaw = Math.atan2(fx, fz);

    return {
      doorCenter: [Number(doorCenter[0].toFixed(3)), Number(doorCenter[1].toFixed(3)), Number(doorCenter[2].toFixed(3))],
      exitStand: [Number(exitStand[0].toFixed(3)), Number(exitStand[1].toFixed(3)), Number(exitStand[2].toFixed(3))],
      outwardYaw
    };
  }

  static computeWorldGarage(lot) {
    const tf = new SpatialTransform([lot.cx, 0, lot.cz], [0, lot.rotationY ?? 0, 0]);
    const doorCenter = tf.localToWorld([9.1, 0.24, -11.0]);
    const outsideTrigger = tf.localToWorld([9.1, 0.06, -14.2]);
    const parkSpot = tf.localToWorld([9.1, 0.24, -7.25]);
    const communicatingDoor = tf.localToWorld([5.2, 0.24, -5.0]);
    const bayMin = tf.localToWorld([5.2, 0.24, -11.0]);
    const bayMax = tf.localToWorld([13.0, 0.24, -3.5]);
    const outwardVec = tf.localToWorld([0, 0, -1]);
    const outwardYaw = Math.atan2(outwardVec[0] - lot.cx, outwardVec[2] - lot.cz);
    const inwardYaw = Math.atan2(lot.cx - outwardVec[0], lot.cz - outwardVec[2]);

    return {
      doorCenter: [Number(doorCenter[0].toFixed(3)), Number(doorCenter[1].toFixed(3)), Number(doorCenter[2].toFixed(3))],
      outsideTrigger: [Number(outsideTrigger[0].toFixed(3)), Number(outsideTrigger[1].toFixed(3)), Number(outsideTrigger[2].toFixed(3))],
      parkSpot: [Number(parkSpot[0].toFixed(3)), Number(parkSpot[1].toFixed(3)), Number(parkSpot[2].toFixed(3))],
      communicatingDoor: [Number(communicatingDoor[0].toFixed(3)), Number(communicatingDoor[1].toFixed(3)), Number(communicatingDoor[2].toFixed(3))],
      minX: Math.min(bayMin[0], bayMax[0]),
      maxX: Math.max(bayMin[0], bayMax[0]),
      minZ: Math.min(bayMin[2], bayMax[2]),
      maxZ: Math.max(bayMin[2], bayMax[2]),
      outwardYaw,
      inwardYaw
    };
  }

  registerAll(lots = []) {
    this.properties.length = 0;
    this.byPropertyId.clear();
    this.byVillaId.clear();
    this.byLotId.clear();
    this.byHouseNumber.clear();

    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      const numericId = Number.isFinite(lot.id) ? lot.id : i + 1;
      const houseNumber = String(numericId).padStart(3, '0');
      const propertyId = InteriorRegistry.propertyIdFromNumber(numericId);
      const isPilot = propertyId === this.pilotPropertyId;
      const doorway = InteriorRegistry.computeWorldDoorway(lot);
      const garage = InteriorRegistry.computeWorldGarage(lot);
      const blockId = lot.block === 'WEST_EXPANSION'
        ? 'Q21'
        : `Q${String(lot.block ?? '01').replace(/^Q/i, '').padStart(2, '0')}`;

      const archetype = resolveVillaArchetype(numericId, blockId, lot.variant ?? null);
      const ownerId = isPilot ? this.defaultOwnerId : `resident_${lot.villaId}`;
      const record = {
        propertyId,
        houseNumber,
        municipality: 'talatona',
        district: 'talatona_vila_nobre',
        blockId,
        lotId: lot.lotId,
        villaId: lot.villaId,
        archetypeId: archetype.id,
        archetypeLabel: archetype.label,
        exteriorRef: {
          villaId: lot.villaId,
          lotId: lot.lotId,
          lotCenter: [lot.cx, 0, lot.cz],
          rotationY: lot.rotationY ?? 0,
          width: WORLD_CONFIG.villa.width,
          depth: WORLD_CONFIG.villa.depth,
          height: WORLD_CONFIG.villa.height,
          minX: lot.minX ?? (lot.cx - 27.5),
          maxX: lot.maxX ?? (lot.cx + 27.5),
          minZ: lot.minZ ?? (lot.cz - 24.0),
          maxZ: lot.maxZ ?? (lot.cz + 24.0)
        },
        hasInterior: true,
        hasGarage: true,
        isPilot,
        interiorRef: `talatona/${propertyId}`,
        floors: 2,
        category: 'contemporary_luxury_villa',
        dimensions: {
          width: WORLD_CONFIG.villa.width,
          depth: WORLD_CONFIG.villa.depth,
          groundFloorY: 0.24,
          groundHeight: 4.10,
          slabThickness: 0.40,
          upperFloorY: 4.74,
          upperHeight: 4.10,
          totalHeight: WORLD_CONFIG.villa.height,
          stageYOffset: 0.0
        },
        doorway,
        garage,
        garageState: {
          doorOpen: false,
          communicatingDoorOpen: false,
          occupantVehicleIds: [],
          maxBays: 1
        },
        ownerId,
        ownerName: isPilot ? 'Kairo' : `Morador ${houseNumber}`,
        keyCode: `${propertyId}-KEY-${lot.villaId}`,
        locked: true,
        guests: [],
        customization: normalizeCustomization(archetype.defaultCustomization ?? DEFAULT_INTERIOR_CUSTOMIZATION),
        furnitureSlots: []
      };

      this.properties.push(record);
      this.byPropertyId.set(propertyId, record);
      this.byVillaId.set(record.villaId, record);
      this.byLotId.set(record.lotId, record);
      this.byHouseNumber.set(houseNumber, record);
    }

    return this;
  }

  getProperty(idOrVillaOrLot) {
    if (!idOrVillaOrLot) return null;
    const key = String(idOrVillaOrLot);
    return (
      this.byPropertyId.get(key) ??
      this.byVillaId.get(key) ??
      this.byLotId.get(key) ??
      this.byHouseNumber.get(key.padStart(3, '0')) ??
      null
    );
  }

  getPilotProperty() {
    return this.byPropertyId.get(this.pilotPropertyId) ?? null;
  }

  getAllProperties() {
    return this.properties;
  }

  hasAccess(propertyId, userId, requiredPermission = 'enter') {
    const prop = this.getProperty(propertyId);
    if (!prop || !userId) return false;
    if (prop.ownerId === userId) return true;
    const guest = prop.guests.find(g => g.id === userId);
    if (!guest) return false;
    return Array.isArray(guest.permissions) && guest.permissions.includes(requiredPermission);
  }

  canCustomize(propertyId, userId) {
    const prop = this.getProperty(propertyId);
    if (!prop || !userId) return false;
    if (prop.ownerId === userId) return true;
    const guest = prop.guests.find(g => g.id === userId);
    return Boolean(guest && guest.permissions?.includes('customize'));
  }

  addGuest(propertyId, requesterId, guestId, options = {}) {
    const prop = this.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };
    if (prop.ownerId !== requesterId) return { ok: false, reason: 'not_property_owner' };
    if (!guestId || guestId === prop.ownerId) return { ok: false, reason: 'invalid_guest_id' };

    const permissions = Array.isArray(options.permissions) && options.permissions.length
      ? [...new Set(options.permissions)]
      : ['enter', 'door_toggle'];

    const existing = prop.guests.find(g => g.id === guestId);
    if (existing) {
      existing.name = options.name ?? existing.name;
      existing.permissions = permissions;
    } else {
      prop.guests.push({
        id: guestId,
        name: options.name ?? guestId,
        permissions
      });
    }
    return { ok: true, guests: prop.guests.map(g => ({ ...g, permissions: [...g.permissions] })) };
  }

  removeGuest(propertyId, requesterId, guestId) {
    const prop = this.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };
    if (prop.ownerId !== requesterId) return { ok: false, reason: 'not_property_owner' };
    const idx = prop.guests.findIndex(g => g.id === guestId);
    if (idx < 0) return { ok: false, reason: 'guest_not_found' };
    prop.guests.splice(idx, 1);
    return { ok: true, guests: prop.guests.map(g => ({ ...g, permissions: [...g.permissions] })) };
  }

  /**
   * Strictly checks property-scoped key matching:
   * a key for TVN-001 MUST never unlock TVN-051 or vice-versa.
   */
  matchesPropertyKey(propertyId, keyItem) {
    const prop = this.getProperty(propertyId);
    if (!prop || !keyItem || keyItem.category !== 'key') return false;
    return (
      keyItem.propertyId === prop.propertyId &&
      keyItem.keyCode === prop.keyCode
    );
  }

  toggleLock(propertyId, { userId, keyItem = null, forceLocked = null } = {}) {
    const prop = this.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };

    if (keyItem) {
      if (!this.matchesPropertyKey(prop.propertyId, keyItem)) {
        return { ok: false, reason: 'wrong_property_key', locked: prop.locked };
      }
      if (!this.hasAccess(prop.propertyId, userId, 'door_toggle') && !this.hasAccess(prop.propertyId, userId, 'enter')) {
        return { ok: false, reason: 'unauthorized_property_access', locked: prop.locked };
      }
    } else {
      if (!this.hasAccess(prop.propertyId, userId, 'door_toggle') && prop.ownerId !== userId) {
        return { ok: false, reason: 'missing_or_wrong_key', locked: prop.locked };
      }
    }

    prop.locked = typeof forceLocked === 'boolean' ? forceLocked : !prop.locked;
    return {
      ok: true,
      propertyId: prop.propertyId,
      locked: prop.locked
    };
  }

  canEnter(propertyId, userId, keyItems = []) {
    const prop = this.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };
    if (!prop.hasInterior) return { ok: false, reason: 'interior_not_built' };
    if (!prop.locked) return { ok: true, property: prop };

    // Locked property: requires either explicit access + matching key OR owner holding matching key
    const authorized = this.hasAccess(prop.propertyId, userId, 'enter');
    if (!authorized) {
      return { ok: false, reason: 'unauthorized_property_access' };
    }
    const matchingKey = Array.isArray(keyItems)
      ? keyItems.find(k => this.matchesPropertyKey(prop.propertyId, k))
      : null;
    if (!matchingKey) {
      return { ok: false, reason: 'property_locked' };
    }
    return { ok: true, property: prop, unlockedViaKey: matchingKey };
  }

  setCustomization(propertyId, userId, patch = {}) {
    const prop = this.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };
    if (!this.canCustomize(prop.propertyId, userId)) {
      return { ok: false, reason: 'unauthorized_customization' };
    }
    prop.customization = normalizeCustomization({
      ...prop.customization,
      ...patch
    });
    return {
      ok: true,
      propertyId: prop.propertyId,
      customization: { ...prop.customization }
    };
  }

  setFurnitureSlots(propertyId, slots = []) {
    const prop = this.getProperty(propertyId);
    if (!prop) return false;
    prop.furnitureSlots = slots.map(s => ({ ...s, localPosition: [...s.localPosition], bounds: { ...s.bounds } }));
    return true;
  }

  getStats() {
    const builtCount = this.properties.filter(p => p.hasInterior).length;
    return {
      totalProperties: this.properties.length,
      builtInteriors: builtCount,
      pilotPropertyId: this.pilotPropertyId
    };
  }
}
