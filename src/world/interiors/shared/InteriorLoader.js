import {
  applyCustomizationToMaterials,
  createInteriorMaterialSet,
  DEFAULT_INTERIOR_CUSTOMIZATION
} from './CustomizationPresets.js';
import { FurnitureSlotSystem } from './FurnitureSlotSystem.js';
import { detectDeviceProfile } from '../../../systems/boost/UltraBoost.js';

/**
 * On-Demand Interior Loader & Lifecycle Manager.
 * Mounts only the active villa's Y = 0 interior (batching static geometry via STATIC_DRAW
 * VBOs and keeping only doors/gates dynamic), disables the active exterior shell/collider,
 * coordinates city occlusion culling, and restores everything cleanly upon exit.
 */
export class InteriorLoader {
  constructor(engine, collisionSystem, materials, registry) {
    this.engine = engine;
    this.collisionSystem = collisionSystem;
    this.materials = materials;
    this.registry = registry;
    this._builders = new Map();
    this._defaultBuilder = null;
    this.active = null;
  }

  registerBuilder(propertyId, buildFn) {
    if (propertyId && typeof buildFn === 'function') {
      this._builders.set(propertyId, buildFn);
    }
  }

  setDefaultBuilder(buildFn) {
    if (typeof buildFn === 'function') {
      this._defaultBuilder = buildFn;
    }
  }

  isLoaded(propertyId = null) {
    if (!this.active) return false;
    return propertyId ? this.active.propertyId === propertyId : true;
  }

  isOcclusionActive() {
    return Boolean(this.active && this.active.occlusionActive);
  }

  getActiveInterior() {
    return this.active;
  }

  setOcclusionActive(enabled) {
    if (!this.active) {
      this.engine?.setInteriorOcclusion?.({ enabled: false });
      return false;
    }
    const next = Boolean(enabled);
    this.active.occlusionActive = next;
    if (!next) {
      this.engine?.setInteriorOcclusion?.({ enabled: false });
      return false;
    }
    const ext = this.active.record?.exteriorRef;
    const profile = detectDeviceProfile({
      profile: this.engine?.renderer?.boostConfig?.deviceProfile,
      isSoftwareRenderer: Boolean(this.engine?._isSoftwareRenderer)
    });
    this.engine?.setInteriorOcclusion?.({
      enabled: true,
      minX: ext?.minX ?? -32,
      maxX: ext?.maxX ?? 32,
      minZ: ext?.minZ ?? -32,
      maxZ: ext?.maxZ ?? 32,
      exteriorHorizon: 24,
      maxRadius: profile.interiorOcclusionRadius ?? 150
    });
    return true;
  }

