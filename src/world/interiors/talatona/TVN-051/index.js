import { InteriorArchitectureBuilder } from '../../shared/ArchitecturePrimitives.js';
import {
  TVN051_CONFIG,
  getTVN051Rooms,
  getTVN051FurnitureAnchors
} from './house-config.js';
import { prepareHouseMaterials } from './house-materials.js';
import { buildHouseGarage } from './house-garage.js';
import { buildHouseInterior } from './house-interior.js';

/**
 * Architectural Villa Interior Module: TVN-051 (Vivenda V051 · Lote L051 · Talatona Vila Nobre)
 * Modular composition of house-config, house-materials, house-interior, and house-garage
 * spatially anchored directly at Y = 0 on the real villa lot.
 */
export function buildVillaTVN051Interior({ engine, collisionSystem, materials, propertyRecord, archetype = null }) {
  const config = {
    ...TVN051_CONFIG,
    ...(archetype?.configOverrides ?? {})
  };
  prepareHouseMaterials(materials, engine?.materials?.textures ?? null, propertyRecord.customization, archetype);

  const b = new InteriorArchitectureBuilder({
    engine,
    collisionSystem,
    materials,
    propertyRecord
  });

  const stageY = b.stageY;
  const rooms = archetype?.buildRooms ? archetype.buildRooms(stageY, config) : getTVN051Rooms(stageY);
  const anchors = archetype?.buildAnchors ? archetype.buildAnchors(stageY, config) : getTVN051FurnitureAnchors(stageY);

  for (let i = 0; i < rooms.length; i++) {
    b.registerRoom(rooms[i]);
  }
  for (let i = 0; i < anchors.length; i++) {
    b.registerFurnitureAnchor(anchors[i]);
  }

  const garageBuilt = buildHouseGarage(b, config, {
    garageDoorOpen: Boolean(propertyRecord?.garageState?.doorOpen)
  });
  const houseBuilt = buildHouseInterior(b, config, {
    archetype
  });

  return {
    objects: b.objects,
    staticObjects: b.staticObjects,
    dynamicObjects: b.dynamicObjects,
    colliders: b.colliders,
    walkables: b.walkables,
    doors: b.doors,
    garageDoor: garageBuilt.garageDoor,
    communicatingDoor: garageBuilt.communicatingDoor,
    frontDoor: houseBuilt.frontDoor,
    garage: garageBuilt,
    rooms: b.rooms,
    furnitureAnchors: b.furnitureAnchors,
    entrySpawnWorld: houseBuilt.entrySpawnWorld,
    entrySpawnYaw: houseBuilt.entrySpawnYaw,
    exitDoorWorld: houseBuilt.exitDoorWorld
  };
}
