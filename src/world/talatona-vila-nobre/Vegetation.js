import { Math3D } from '../../core/Math3D.js';
import { WORLD_CONFIG } from './WorldConfig.js';
import { createRandom } from '../../core/Random.js';

export class Vegetation {
  constructor(engine, m, hierarchy = null) {
    this.engine = engine;
    this.m = m;
    this.g = engine.geometry;
    this.hierarchy = hierarchy;
    this.occupied = [];
    this.grassPositions = [];
    this.grassTufts = 0;
    this.counts = { palms: 0, trees: 0, shrubs: 0 };
  }

  _add(geometry, p, s, material, rot = [0, 0, 0], lod = 'primary') {
    this.engine.addObject({
      geometry,
      model: Math3D.compose(p, rot, s),
      material,
      chunk: 'world',
      lod
    });
  }

  _clear(x, z, radius, exclusionFix, allowRoadMedians = false) {
    if (exclusionFix && !exclusionFix.isVegetationAllowed(x, z, radius, { allowRoadMedians })) {
      return false;
    }
    if (this.occupied.some(o => Math.hypot(o.x - x, o.z - z) < o.r + radius + 3.0)) {
      return false;
    }
    this.occupied.push({ x, z, r: radius });
    return true;
  }

  _palm(x, z, rand, exclusionFix, allowRoadMedians = false, tall = true) {
    const radius = 2.8;
    if (!this._clear(x, z, radius, exclusionFix, allowRoadMedians)) return false;

    const totalH = tall ? 11.5 + rand() * 3.5 : 8.5 + rand() * 2.5;
    const leanX = (rand() - 0.5) * 0.08;
    const leanZ = (rand() - 0.5) * 0.08;
    const segH = totalH / 3;
    const baseY = allowRoadMedians ? WORLD_CONFIG.heights.curbTop : 0;

    const radii = [
      [0.58, 0.44],
      [0.44, 0.34],
      [0.34, 0.26]
    ];
    let topX = x, topY = baseY, topZ = z;
    for (let s = 0; s < 3; s++) {
      const segLeanX = leanX * (s + 1) * 0.45;
      const segLeanZ = leanZ * (s + 1) * 0.45;
      const midX = topX + Math.sin(segLeanZ) * (segH * 0.5);
      const midY = topY + segH * 0.5;
      const midZ = topZ + Math.sin(segLeanX) * (segH * 0.5);
      this._add(
        this.g.taperedCylinder(10, radii[s][0], radii[s][1], true),
        [midX, midY, midZ],
        [1, segH * 0.52, 1],
        this.m.trunk,
        [segLeanX, 0, -segLeanZ]
      );
      topX += Math.sin(segLeanZ) * segH;
      topY += segH;
      topZ += Math.sin(segLeanX) * segH;
    }

    this._add(this.g.sphere(8, 6), [topX, topY + 0.15, topZ], [0.55, 0.45, 0.55], this.m.darkGreen);

    const frondCount = 9;
    const baseYaw = rand() * Math.PI * 2;
    for (let k = 0; k < frondCount; k++) {
      const yaw = baseYaw + (k * Math.PI * 2) / frondCount + (rand() - 0.5) * 0.18;
      const upperTier = k % 2 === 0;
      const pitch = upperTier ? -0.22 - rand() * 0.12 : 0.08 + rand() * 0.12;
      const length = (tall ? 4.4 : 3.6) + rand() * 0.8;
      this._add(
        this.g.palmFrond(7),
        [topX, topY + (upperTier ? 0.28 : 0.12), topZ],
        [length * 0.45, length * 0.55, length],
        upperTier ? this.m.green : this.m.darkGreen,
        [pitch, yaw, 0]
      );
    }

    this.counts.palms++;
    return true;
  }

  _broadTree(x, z, rand, exclusionFix) {
    const radius = 4.2;
    if (!this._clear(x, z, radius, exclusionFix, false)) return false;

    const trunkH = 3.8 + rand() * 1.6;
    const crownS = 3.2 + rand() * 1.4;
    this._add(this.g.taperedCylinder(9, 0.62, 0.36, true), [x, trunkH / 2, z], [1, trunkH / 2, 1], this.m.trunk);
    this._add(this.g.sphere(10, 7), [x, trunkH + crownS * 0.85, z], [crownS, crownS * 0.85, crownS], this.m.darkGreen);
    this._add(this.g.sphere(9, 6), [x - crownS * 0.42, trunkH + crownS * 0.65, z + crownS * 0.3], [crownS * 0.72, crownS * 0.65, crownS * 0.72], this.m.green);
    this._add(this.g.sphere(9, 6), [x + crownS * 0.38, trunkH + crownS * 0.7, z - crownS * 0.28], [crownS * 0.65, crownS * 0.60, crownS * 0.65], this.m.green);

    this.counts.trees++;
    return true;
  }

