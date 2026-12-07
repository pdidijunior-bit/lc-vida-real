import { Math3D } from '../../core/Math3D.js';
import { WORLD_CONFIG } from './WorldConfig.js';
import { RoadZones } from './roads/RoadZones.js';
import { createRandom } from '../../core/Random.js';

export class Terrain {
  constructor(engine, materials) {
    this.engine = engine;
    this.m = materials;
    this.g = engine.geometry;
    this.parkZones = [];
  }

  _add(pos, scale, material, geometry = this.g.cube(), lod = 'primary') {
    this.engine.addObject({
      geometry,
      model: Math3D.compose(pos, [0, 0, 0], scale),
      material,
      chunk: 'world',
      lod
    });
  }

  build() {
    this.parkZones.length = 0;
    const { minX, maxX, minZ, maxZ } = WORLD_CONFIG.worldBounds;
    const halfW = (maxX - minX) / 2;
    const halfD = (maxZ - minZ) / 2;
    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;

    // Layer 1: Soil base terrain (top surface strictly at Y = -0.08, well below asphalt Y = 0.0)
    const soilTop = WORLD_CONFIG.heights.soilTop;
    this._add([cx, soilTop - 0.50, cz], [halfW, 0.50, halfD], this.m.terrain);

    // Layer 2: Per-block grass lawns strictly bounded INSIDE road corridors (never underneath asphalt!)
    const grassTop = WORLD_CONFIG.heights.grassBaseTop; // -0.03
    const grassHalfH = 0.025;
    const grassCenterY = grassTop - grassHalfH;

    const xRoads = WORLD_CONFIG.road.xRoads;
    const zRoads = WORLD_CONFIG.road.zRoads;

    for (let xi = 0; xi < xRoads.length - 1; xi++) {
      const rx0 = xRoads[xi] + RoadZones.widthOfX(xRoads[xi]) / 2 + RoadZones.sidewalkOfX(xRoads[xi]);
      const rx1 = xRoads[xi + 1] - RoadZones.widthOfX(xRoads[xi + 1]) / 2 - RoadZones.sidewalkOfX(xRoads[xi + 1]);
      const bx = (rx0 + rx1) / 2;
      const bHalfW = (rx1 - rx0) / 2;

      for (let zi = 0; zi < zRoads.length - 1; zi++) {
        const rz0 = zRoads[zi] + RoadZones.widthOfZ(zRoads[zi]) / 2 + RoadZones.sidewalkOfZ(zRoads[zi]);
        const rz1 = zRoads[zi + 1] - RoadZones.widthOfZ(zRoads[zi + 1]) / 2 - RoadZones.sidewalkOfZ(zRoads[zi + 1]);
        const bz = (rz0 + rz1) / 2;
        const bHalfD = (rz1 - rz0) / 2;

        if (bHalfW > 1 && bHalfD > 1) {
          this._add([bx, grassCenterY, bz], [bHalfW, grassHalfH, bHalfD], this.m.grass2);
        }
      }
    }

    // Outer perimeter green belts strictly outside the road grid
    const westEdge = xRoads[0] - RoadZones.widthOfX(xRoads[0]) / 2 - RoadZones.sidewalkOfX(xRoads[0]);
    const eastEdge = xRoads[xRoads.length - 1] + RoadZones.widthOfX(xRoads[xRoads.length - 1]) / 2 + RoadZones.sidewalkOfX(xRoads[xRoads.length - 1]);
    const northEdge = zRoads[0] - RoadZones.widthOfZ(zRoads[0]) / 2 - RoadZones.sidewalkOfZ(zRoads[0]);
    const southEdge = zRoads[zRoads.length - 1] + RoadZones.widthOfZ(zRoads[zRoads.length - 1]) / 2 + RoadZones.sidewalkOfZ(zRoads[zRoads.length - 1]);

    // West boulevard green verge (west of westEdge = -1514, leaving room for west villa expansion)
    this._add([(minX + westEdge) / 2, grassCenterY, 0], [(westEdge - minX) / 2, grassHalfH, halfD - 2], this.m.grass2);
    // North & south outer green buffers
    this._add([0, grassCenterY, (minZ + northEdge) / 2], [1525, grassHalfH, (northEdge - minZ) / 2], this.m.grass);
    this._add([0, grassCenterY, (maxZ + southEdge) / 2], [1525, grassHalfH, (maxZ - southEdge) / 2], this.m.grass);

    // East high-voltage technical corridor gravel/soil strip (east of eastEdge = +1514)
    this._add([WORLD_CONFIG.powerCorridor.x, soilTop + 0.015, 0], [110, 0.025, halfD - 8], this.m.soil);

    // Deterministic outer decorative mounds (strictly outside road corridors)
    const rand = createRandom(WORLD_CONFIG.seed + 11);
    for (let i = 0; i < 16; i++) {
      const mx = -1400 + rand() * 2800;
      const mz = (i % 2 === 0 ? -1 : 1) * (592 + rand() * 22);
      const rx = 20 + rand() * 18;
      const rz = 10 + rand() * 8;
      this._add([mx, 0.01, mz], [rx, 0.06, rz], i % 3 === 0 ? this.m.soil : this.m.grass2, this.g.cylinder(12), 'detail');
    }

    // Two dedicated landscaped community park plazas in the north/south outer belts
    for (const px of [-900, 900]) {
      for (const pz of [-606, 606]) {
        this._add([px, 0.03, pz], [54, 0.04, 22], this.m.curb);
        this._add([px, 0.05, pz], [52, 0.04, 20], this.m.grass);
        this._add([px, 0.08, pz], [52, 0.02, 2.0], this.m.paving);
        this.parkZones.push({ x: px, z: pz, halfW: 50, halfD: 18 });
      }
    }
  }
}
