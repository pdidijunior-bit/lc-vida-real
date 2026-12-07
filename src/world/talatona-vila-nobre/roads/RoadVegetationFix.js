import { RoadZones } from './RoadZones.js';
import { WORLD_CONFIG } from '../WorldConfig.js';

export class ExclusionZone {
  constructor(id, type, minX, maxX, minZ, maxZ, options = {}) {
    this.id = id;
    this.type = type;
    this.minX = minX;
    this.maxX = maxX;
    this.minZ = minZ;
    this.maxZ = maxZ;
    this.allowMedian = Boolean(options.allowMedian);
  }

  contains(x, z, radius = 0) {
    return (
      x + radius > this.minX &&
      x - radius < this.maxX &&
      z + radius > this.minZ &&
      z - radius < this.maxZ
    );
  }
}

export class RoadVegetationFix {
  constructor() {
    this.zones = [];
  }

  addRect(id, type, minX, maxX, minZ, maxZ, options = {}) {
    this.zones.push(new ExclusionZone(id, type, minX, maxX, minZ, maxZ, options));
  }

  buildFromWorld({ lots = [], facilities = [] } = {}) {
    this.zones.length = 0;

    // 1. Road carriageways, sidewalks, and intersections
    const corridors = RoadZones.getRoadCorridors();
    for (const c of corridors) {
      this.addRect(c.id, 'road', c.minX, c.maxX, c.minZ, c.maxZ);
    }

    // 2. Residential lots: exclude building footprint, driveway, pedestrian path, and walls
    for (const lot of lots) {
      if (lot.exclusionBoxes) {
        for (let i = 0; i < lot.exclusionBoxes.length; i++) {
          const b = lot.exclusionBoxes[i];
          this.addRect(`${lot.lotId}_excl_${i}`, b.type ?? 'paving', b.minX, b.maxX, b.minZ, b.maxZ);
        }
        continue;
      }

      // Main house footprint
      this.addRect(
        `${lot.villaId}_house`,
        'building',
        lot.houseMinX - 0.8,
        lot.houseMaxX + 0.8,
        lot.houseMinZ - 2.6,
        lot.houseMaxZ + 2.8
      );

      // Driveway & pedestrian walk on front side
      const frontSign = lot.side === -1 ? -1 : 1;
      const driveCx = lot.cx + (lot.side === -1 ? 9.1 : -9.1);
      const pathCx = lot.cx + (lot.side === -1 ? -4.4 : 4.4);
      const zA = lot.cz + frontSign * 12.0;
      const zB = lot.cz + frontSign * 24.2;
      const dMinZ = Math.min(zA, zB);
      const dMaxZ = Math.max(zA, zB);

      this.addRect(`${lot.lotId}_driveway`, 'paving', driveCx - 4.4, driveCx + 4.4, dMinZ, dMaxZ);
      this.addRect(`${lot.lotId}_walk`, 'paving', pathCx - 2.0, pathCx + 2.0, dMinZ, dMaxZ);

      // Perimeter walls (exclude 0.8m buffer around lot boundary)
      this.addRect(`${lot.lotId}_wallL`, 'wall', lot.minX - 0.6, lot.minX + 0.8, lot.minZ, lot.maxZ);
      this.addRect(`${lot.lotId}_wallR`, 'wall', lot.maxX - 0.8, lot.maxX + 0.6, lot.minZ, lot.maxZ);
      this.addRect(`${lot.lotId}_wallF`, 'wall', lot.minX, lot.maxX, lot.minZ - 0.6, lot.minZ + 0.8);
      this.addRect(`${lot.lotId}_wallB`, 'wall', lot.minX, lot.maxX, lot.maxZ - 0.8, lot.maxZ + 0.6);
    }

    // 3. Institutional & commercial facilities (buildings, parking lots, emergency aprons, plazas)
    for (const fac of facilities) {
      if (fac.exclusionBoxes) {
        for (let i = 0; i < fac.exclusionBoxes.length; i++) {
          const b = fac.exclusionBoxes[i];
          this.addRect(`${fac.id}_excl_${i}`, b.type ?? 'facility', b.minX, b.maxX, b.minZ, b.maxZ);
        }
      } else if (fac.bounds) {
        this.addRect(`${fac.id}_parcel`, 'facility', fac.bounds.minX, fac.bounds.maxX, fac.bounds.minZ, fac.bounds.maxZ);
      }
    }

    // 4. East power corridor substation & tower pads
    const sub = WORLD_CONFIG.powerCorridor.substation;
    this.addRect('substation_pad', 'infrastructure', sub.x - sub.halfW - 2, sub.x + sub.halfW + 2, sub.z - sub.halfD - 2, sub.z + sub.halfD + 2);
    for (const tz of WORLD_CONFIG.powerCorridor.towerZ) {
      this.addRect(`tower_${tz}`, 'infrastructure', WORLD_CONFIG.powerCorridor.x - 5, WORLD_CONFIG.powerCorridor.x + 5, tz - 5, tz + 5);
    }

    return this;
  }

  isVegetationAllowed(x, z, radius = 0.5, { allowRoadMedians = false, ignoreLots = false } = {}) {
    const b = WORLD_CONFIG.worldBounds;
    if (x - radius < b.minX + 8 || x + radius > b.maxX - 8) return false;
    if (z - radius < b.minZ + 8 || z + radius > b.maxZ - 8) return false;

    if (allowRoadMedians) {
      // Allow strictly along central median strip away from cross intersections
      const onMainX = WORLD_CONFIG.road.mainX.some(rx => Math.abs(x - rx) < 1.1) &&
        !WORLD_CONFIG.road.zRoads.some(rz => Math.abs(z - rz) < 28);
      const onMainZ = WORLD_CONFIG.road.mainZ.some(rz => Math.abs(z - rz) < 1.1) &&
        !WORLD_CONFIG.road.xRoads.some(rx => Math.abs(x - rx) < 28);
      if (onMainX || onMainZ) return true;
    }

    for (let i = 0; i < this.zones.length; i++) {
      const zone = this.zones[i];
      if (ignoreLots && (zone.type === 'wall' || zone.type === 'paving')) continue;
      if (zone.contains(x, z, radius)) return false;
    }

    return true;
  }
}
