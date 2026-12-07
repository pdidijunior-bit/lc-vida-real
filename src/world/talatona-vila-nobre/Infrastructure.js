import { Math3D } from '../../core/Math3D.js';
import { Material } from '../../core/Material.js';
import { WORLD_CONFIG } from './WorldConfig.js';

export class Infrastructure {
  constructor(engine, m, traffic, hierarchy = null) {
    this.engine = engine;
    this.m = m;
    this.traffic = traffic;
    this.hierarchy = hierarchy;
    this.g = engine.geometry;
    this.powerAssets = 0;
    this.hydrants = 0;
    this.cables = [];
    this.streetLightList = [];
    this.hydrantList = [];
    this.cabinetList = [];
    this.benchList = [];

    // Dedicated mutable material instances per signal phase so NS and EW never share state
    this._phaseMaterials = {
      NS: {
        red: new Material([1, 0.1, 0.08], { emission: [1, 0.08, 0.05], emissiveIntensity: 1.2, name: 'ns-red' }),
        amber: new Material([0.18, 0.12, 0.02], { emission: [0.02, 0.01, 0], emissiveIntensity: 0.05, name: 'ns-amber' }),
        green: new Material([0.03, 0.15, 0.06], { emission: [0, 0.02, 0], emissiveIntensity: 0.05, name: 'ns-green' })
      },
      EW: {
        red: new Material([1, 0.1, 0.08], { emission: [1, 0.08, 0.05], emissiveIntensity: 1.2, name: 'ew-red' }),
        amber: new Material([0.18, 0.12, 0.02], { emission: [0.02, 0.01, 0], emissiveIntensity: 0.05, name: 'ew-amber' }),
        green: new Material([0.03, 0.15, 0.06], { emission: [0, 0.02, 0], emissiveIntensity: 0.05, name: 'ew-green' })
      }
    };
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

  _box(p, s, material, rot = [0, 0, 0], lod = 'primary') {
    this._add(this.g.cube(), p, s, material, rot, lod);
  }

  _addLocal(origin, rotY, geometry, lp, ls, material, lrot = [0, 0, 0], lod = 'primary') {
    const parent = Math3D.compose(origin, [0, rotY, 0], [1, 1, 1]);
    const child = Math3D.compose(lp, lrot, ls);
    this.engine.addObject({
      geometry,
      model: Math3D.multiply(parent, child),
      material,
      chunk: 'world',
      lod
    });
  }

  _signal(x, z, rotY, axis, id) {
    const origin = [x, 0, z];
    const phaseMats = this._phaseMaterials[axis];

    // 1. Base flange + vertical mast + cantilever arm
    this._addLocal(origin, rotY, this.g.cappedCylinder(10), [0, 0.12, 0], [0.42, 0.12, 0.42], this.m.concrete);
    this._addLocal(origin, rotY, this.g.taperedCylinder(10, 0.24, 0.16, true), [0, 3.8, 0], [1, 3.8, 1], this.m.metal);
    this._addLocal(origin, rotY, this.g.cube(), [-1.7, 7.45, 0], [1.85, 0.14, 0.14], this.m.metal);
    this._addLocal(origin, rotY, this.g.cube(), [-3.3, 6.75, 0], [0.10, 0.72, 0.10], this.m.metal);

    // 2. Main traffic light housing box (facing -Z in local frame)
    this._addLocal(origin, rotY, this.g.cube(), [-3.3, 5.45, 0], [0.42, 1.18, 0.28], this.m.signalHousing);

    // 3. Three physically separated compartments (Red top, Amber middle, Green bottom) + hoods + lenses
    const modules = {};
    const specs = [
      ['red', 6.12, phaseMats.red],
      ['amber', 5.45, phaseMats.amber],
      ['green', 4.78, phaseMats.green]
    ];
    for (const [color, y, mat] of specs) {
      // Compartment bezel & visor hood
      this._addLocal(origin, rotY, this.g.cube(), [-3.3, y, -0.26], [0.28, 0.28, 0.08], this.m.black);
      this._addLocal(origin, rotY, this.g.cube(), [-3.3, y + 0.24, -0.38], [0.26, 0.04, 0.16], this.m.signalHousing, [0, 0, 0], 'detail');
      // Light lens
      this._addLocal(origin, rotY, this.g.sphere(10, 8), [-3.3, y, -0.31], [0.20, 0.20, 0.10], mat);
      modules[color] = { color, y, material: mat };
    }

    this.traffic.addSignal({ id, x, z, axis, modules });
  }

  _beamBetween(p1, p2, radius, material) {
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dz = p2.z - p1.z;
    const len = Math.hypot(dx, dy, dz);
    if (len < 0.01) return;
    const yaw = Math.atan2(dx, dz);
    const pitch = -Math.asin(Math.max(-1, Math.min(1, dy / len)));
    this._box(
      [(p1.x + p2.x) / 2, (p1.y + p2.y) / 2, (p1.z + p2.z) / 2],
      [radius, radius, len / 2],
      material,
      [pitch, yaw, 0]
    );
  }

  _tower(x, z) {
    const baseHalf = 3.1;
    const topHalf = 1.0;
    const height = 38;

    // 4 concrete footing pads
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        this._box([x + sx * baseHalf, 0.35, z + sz * baseHalf], [0.75, 0.35, 0.75], this.m.concrete);
      }
    }