  _shrub(x, z, rand, exclusionFix, allowRoadMedians = false) {
    if (!this._clear(x, z, 1.1, exclusionFix, allowRoadMedians)) return false;
    const r = 0.65 + rand() * 0.55;
    const baseY = allowRoadMedians ? WORLD_CONFIG.heights.curbTop : 0;
    this._add(
      this.g.sphere(8, 6),
      [x, baseY + r * 0.65, z],
      [r * 1.35, r * 0.85, r * 1.35],
      rand() > 0.45 ? this.m.shrub : this.m.darkGreen,
      [0, rand() * Math.PI * 2, 0],
      'detail'
    );
    this.counts.shrubs++;
    return true;
  }

  _grassCluster(x, z, rand, exclusionFix, allowRoadMedians = false) {
    if (exclusionFix && !exclusionFix.isVegetationAllowed(x, z, 1.6, { allowRoadMedians })) {
      return false;
    }
    const grassHeight = 0.08 + rand() * 0.14;
    const grassRotation = rand() * Math.PI * 2;
    const spread = 1.4 + rand() * 1.2;
    const mat = rand() > 0.5 ? this.m.grassBlade : this.m.grassBladeWarm;
    this._add(
      this.g.grassTuftCluster(18, WORLD_CONFIG.seed),
      [x, 0.02, z],
      [spread, grassHeight * 4.2, spread],
      mat,
      [0, grassRotation, 0],
      'detail'
    );
    this.grassPositions.push({ x, z, r: spread });
    this.grassTufts++;
    return true;
  }

  build(lots = [], parkZones = [], exclusionFix = null) {
    this.occupied.length = 0;
    this.grassPositions.length = 0;
    this.grassTufts = 0;
    this.counts = { palms: 0, trees: 0, shrubs: 0 };

    const rand = createRandom(WORLD_CONFIG.seed);

    // 1. Main Avenue Median Palms & Shrubs (x = ±300, z = 0)
    for (const mx of WORLD_CONFIG.road.mainX) {
      for (let z = -540; z <= 540; z += 28) {
        if (WORLD_CONFIG.road.zRoads.some(rz => Math.abs(z - rz) < 30)) continue;
        this._palm(mx, z, rand, exclusionFix, true, true);
        if (Math.abs(z) < 525) {
          this._shrub(mx, z + 14, rand, exclusionFix, true);
        }
      }
    }

    for (const mz of WORLD_CONFIG.road.mainZ) {
      for (let x = -1460; x <= 1460; x += 32) {
        if (WORLD_CONFIG.road.xRoads.some(rx => Math.abs(x - rx) < 30)) continue;
        this._palm(x, mz, rand, exclusionFix, true, true);
        this._shrub(x + 16, mz, rand, exclusionFix, true);
      }
    }

    // 2. Community Parks
    for (const park of parkZones) {
      for (const dx of [-38, -16, 16, 38]) {
        for (const dz of [-10, 10]) {
          if (rand() > 0.4) {
            this._broadTree(park.x + dx + (rand() - 0.5) * 3, park.z + dz + (rand() - 0.5) * 2, rand, exclusionFix);
          } else {
            this._palm(park.x + dx, park.z + dz, rand, exclusionFix, false, false);
          }
        }
      }
      for (let g = 0; g < 14; g++) {
        const gx = park.x + (rand() - 0.5) * 90;
        const gz = park.z + (rand() - 0.5) * 28;
        this._grassCluster(gx, gz, rand, exclusionFix);
      }
    }

    // 3. Outer Green Belts Trees (north/south perimeter beyond z = ±560)
    for (let x = -1440; x <= 1440; x += 80) {
      for (const z of [-605, 605]) {
        if (WORLD_CONFIG.road.xRoads.some(rx => Math.abs(x - rx) < 32)) continue;
        if (Math.abs(Math.abs(x) - 900) < 60) continue; // Park zones handled above
        if (rand() > 0.35) {
          this._palm(x + (rand() - 0.5) * 8, z + (rand() - 0.5) * 6, rand, exclusionFix, false, true);
        } else {
          this._broadTree(x, z, rand, exclusionFix);
        }
      }
    }

    // 4. Deterministic Grass Tuft Clusters strictly inside residential lawn zones
    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      if (lot.rotationY === -Math.PI / 2) {
        const lawnX = lot.cx + 17.5;
        for (const oz of [-20, -12, 18, 23]) {
          if (rand() > 0.4) {
            const gx = lawnX + (rand() - 0.5) * 3.5;
            const gz = lot.cz + oz + (rand() - 0.5) * 1.5;
            this._grassCluster(gx, gz, rand, exclusionFix);
          }
        }
        continue;
      }
      const lawnZ = lot.side === -1 ? lot.cz - 17.5 : lot.cz + 17.5;
      for (const ox of [-20, -12, 18, 23]) {
        if (rand() > 0.4) {
          const gx = lot.cx + ox + (rand() - 0.5) * 1.5;
          const gz = lawnZ + (rand() - 0.5) * 3.5;
          this._grassCluster(gx, gz, rand, exclusionFix);
        }
      }
    }
  }
}
