import { ResidentialAddressRegistry } from './ResidentialAddressRegistry.js';
import { HouseNumberMarker } from './HouseNumberMarker.js';
import { BlockInformationSign } from './BlockInformationSign.js';
import { RoadZones } from '../roads/RoadZones.js';

/**
 * Coordinates deterministic, idempotent creation and spatial validation
 * of all 412 residential house markers and all 21 urban block signs.
 */
export class UrbanSignageManager {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.materials = materials;
    this.hierarchy = hierarchy;
    this.registry = new ResidentialAddressRegistry();
    this.houseMarkers = [];
    this.blockSigns = [];
    this.built = false;
  }

  _isClearOfWorld(x, z, radius, corridors, lots, occupiedTrees) {
    for (let i = 0; i < corridors.length; i++) {
      const c = corridors[i];
      if (x + radius > c.minX && x - radius < c.maxX && z + radius > c.minZ && z - radius < c.maxZ) {
        return { ok: false, reason: `estrada ${c.id}` };
      }
    }
    for (let i = 0; i < lots.length; i++) {
      const l = lots[i];
      if (x + radius > l.minX && x - radius < l.maxX && z + radius > l.minZ && z - radius < l.maxZ) {
        return { ok: false, reason: `lote ${l.lotId || l.id}` };
      }
    }
    for (let i = 0; i < occupiedTrees.length; i++) {
      const t = occupiedTrees[i];
      if (Math.hypot(t.x - x, t.z - z) < t.r + radius) {
        return { ok: false, reason: 'vegetação' };
      }
    }
    return { ok: true };
  }

  build({ lots = [], vegetation = null } = {}) {
    if (this.built) return this.getSummary();

    this.houseMarkers.length = 0;
    this.blockSigns.length = 0;

    this.registry.registerAll(lots);
    const corridors = RoadZones.getRoadCorridors();
    const occupiedTrees = vegetation?.occupied ?? [];

    // 1. Place 412 Individual Street-Side House Number Markers (001 .. 412)
    const residences = this.registry.getAllResidences();
    for (let i = 0; i < residences.length; i++) {
      const rec = residences[i];
      const marker = HouseNumberMarker.build(this.engine, this.materials, rec);
      this.houseMarkers.push(marker);

      if (this.hierarchy) {
        const lotNode = this.hierarchy.lot(rec.lotId, rec.chunk);
        this.hierarchy.getOrCreate(lotNode, marker.id, 'house_marker', {
          houseNumber: rec.houseNumber,
          worldPosition: marker.worldPosition
        });
      }
    }

    // 2. Place Monumental Urban Block Information Signs at Strategic Block Corners/Entrances
    const blocks = this.registry.getAllBlocks();
    for (let i = 0; i < blocks.length; i++) {
      const block = blocks[i];
      for (let s = 0; s < block.signSpots.length; s++) {
        const spot = block.signSpots[s];
        const check = this._isClearOfWorld(spot.x, spot.z, 1.35, corridors, lots, occupiedTrees);
        if (!check.ok) {
          throw new Error(`Placa do quarteirão ${spot.id} em (${spot.x}, ${spot.z}) colide com ${check.reason}`);
        }
        const sign = BlockInformationSign.build(this.engine, this.materials, block, spot);
        this.blockSigns.push(sign);

        if (this.hierarchy) {
          const signageRoot = this.hierarchy.getOrCreate(this.hierarchy.village(), 'UrbanSignage', 'signage_group');
          this.hierarchy.getOrCreate(signageRoot, sign.id, 'block_sign', {
            blockId: block.blockId,
            worldPosition: sign.worldPosition
          });
        }
      }
    }

    this.built = true;
    return this.getSummary();
  }

  getSummary() {
    return {
      totalResidences: this.registry.residences.length,
      totalBlocks: this.registry.blocks.length,
      houseMarkersBuilt: this.houseMarkers.length,
      blockSignsBuilt: this.blockSigns.length
    };
  }
}