    // 4 angled main corner legs + horizontal cross-girders + X diagonals
    const levels = [0.6, 8.5, 16.5, 24.5, 32.0, height];
    const halfAt = y => baseHalf + ((topHalf - baseHalf) * y) / height;

    for (let li = 0; li < levels.length - 1; li++) {
      const y0 = levels[li];
      const y1 = levels[li + 1];
      const h0 = halfAt(y0);
      const h1 = halfAt(y1);

      const corners0 = [
        { x: x - h0, y: y0, z: z - h0 },
        { x: x + h0, y: y0, z: z - h0 },
        { x: x + h0, y: y0, z: z + h0 },
        { x: x - h0, y: y0, z: z + h0 }
      ];
      const corners1 = [
        { x: x - h1, y: y1, z: z - h1 },
        { x: x + h1, y: y1, z: z - h1 },
        { x: x + h1, y: y1, z: z + h1 },
        { x: x - h1, y: y1, z: z + h1 }
      ];

      for (let c = 0; c < 4; c++) {
        const cn = (c + 1) % 4;
        // Main leg
        this._beamBetween(corners0[c], corners1[c], 0.16, this.m.metal);
        // Horizontal girder
        this._beamBetween(corners1[c], corners1[cn], 0.11, this.m.metal);
        // X-bracing diagonal
        this._beamBetween(corners0[c], corners1[cn], 0.07, this.m.metal);
      }
    }

    // Upper and lower steel cross-arms + suspension insulators
    const attachPoints = [];
    for (const [armY, armSpan] of [
      [30.5, 8.2],
      [35.0, 6.4]
    ]) {
      this._box([x, armY, z], [armSpan, 0.22, 0.35], this.m.metal);
      for (const sx of [-1, 1]) {
        const ax = x + sx * (armSpan - 0.6);
        this._beamBetween({ x: x + sx * 1.1, y: armY + 1.8, z }, { x: ax, y: armY, z }, 0.09, this.m.metal);
        this._add(this.g.cappedCylinder(8), [ax, armY - 1.0, z], [0.18, 0.9, 0.18], this.m.glass);
        attachPoints.push({ x: ax, y: armY - 1.9, z });
      }
    }

