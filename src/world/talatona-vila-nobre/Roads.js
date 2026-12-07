import { Math3D } from '../../core/Math3D.js';
import { WORLD_CONFIG } from './WorldConfig.js';
import { RoadZones } from './roads/RoadZones.js';

export class Roads {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.g = engine.geometry;
    this.hierarchy = hierarchy;
    this.xRoads = [...WORLD_CONFIG.road.xRoads];
    this.zRoads = [...WORLD_CONFIG.road.zRoads];
    this.crosswalks = [];
    this.intersections = [];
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

  _intersection({ x, z, roadWidthX, roadWidthZ, hasMedianX, hasMedianZ }) {
    const hwX = roadWidthX / 2;
    const hwZ = roadWidthZ / 2;
    const stripeW = 0.65;
    const stripeLen = 4.0;
    const pitch = 1.45;
    const setback = 2.6;
    const stopSetback = setback + stripeLen / 2 + 1.6;
    const markCenterY = WORLD_CONFIG.heights.roadMarkingTop - 0.012;

    const drawCrosswalkX = (cz, stopZ, dirZ) => {
      const medianHalf = hasMedianX ? WORLD_CONFIG.road.mainMedian / 2 + 0.6 : 0;
      const drawBand = (x0, x1) => {
        const usable = x1 - x0;
        const count = Math.max(2, Math.floor(usable / pitch));
        const totalSpan = (count - 1) * pitch;
        const startX = (x0 + x1) / 2 - totalSpan / 2;
        for (let i = 0; i < count; i++) {
          const sx = startX + i * pitch;
          this._add([sx, markCenterY, cz], [stripeW / 2, 0.012, stripeLen / 2], this.m.roadWhite);
        }
      };
      if (medianHalf > 0) {
        drawBand(x - hwX + 1.2, x - medianHalf);
        drawBand(x + medianHalf, x + hwX - 1.2);
      } else {
        drawBand(x - hwX + 1.2, x + hwX - 1.2);
      }
      const laneOffset = dirZ > 0 ? -(hwX / 2 + medianHalf * 0.4) : hwX / 2 + medianHalf * 0.4;
      const stopW = hwX - medianHalf - 1.0;
      this._add([x + laneOffset, markCenterY, stopZ], [stopW / 2, 0.012, 0.24], this.m.roadWhite);
      this.crosswalks.push({ x, z: cz, orientation: 'X', aligned: true });
    };

    const drawCrosswalkZ = (cx, stopX, dirX) => {
      const medianHalf = hasMedianZ ? WORLD_CONFIG.road.mainMedian / 2 + 0.6 : 0;
      const drawBand = (z0, z1) => {
        const usable = z1 - z0;
        const count = Math.max(2, Math.floor(usable / pitch));
        const totalSpan = (count - 1) * pitch;
        const startZ = (z0 + z1) / 2 - totalSpan / 2;
        for (let i = 0; i < count; i++) {
          const sz = startZ + i * pitch;
          this._add([cx, markCenterY, sz], [stripeLen / 2, 0.012, stripeW / 2], this.m.roadWhite);
        }
      };
      if (medianHalf > 0) {
        drawBand(z - hwZ + 1.2, z - medianHalf);
        drawBand(z + medianHalf, z + hwZ - 1.2);
      } else {
        drawBand(z - hwZ + 1.2, z + hwZ - 1.2);
      }
      const laneOffset = dirX > 0 ? -(hwZ / 2 + medianHalf * 0.4) : hwZ / 2 + medianHalf * 0.4;
      const stopD = hwZ - medianHalf - 1.0;
      this._add([stopX, markCenterY, z + laneOffset], [0.24, 0.012, stopD / 2], this.m.roadWhite);
      this.crosswalks.push({ x: cx, z, orientation: 'Z', aligned: true });
    };

    drawCrosswalkX(z - hwZ - setback, z - hwZ - stopSetback, 1);
    drawCrosswalkX(z + hwZ + setback, z + hwZ + stopSetback, -1);
    drawCrosswalkZ(x - hwX - setback, x - hwX - stopSetback, 1);
    drawCrosswalkZ(x + hwX + setback, x + hwX + stopSetback, -1);

    this.intersections.push({ x, z, roadWidthX, roadWidthZ });
  }

