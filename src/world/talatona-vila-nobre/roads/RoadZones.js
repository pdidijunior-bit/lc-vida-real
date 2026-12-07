import { WORLD_CONFIG } from '../WorldConfig.js';

export class RoadZones {
  static widthOfX(x) {
    return WORLD_CONFIG.road.mainX.includes(x)
      ? WORLD_CONFIG.road.mainWidth
      : WORLD_CONFIG.road.secondaryWidth;
  }

  static widthOfZ(z) {
    return WORLD_CONFIG.road.mainZ.includes(z)
      ? WORLD_CONFIG.road.mainWidth
      : WORLD_CONFIG.road.secondaryWidth;
  }

  static sidewalkOfX(x) {
    return WORLD_CONFIG.road.mainX.includes(x)
      ? WORLD_CONFIG.road.mainSidewalk
      : WORLD_CONFIG.road.secondarySidewalk;
  }

  static sidewalkOfZ(z) {
    return WORLD_CONFIG.road.mainZ.includes(z)
      ? WORLD_CONFIG.road.mainSidewalk
      : WORLD_CONFIG.road.secondarySidewalk;
  }

  static getRoadCorridors() {
    const corridors = [];
    const minX = WORLD_CONFIG.road.xRoads[0] - 28;
    const maxX = WORLD_CONFIG.road.xRoads[WORLD_CONFIG.road.xRoads.length - 1] + 28;
    const minZ = WORLD_CONFIG.road.zRoads[0] - 28;
    const maxZ = WORLD_CONFIG.road.zRoads[WORLD_CONFIG.road.zRoads.length - 1] + 28;

    for (const x of WORLD_CONFIG.road.xRoads) {
      const roadW = RoadZones.widthOfX(x);
      const sw = RoadZones.sidewalkOfX(x);
      const totalHalf = roadW / 2 + sw + 0.5;
      corridors.push({
        id: `road_x_${x}`,
        axis: 'NS',
        center: x,
        roadHalf: roadW / 2,
        totalHalf,
        isMain: roadW >= 30,
        minX: x - totalHalf,
        maxX: x + totalHalf,
        minZ,
        maxZ
      });
    }

    for (const z of WORLD_CONFIG.road.zRoads) {
      const roadW = RoadZones.widthOfZ(z);
      const sw = RoadZones.sidewalkOfZ(z);
      const totalHalf = roadW / 2 + sw + 0.5;
      corridors.push({
        id: `road_z_${z}`,
        axis: 'EW',
        center: z,
        roadHalf: roadW / 2,
        totalHalf,
        isMain: roadW >= 30,
        minX,
        maxX,
        minZ: z - totalHalf,
        maxZ: z + totalHalf
      });
    }

    return corridors;
  }
}
