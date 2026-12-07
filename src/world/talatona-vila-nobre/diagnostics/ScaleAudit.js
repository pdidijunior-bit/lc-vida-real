import { WORLD_CONFIG } from '../WorldConfig.js';
import { RoadZones } from '../roads/RoadZones.js';

export const SCALE_REFERENCES = Object.freeze({
  unit: '1 unit = 1 meter',
  residentialDoor: { width: 1.56, doubleWidth: 2.36, portalWidth: 3.60, height: 2.74, portalHeight: 3.40 },
  residentialFloor: { height: 3.60, groundHeight: 4.10 },
  garageDoor: { width: 6.40, height: 2.85 },
  parkingSpace: { width: 2.80, depth: 5.20 },
  passengerVehicle: { length: 4.65, width: 1.90, height: 1.55 },
  sidewalkHeight: { min: 0.12, max: 0.20 },
  streetLight: { height: 8.80 },
  hospitalFloor: { height: 4.20 }
});

export class ScaleAudit {
  static run(scene) {
    const issues = [];
    const measurements = {
      unit: WORLD_CONFIG.units,
      villaFootprint: { width: WORLD_CONFIG.villa.width, depth: WORLD_CONFIG.villa.depth, height: WORLD_CONFIG.villa.height },
      lotFootprint: { width: WORLD_CONFIG.lot.width, depth: WORLD_CONFIG.lot.depth },
      villaFloors: { ground: WORLD_CONFIG.villa.groundHeight, upper: WORLD_CONFIG.villa.upperHeight },
      garage: { width: WORLD_CONFIG.villa.garageWidth, depth: WORLD_CONFIG.villa.garageDepth },
      roads: {
        mainWidth: WORLD_CONFIG.road.mainWidth,
        secondaryWidth: WORLD_CONFIG.road.secondaryWidth,
        sidewalkTop: WORLD_CONFIG.heights.sidewalkTop,
        curbTop: WORLD_CONFIG.heights.curbTop
      },
      facilities: (scene?.facilities ?? []).map(f => ({
        id: f.id,
        category: f.category,
        dimensions: f.dimensions,
        floors: f.floors
      })),
      camera: scene?.engine?.camera
        ? {
            fovDeg: 44,
            minDistance: scene.engine.camera.minDistance,
            maxDistance: scene.engine.camera.maxDistance,
            currentDistance: Math.round(scene.engine.camera.distance),
            eyeHeight: Number(scene.engine.camera.position[1].toFixed(2))
          }
        : null
    };

    if (WORLD_CONFIG.heights.sidewalkTop < 0.10 || WORLD_CONFIG.heights.sidewalkTop > 0.24) {
      issues.push(`Altura de passeio fora do padrão realista: ${WORLD_CONFIG.heights.sidewalkTop}m`);
    }
    if (WORLD_CONFIG.villa.garageWidth < 5.0 || WORLD_CONFIG.villa.garageDepth < 5.8) {
      issues.push('Garagem residencial subdimensionada para veículos familiares');
    }
    for (const f of scene?.facilities ?? []) {
      if (f.type === 'hospital' && f.dimensions.width < 75) {
        issues.push(`Hospital ${f.id} subdimensionado (${f.dimensions.width}m)`);
      }
      if (f.category === 'supermarket' && f.dimensions.width < 70) {
        issues.push(`Supermercado ${f.id} subdimensionado (${f.dimensions.width}m)`);
      }
    }

    const avgLotSpacingX = WORLD_CONFIG.lot.width;
    const minRoadWidth = Math.min(...WORLD_CONFIG.road.zRoads.map(z => RoadZones.widthOfZ(z)));
    measurements.proportions = {
      lotToVillaAreaRatio: Number(((WORLD_CONFIG.lot.width * WORLD_CONFIG.lot.depth) / (WORLD_CONFIG.villa.width * WORLD_CONFIG.villa.depth)).toFixed(2)),
      streetToSidewalkRatio: Number((minRoadWidth / WORLD_CONFIG.road.secondarySidewalk).toFixed(2)),
      lotSpacingX: avgLotSpacingX
    };

    return {
      ok: issues.length === 0,
      issues,
      references: SCALE_REFERENCES,
      measurements
    };
  }
}