  mountInterior(propertyId, options = {}) {
    const record = this.registry?.getProperty(propertyId);
    if (!record) return { ok: false, reason: 'property_not_found' };
    if (!record.hasInterior) return { ok: false, reason: 'interior_not_built' };

    if (this.active && this.active.propertyId === record.propertyId) {
      if (typeof options.skipOcclusion === 'boolean') {
        this.setOcclusionActive(!options.skipOcclusion);
      }
      return { ok: true, interior: this.active, alreadyLoaded: true };
    }

    const buildFn = this._builders.get(record.propertyId) ?? this._defaultBuilder;
    if (!buildFn) return { ok: false, reason: 'interior_builder_missing' };

    // Always clean up any previous interior first to prevent leaks
    if (this.active) {
      this.unmountInterior();
    }

    const palette = this.materials?.palette?.() ?? null;
    const textures = this.materials?.textures ?? null;
    const customization = record.customization ?? DEFAULT_INTERIOR_CUSTOMIZATION;
    const interiorMaterials = createInteriorMaterialSet(palette, textures, customization);

    const built = buildFn({
      engine: this.engine,
      collisionSystem: this.collisionSystem,
      materials: interiorMaterials,
      propertyRecord: record
    });

    const objects = built.objects ?? [];
    const staticObjs = built.staticObjects ?? [];
    const dynamicObjs = built.dynamicObjects ?? [];
    const supportsStaticInteriorBatches = typeof this.engine?.setInteriorStaticObjects === 'function';
    const dynamicAddedObjects = [];

    if (supportsStaticInteriorBatches && staticObjs.length > 0) {
      this.engine.setInteriorStaticObjects(staticObjs);
      for (let i = 0; i < dynamicObjs.length; i++) {
        this.engine?.addWorldDynamicObject?.(dynamicObjs[i]);
        dynamicAddedObjects.push(dynamicObjs[i]);
      }
    } else {
      for (let i = 0; i < objects.length; i++) {
        this.engine?.addWorldDynamicObject?.(objects[i]);
        dynamicAddedObjects.push(objects[i]);
      }
    }

    // Replace ONLY this active villa's exterior blocking shell & collider at Y = 0
    if (record.villaId) {
      this.collisionSystem?.setColliderEnabled?.(`${record.villaId}_building`, false);
      this.engine?.setHiddenVillaForInterior?.(record.villaId);
    }

    const furnitureSystem = new FurnitureSlotSystem(built.furnitureAnchors ?? record.furnitureSlots ?? []);
    if ((built.furnitureAnchors?.length ?? 0) > 0 && (record.furnitureSlots?.length ?? 0) === 0) {
      this.registry?.setFurnitureSlots(record.propertyId, furnitureSystem.serialize());
    } else if ((record.furnitureSlots?.length ?? 0) > 0) {
      furnitureSystem.loadSlots(record.furnitureSlots);
    }

    // Apply warm luminous daylight interior ambiance while preserving exterior state
    let savedLighting = null;
    const lighting = this.engine?.renderer?.lighting ?? null;
    if (lighting) {
      savedLighting = {
        ambient: lighting.ambient,
        sun: lighting.sun,
        sunColor: [...lighting.sunColor],
        skyColor: [...lighting.skyColor],
        fogColor: [...lighting.fogColor],
        fogDensity: lighting.fogDensity
      };
      if (!options.skipOcclusion) {
        this.engine.renderer.setLighting({
          ambient: 0.72,
          sun: 0.92,
          sunColor: [1.0, 0.96, 0.90],
          skyColor: [0.64, 0.80, 0.92],
          fogColor: [0.76, 0.84, 0.91],
          fogDensity: 0.00012
        });
      }
    }

    this.active = {
      propertyId: record.propertyId,
      record,
      objects,
      staticObjects: staticObjs,
      dynamicObjects: dynamicObjs,
      dynamicAddedObjects,
      usesStaticBatches: supportsStaticInteriorBatches && staticObjs.length > 0,
      doors: built.doors ?? [],
      frontDoor: built.frontDoor ?? null,
      garageDoor: built.garageDoor ?? null,
      communicatingDoor: built.communicatingDoor ?? null,
      garage: built.garage ?? null,
      rooms: built.rooms ?? [],
      interiorMaterials,
      furnitureSystem,
      savedLighting,
      occlusionActive: false,
      interiorSpawnPos: built.entrySpawnWorld,
      interiorSpawnYaw: built.entrySpawnYaw ?? 0,
      interiorExitTriggerPos: built.exitDoorWorld,
      returnWorldPos: options.returnWorldPos ?? record.doorway?.exitStand ?? [0, 0.24, 0],
      returnWorldYaw: options.returnWorldYaw ?? record.doorway?.outwardYaw ?? 0
    };

    if (!options.skipOcclusion) {
      this.setOcclusionActive(true);
    } else {
      this.setOcclusionActive(false);
    }

    return { ok: true, interior: this.active };
  }

  unmountInterior() {
    if (!this.active) {
      this.collisionSystem?.clearInterior?.();
      this.engine?.clearInteriorStaticObjects?.();
      this.engine?.setHiddenVillaForInterior?.(null);
      this.engine?.setInteriorOcclusion?.({ enabled: false });
      return { ok: true, unloaded: false };
    }

    const {
      objects,
      dynamicAddedObjects,
      savedLighting,
      returnWorldPos,
      returnWorldYaw,
      propertyId,
      record
    } = this.active;

    for (let i = 0; i < dynamicAddedObjects.length; i++) {
      this.engine?.removeWorldDynamicObject?.(dynamicAddedObjects[i]);
    }
    this.engine?.clearInteriorStaticObjects?.();

    const colCleanup = this.collisionSystem?.clearInterior?.() ?? { removedColliders: 0, removedWalkables: 0 };

    if (record?.villaId) {
      this.collisionSystem?.setColliderEnabled?.(`${record.villaId}_building`, true);
    }
    this.engine?.setHiddenVillaForInterior?.(null);
    this.engine?.setInteriorOcclusion?.({ enabled: false });

    if (savedLighting && this.engine?.renderer?.setLighting) {
      this.engine.renderer.setLighting(savedLighting);
    }

    this.active = null;
    return {
      ok: true,
      unloaded: true,
      propertyId,
      removedObjects: objects.length,
      removedColliders: colCleanup.removedColliders,
      removedWalkables: colCleanup.removedWalkables,
      returnWorldPos,
      returnWorldYaw
    };
  }

