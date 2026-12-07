import { URBAN_FACILITIES } from './UrbanLayout.js';
import { WORLD_CONFIG } from '../WorldConfig.js';
import { RoadZones } from '../roads/RoadZones.js';

export class SpatialValidation {
  static intersects2D(a, b, margin = 0) {
    return (
      a.minX - margin < b.maxX &&
      a.maxX + margin > b.minX &&
      a.minZ - margin < b.maxZ &&
      a.maxZ + margin > b.minZ
    );
  }

  static validateFacilities({ facilities = URBAN_FACILITIES, lots = [], expansionLots = [], roadCorridors = RoadZones.getRoadCorridors() } = {}) {
    const errors = [];

    // 1. Check facility-to-facility parcel overlap
    for (let i = 0; i < facilities.length; i++) {
      const a = facilities[i];
      for (let j = i + 1; j < facilities.length; j++) {
        const b = facilities[j];
        if (this.intersects2D(a.parcelBounds, b.parcelBounds, 0.5)) {
          errors.push(`Parcela ${a.id} sobrepõe-se a ${b.id}`);
        }
      }

      // 2. Check road & sidewalk clearance
      for (const road of roadCorridors) {
        if (this.intersects2D(a.parcelBounds, road, 0)) {
          errors.push(`Parcela ${a.id} invade corredor rodoviário ${road.id}`);
        }
      }

      // 3. Check clearance against original 400 residential lots
      for (const lot of lots) {
        if (this.intersects2D(a.parcelBounds, lot, 0.5)) {
          errors.push(`Parcela ${a.id} sobrepõe-se ao lote residencial ${lot.lotId}`);
          break;
        }
      }

      // 4. Check clearance against expansion villa lots
      for (const elot of expansionLots) {
        if (this.intersects2D(a.parcelBounds, elot, 0.5)) {
          errors.push(`Parcela ${a.id} sobrepõe-se ao lote de expansão ${elot.lotId}`);
          break;
        }
      }

      // 5. Check clearance from East High-Voltage Power Corridor
      if (a.parcelBounds.maxX > WORLD_CONFIG.powerCorridor.x - 40) {
        errors.push(`Parcela ${a.id} demasiado próxima do corredor de alta tensão`);
      }
    }

    // 6. Check expansion villa lots against original lots, roads, and each other
    for (let i = 0; i < expansionLots.length; i++) {
      const a = expansionLots[i];
      for (let j = i + 1; j < expansionLots.length; j++) {
        if (this.intersects2D(a, expansionLots[j], 0)) {
          errors.push(`Lote expansão ${a.lotId} sobrepõe-se a ${expansionLots[j].lotId}`);
        }
      }
      for (const road of roadCorridors) {
        if (this.intersects2D(a, road, 0)) {
          errors.push(`Lote expansão ${a.lotId} invade corredor rodoviário ${road.id}`);
          break;
        }
      }
      for (const lot of lots) {
        if (this.intersects2D(a, lot, 0)) {
          errors.push(`Lote expansão ${a.lotId} sobrepõe-se a ${lot.lotId}`);
          break;
        }
      }
    }

    return {
      ok: errors.length === 0,
      errors,
      facilityCount: facilities.length,
      expansionLotCount: expansionLots.length
    };
  }
}