    // Earth shield peak wire point
    attachPoints.push({ x, y: height, z });
    this.powerAssets++;
    return attachPoints;
  }

  _cableSpan(start, end, sag = 6.5) {
    const geom = this.g.curvedCable(start, end, sag, 14, 0.085);
    this.engine.addObject({
      geometry: geom,
      model: Math3D.identity(),
      material: this.m.black,
      chunk: 'world',
      lod: 'primary'
    });
    this.cables.push({ start, end, sag });
  }

  _substation() {
    const { x, z, halfW, halfD } = WORLD_CONFIG.powerCorridor.substation;
    // Concrete pad
    this._box([x, 0.12, z], [halfW, 0.12, halfD], this.m.concrete);
    // Security perimeter fence posts & rails
    for (const sx of [-1, 1]) {
      for (let fz = z - halfD; fz <= z + halfD; fz += 6.5) {
        this._box([x + sx * halfW, 1.4, fz], [0.12, 1.4, 0.12], this.m.metal);
      }
      this._box([x + sx * halfW, 2.2, z], [0.06, 0.06, halfD], this.m.metal);
      this._box([x + sx * halfW, 1.1, z], [0.06, 0.06, halfD], this.m.metal);
    }
    for (const sz of [-1, 1]) {
      for (let fx = x - halfW; fx <= x + halfW; fx += 6.5) {
        this._box([fx, 1.4, z + sz * halfD], [0.12, 1.4, 0.12], this.m.metal);
      }
      this._box([x, 2.2, z + sz * halfD], [halfW, 0.06, 0.06], this.m.metal);
      this._box([x, 1.1, z + sz * halfD], [halfW, 0.06, 0.06], this.m.metal);
    }

    // Portal gantry facing north toward tower line
    const portalZ = z - halfD + 4;
    for (const sx of [-1, 1]) {
      this._box([x + sx * 12, 6.0, portalZ], [0.35, 6.0, 0.35], this.m.metal);
    }
    this._box([x, 11.6, portalZ], [13.0, 0.32, 0.32], this.m.metal);

    // 3 power transformers + bushings
    for (const dx of [-10, 0, 10]) {
      this._box([x + dx, 2.4, z + 3], [3.2, 2.2, 3.2], this.m.graphite);
      this._box([x + dx, 2.2, z - 0.6], [2.4, 1.7, 0.5], this.m.darkGrey, [0, 0, 0], 'detail');
      for (const bx of [-1.2, 0, 1.2]) {
        this._add(this.g.cappedCylinder(8), [x + dx + bx, 5.2, z + 3], [0.22, 0.7, 0.22], this.m.glass);
      }
    }

    // High-voltage warning sign
    this._box([x - 6, 1.8, z - halfD - 0.2], [1.4, 0.9, 0.08], this.m.yellow, [0, 0, 0], 'detail');

    return [
      { x: x - 7.6, y: 11.4, z: portalZ },
      { x: x + 7.6, y: 11.4, z: portalZ },
      { x: x - 5.8, y: 11.4, z: portalZ },
      { x: x + 5.8, y: 11.4, z: portalZ },
      { x, y: 12.2, z: portalZ }
    ];
  }

  _streetLight(x, z, armDirX = 1) {
    this._add(this.g.taperedCylinder(8, 0.18, 0.10, true), [x, 4.5, z], [1, 4.5, 1], this.m.metal);
    this._box([x + armDirX * 1.1, 8.8, z], [1.2, 0.10, 0.10], this.m.metal);
    this._add(this.g.sphere(8, 6), [x + armDirX * 2.0, 8.65, z], [0.42, 0.22, 0.32], this.m.lamp);
    this.streetLightList.push({
      id: `light_${this.streetLightList.length}`,
      x,
      z,
      radius: 0.22,
      height: 9.0
    });
  }

  _hydrant(x, z) {
    // Detailed fire hydrant: base flange, main body, dome top, nut, twin lateral nozzles
    this._add(this.g.cappedCylinder(8), [x, 0.16, z], [0.26, 0.08, 0.26], this.m.hydrantRed, [0, 0, 0], 'detail');
    this._add(this.g.cappedCylinder(10), [x, 0.56, z], [0.18, 0.36, 0.18], this.m.hydrantRed, [0, 0, 0], 'detail');
    this._add(this.g.sphere(10, 6), [x, 0.92, z], [0.19, 0.12, 0.19], this.m.hydrantRed, [0, 0, 0], 'detail');
    this._box([x, 1.06, z], [0.06, 0.06, 0.06], this.m.metal, [0, 0, 0], 'detail');
    this._box([x, 0.72, z], [0.28, 0.07, 0.07], this.m.metal, [0, 0, 0], 'detail');
    this.hydrants++;
    this.hydrantList.push({
      id: `hydrant_${this.hydrantList.length}`,
      x,
      z,
      radius: 0.28,
      height: 1.12
    });
  }

  _utilityCabinet(x, z) {
    this._box([x, 0.10, z], [0.75, 0.10, 0.55], this.m.concrete, [0, 0, 0], 'detail');
    this._box([x, 0.85, z], [0.65, 0.65, 0.45], this.m.grey, [0, 0, 0], 'detail');
    this.cabinetList.push({
      id: `cabinet_${this.cabinetList.length}`,
      x,
      z,
      halfW: 0.76,
      halfH: 0.76,
      halfD: 0.56
    });
  }

  _bench(x, z, rotY = 0) {
    const o = [x, 0, z];
    this._addLocal(o, rotY, this.g.cube(), [0, 0.48, 0], [1.1, 0.06, 0.28], this.m.wood, [0, 0, 0], 'detail');
    this._addLocal(o, rotY, this.g.cube(), [0, 0.82, 0.24], [1.1, 0.22, 0.05], this.m.wood, [-0.15, 0, 0], 'detail');
    this._addLocal(o, rotY, this.g.cube(), [-0.9, 0.24, 0], [0.08, 0.24, 0.24], this.m.black, [0, 0, 0], 'detail');
    this._addLocal(o, rotY, this.g.cube(), [0.9, 0.24, 0], [0.08, 0.24, 0.24], this.m.black, [0, 0, 0], 'detail');
    this.benchList.push({
      id: `park_bench_${this.benchList.length}`,
      x,
      z,
      rotY,
      halfW: 1.12,
      halfH: 0.52,
      halfD: 0.30
    });
  }

  build(parkZones = []) {
    this.powerAssets = 0;
    this.hydrants = 0;
    this.cables.length = 0;
    this.streetLightList.length = 0;
    this.hydrantList.length = 0;
    this.cabinetList.length = 0;
    this.benchList.length = 0;

    // 1. Complete 3-module Traffic Signals at Avenue Intersections (x in [-300, 300], z in [-320, -160, 0, 160, 320])
    let sigIdx = 0;
    for (const x of WORLD_CONFIG.road.mainX) {
      for (const z of [-320, -160, 0, 160, 320]) {
        const hwX = WORLD_CONFIG.road.mainWidth / 2;
        const hwZ = WORLD_CONFIG.road.mainZ.includes(z) ? WORLD_CONFIG.road.mainWidth / 2 : WORLD_CONFIG.road.secondaryWidth / 2;
        this._signal(x - hwX - 1.8, z - hwZ - 1.8, 0, 'NS', `SIG_${++sigIdx}`);
        this._signal(x + hwX + 1.8, z + hwZ + 1.8, Math.PI, 'NS', `SIG_${++sigIdx}`);
        this._signal(x + hwX + 1.8, z - hwZ - 1.8, -Math.PI / 2, 'EW', `SIG_${++sigIdx}`);
        this._signal(x - hwX - 1.8, z + hwZ + 1.8, Math.PI / 2, 'EW', `SIG_${++sigIdx}`);
      }
    }

    // 2. High-Voltage East Technical Corridor (x = 1640) + Catenary Cables + Substation
    const towerX = WORLD_CONFIG.powerCorridor.x;
    const towerZ = WORLD_CONFIG.powerCorridor.towerZ;
    const towerPoints = towerZ.map(tz => this._tower(towerX, tz));
    for (let i = 0; i < towerPoints.length - 1; i++) {
      for (let p = 0; p < towerPoints[i].length; p++) {
        this._cableSpan(towerPoints[i][p], towerPoints[i + 1][p], p === towerPoints[i].length - 1 ? 4.2 : 6.8);
      }
    }
    const substationAnchors = this._substation();
    const lastTower = towerPoints[towerPoints.length - 1];
    for (let p = 0; p < lastTower.length; p++) {
      this._cableSpan(lastTower[p], substationAnchors[p], 3.2);
    }

    // 3. Avenue & Street Lighting + Fire Hydrants + Utility Cabinets
    for (const rx of WORLD_CONFIG.road.mainX) {
      for (let z = -540; z <= 540; z += 56) {
        if (WORLD_CONFIG.road.zRoads.some(rz => Math.abs(z - rz) < 26)) continue;
        this._streetLight(rx - 17.5, z, 1);
        this._streetLight(rx + 17.5, z, -1);
      }
      for (let z = -460; z <= 460; z += 160) {
        this._hydrant(rx + 18.2, z + 38);
        this._utilityCabinet(rx - 19.2, z + 45);
      }
    }

    for (const rz of WORLD_CONFIG.road.zRoads) {
      const offset = WORLD_CONFIG.road.mainZ.includes(rz) ? 17.5 : 11.5;
      for (let x = -1460; x <= 1460; x += 80) {
        if (WORLD_CONFIG.road.xRoads.some(rx => Math.abs(x - rx) < 28)) continue;
        this._streetLight(x, rz - offset, 0);
        if (Math.abs(x) % 240 < 80) {
          this._hydrant(x + 12, rz + offset + 0.8);
        }
      }
    }

    // 4. Community Park Benches
    for (const park of parkZones) {
      this._bench(park.x - 14, park.z - 4, 0);
      this._bench(park.x + 14, park.z + 4, Math.PI);
    }
  }
}