  applyLiveCustomization(propertyId, customization) {
    if (!this.active || this.active.propertyId !== propertyId) return false;
    const textures = this.materials?.textures ?? null;
    applyCustomizationToMaterials(this.active.interiorMaterials, textures, customization);
    return true;
  }

  _syncDoorRecordState(door) {
    const rec = this.active?.record;
    if (!rec || !door) return;
    if (door.id === 'garage_main_door' && rec.garageState) {
      rec.garageState.doorOpen = Boolean(door.open);
    } else if (door.id === 'door_garagem_casa' && rec.garageState) {
      rec.garageState.communicatingDoorOpen = Boolean(door.open);
    }
  }

  _applyDoorToggle(door) {
    if (typeof door.setOpen === 'function') {
      door.setOpen(!door.open);
    } else {
      door.open = !door.open;
      door.targetAngle = door.open ? door.openAngle : 0;
      if (door.collider) {
        door.collider.disabled = door.open;
      }
    }
    this._syncDoorRecordState(door);
    return door;
  }

  tryToggleNearestDoor(playerPos, maxDist = 2.5, options = {}) {
    if (!this.active || !playerPos) return { ok: false, reason: 'door_not_found' };
    const door = this.findNearestDoor(playerPos, maxDist);
    if (!door) return { ok: false, reason: 'door_not_found' };

    const rec = this.active.record;
    if (door.requiresPropertyKey && rec?.locked && !options.ignoreLock) {
      const userId = options.userId ?? 'player_kairo_01';
      const keyItems = Array.isArray(options.keyItems) ? options.keyItems : [];
      const authorized =
        this.registry?.hasAccess?.(rec.propertyId, userId, 'door_toggle') ||
        this.registry?.hasAccess?.(rec.propertyId, userId, 'enter') ||
        this.registry?.hasAccess?.(rec.propertyId, userId, 'garage');
      if (!authorized) {
        return { ok: false, blocked: true, reason: 'unauthorized_property_access', door };
      }
      const matchingKey = keyItems.find(k => this.registry?.matchesPropertyKey?.(rec.propertyId, k));
      if (!matchingKey) {
        const hasWrongKey = keyItems.some(k => k && k.category === 'key' && k.propertyId);
        return {
          ok: false,
          blocked: true,
          reason: hasWrongKey ? 'wrong_property_key' : 'property_locked',
          door
        };
      }
    }

    this._applyDoorToggle(door);
    return { ok: true, door };
  }

  toggleNearestDoor(playerPos, maxDist = 2.4) {
    const door = this.findNearestDoor(playerPos, maxDist);
    if (!door) return null;
    return this._applyDoorToggle(door);
  }

  findNearestDoor(playerPos, maxDist = 2.4) {
    if (!this.active || !playerPos) return null;
    let best = null;
    let bestDistSq = maxDist * maxDist;
    for (const door of this.active.doors) {
      const dy = Math.abs(playerPos[1] - door.worldPos[1]);
      if (dy > 2.4) continue;
      const dx = playerPos[0] - door.worldPos[0];
      const dz = playerPos[2] - door.worldPos[2];
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = door;
      }
    }
    return best;
  }

  update(dt) {
    if (!this.active) return;
    const stepDt = Math.max(0.016, dt || 0);
    for (let i = 0; i < this.active.doors.length; i++) {
      const d = this.active.doors[i];
      const speed = d.kind === 'sliding_glass' || d.kind === 'sectional_garage' ? 1.65 : 7.5;
      const diff = d.targetAngle - d.angle;
      if (Math.abs(diff) > 0.002) {
        const step = Math.sign(diff) * Math.min(Math.abs(diff), speed * stepDt);
        d.angle += step;
        d.updateTransform();
      }
    }
  }

  getLoadedStats() {
    const colCounts = this.collisionSystem?.getInteriorCounts?.() ?? { colliders: 0, walkables: 0 };
    return {
      loaded: Boolean(this.active),
      propertyId: this.active?.propertyId ?? null,
      objectCount: this.active?.objects?.length ?? 0,
      staticObjectCount: this.active?.staticObjectCount ?? 0,
      dynamicObjectCount: this.active?.dynamicObjectCount ?? 0,
      doorCount: this.active?.doors?.length ?? 0,
      roomCount: this.active?.rooms?.length ?? 0,
      interiorColliders: colCounts.colliders,
      interiorWalkables: colCounts.walkables
    };
  }
}