  build() {
    this.crosswalks.length = 0;
    this.intersections.length = 0;

    const minX = this.xRoads[0] - 28;
    const maxX = this.xRoads[this.xRoads.length - 1] + 28;
    const minZ = this.zRoads[0] - 28;
    const maxZ = this.zRoads[this.zRoads.length - 1] + 28;
    const spanX = (maxX - minX) / 2;
    const midX = (minX + maxX) / 2;
    const spanZ = (maxZ - minZ) / 2;
    const midZ = (minZ + maxZ) / 2;

    const asphaltCenterY = WORLD_CONFIG.heights.asphaltTop - 0.15;
    const markCenterY = WORLD_CONFIG.heights.roadMarkingTop - 0.012;
    const swHalfH = 0.07;
    const swCenterY = WORLD_CONFIG.heights.sidewalkTop - swHalfH;
    const curbHalfH = 0.09;
    const curbCenterY = WORLD_CONFIG.heights.curbTop - curbHalfH;

    // 1. North-South Roads (segmented asphalt BETWEEN E-W roads so zero coplanar asphalt overlap occurs!)
    for (const x of this.xRoads) {
      const width = RoadZones.widthOfX(x);
      const hw = width / 2;
      const sw = RoadZones.sidewalkOfX(x);
      const isMain = width >= 30;

      // Outer north/south stub segments beyond outermost E-W roads
      const firstZ = this.zRoads[0] - RoadZones.widthOfZ(this.zRoads[0]) / 2;
      if (firstZ > minZ) {
        this._add([x, asphaltCenterY, (minZ + firstZ) / 2], [hw, 0.15, (firstZ - minZ) / 2], this.m.asphalt);
      }
      const lastZ = this.zRoads[this.zRoads.length - 1] + RoadZones.widthOfZ(this.zRoads[this.zRoads.length - 1]) / 2;
      if (maxZ > lastZ) {
        this._add([x, asphaltCenterY, (lastZ + maxZ) / 2], [hw, 0.15, (maxZ - lastZ) / 2], this.m.asphalt);
      }

      for (let zi = 0; zi < this.zRoads.length - 1; zi++) {
        const z0 = this.zRoads[zi] + RoadZones.widthOfZ(this.zRoads[zi]) / 2;
        const z1 = this.zRoads[zi + 1] - RoadZones.widthOfZ(this.zRoads[zi + 1]) / 2;
        const segMidZ = (z0 + z1) / 2;
        const segHalfZ = (z1 - z0) / 2;

        // Non-overlapping N-S asphalt segment between E-W roads
        this._add([x, asphaltCenterY, segMidZ], [hw, 0.15, segHalfZ], this.m.asphalt);

        for (const side of [-1, 1]) {
          this._add([x + side * (hw + 0.18), curbCenterY, segMidZ], [0.18, curbHalfH, segHalfZ], this.m.curb);
          this._add([x + side * (hw + 0.36 + sw / 2), swCenterY, segMidZ], [sw / 2, swHalfH, segHalfZ], this.m.sidewalk);
          for (let gz = z0 + 18; gz <= z1 - 18; gz += 55) {
            this._add([x + side * (hw - 0.55), markCenterY, gz], [0.35, 0.012, 0.65], this.m.drainGrate, this.g.cube(), 'detail');
          }
        }

        if (isMain) {
          const medHalf = WORLD_CONFIG.road.mainMedian / 2;
          const medSegHalf = Math.max(1, segHalfZ - 7.5);
          this._add([x, curbCenterY, segMidZ], [medHalf, curbHalfH, medSegHalf], this.m.curb);
          this._add([x, WORLD_CONFIG.heights.curbTop + 0.01, segMidZ], [medHalf - 0.25, 0.03, medSegHalf - 0.25], this.m.grass);
          this._add([x - medHalf - 0.22, markCenterY, segMidZ], [0.09, 0.012, medSegHalf], this.m.yellow);
          this._add([x + medHalf + 0.22, markCenterY, segMidZ], [0.09, 0.012, medSegHalf], this.m.yellow);
          for (let dz = z0 + 10; dz <= z1 - 10; dz += 14) {
            this._add([x - hw / 2 - medHalf * 0.45, markCenterY, dz], [0.09, 0.012, 3.2], this.m.roadWhite);
            this._add([x + hw / 2 + medHalf * 0.45, markCenterY, dz], [0.09, 0.012, 3.2], this.m.roadWhite);
          }
        } else {
          for (let dz = z0 + 10; dz <= z1 - 10; dz += 14) {
            this._add([x, markCenterY, dz], [0.10, 0.012, 3.2], this.m.roadWhite);
          }
        }
      }

      if (this.hierarchy) {
        this.hierarchy.registerCollider(
          `road_x_${x}`,
          { x, y: 0, z: midZ },
          { x: hw + sw, y: 0.5, z: spanZ },
          'road',
          ['road', 'allow-contact']
        );
      }
    }

    // 2. East-West Roads (continuous asphalt including intersections -> 100% single-layer asphalt!)
    for (const z of this.zRoads) {
      const width = RoadZones.widthOfZ(z);
      const hw = width / 2;
      const sw = RoadZones.sidewalkOfZ(z);
      const isMain = width >= 30;

      this._add([midX, asphaltCenterY, z], [spanX, 0.15, hw], this.m.asphalt);

      for (let xi = 0; xi < this.xRoads.length - 1; xi++) {
        const x0 = this.xRoads[xi] + RoadZones.widthOfX(this.xRoads[xi]) / 2;
        const x1 = this.xRoads[xi + 1] - RoadZones.widthOfX(this.xRoads[xi + 1]) / 2;
        const segMidX = (x0 + x1) / 2;
        const segHalfX = (x1 - x0) / 2;

        for (const side of [-1, 1]) {
          this._add([segMidX, curbCenterY, z + side * (hw + 0.18)], [segHalfX, curbHalfH, 0.18], this.m.curb);
          this._add([segMidX, swCenterY, z + side * (hw + 0.36 + sw / 2)], [segHalfX, swHalfH, sw / 2], this.m.sidewalk);
          for (let gx = x0 + 35; gx <= x1 - 35; gx += 90) {
            this._add([gx, markCenterY, z + side * (hw - 0.55)], [0.65, 0.012, 0.35], this.m.drainGrate, this.g.cube(), 'detail');
          }
        }

        if (isMain) {
          const medHalf = WORLD_CONFIG.road.mainMedian / 2;
          const medSegHalf = Math.max(1, segHalfX - 7.5);
          this._add([segMidX, curbCenterY, z], [medSegHalf, curbHalfH, medHalf], this.m.curb);
          this._add([segMidX, WORLD_CONFIG.heights.curbTop + 0.01, z], [medSegHalf - 0.25, 0.03, medHalf - 0.25], this.m.grass);
          this._add([segMidX, markCenterY, z - medHalf - 0.22], [medSegHalf, 0.012, 0.09], this.m.yellow);
          this._add([segMidX, markCenterY, z + medHalf + 0.22], [medSegHalf, 0.012, 0.09], this.m.yellow);
          for (let dx = x0 + 12; dx <= x1 - 12; dx += 16) {
            this._add([dx, markCenterY, z - hw / 2 - medHalf * 0.45], [3.2, 0.012, 0.09], this.m.roadWhite);
            this._add([dx, markCenterY, z + hw / 2 + medHalf * 0.45], [3.2, 0.012, 0.09], this.m.roadWhite);
          }
        } else {
          for (let dx = x0 + 12; dx <= x1 - 12; dx += 16) {
            this._add([dx, markCenterY, z], [3.2, 0.012, 0.10], this.m.roadWhite);
          }
          if (z === -160 || z === 160) {
            for (let px = x0 + 48; px <= x1 - 48; px += 55) {
              this._add([px, markCenterY, z - hw + 1.4], [3.2, 0.012, 0.08], this.m.roadWhite);
            }
          }
        }
      }

      if (this.hierarchy) {
        this.hierarchy.registerCollider(
          `road_z_${z}`,
          { x: midX, y: 0, z },
          { x: spanX, y: 0.5, z: hw + sw },
          'road',
          ['road', 'allow-contact']
        );
      }
    }

    // 3. Intersections & Crosswalks
    for (const x of this.xRoads) {
      for (const z of this.zRoads) {
        const wX = RoadZones.widthOfX(x);
        const wZ = RoadZones.widthOfZ(z);
        this._intersection({
          x,
          z,
          roadWidthX: wX,
          roadWidthZ: wZ,
          hasMedianX: wX >= 30,
          hasMedianZ: wZ >= 30
        });
      }
    }
  }
}
