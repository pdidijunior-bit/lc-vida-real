import { FacilityBuilder } from '../planning/BuildingPlacement.js';
import { DoorBuilder } from '../architecture/DoorBuilder.js';

export class Churches {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  _buildInteriorNave(b, altarZ = 18, baseY = 0.8) {
    const m = this.m;
    // Porcelain sanctuary floor, central marble aisle & Sanctuary Altar Podium
    b.box([0, baseY + 0.015, 0], [30, 0.03, 44], m.porcelain, { lod: 'medium' });
    b.box([0, baseY + 0.035, 0], [3.8, 0.06, 36], m.terracotta);
    b.box([0, baseY + 0.35, altarZ], [14, 0.70, 9], m.marble);
    b.box([0, baseY + 1.25, altarZ - 1.5], [4.2, 1.1, 1.8], m.marble);
    // Illuminated Cross behind Altar
    b.box([0, baseY + 5.2, altarZ + 3.2], [0.45, 5.2, 0.35], m.gold);
    b.box([0, baseY + 6.2, altarZ + 3.2], [2.8, 0.45, 0.35], m.gold);
    b.box([0, baseY + 4.8, altarZ + 3.6], [8.5, 4.2, 0.2], m.ledWarm, { lod: 'detail' });
    // Two rows of congregation treated-wood pews
    for (let pz = -10; pz <= 8; pz += 3.0) {
      b.box([-6.2, baseY + 0.55, pz], [6.4, 0.9, 0.75], m.treatedWood, { lod: 'detail' });
      b.box([6.2, baseY + 0.55, pz], [6.4, 0.9, 0.75], m.treatedWood, { lod: 'detail' });
    }
  }

  // Church 01: Igreja Luz de Talatona (Contemporary Architecture)
  buildContemporary(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    // Parcel local X: [-100, +100], Z: [-96, +96]
    b.box([0, 0.03, -64], [186, 0.06, 56], m.paving);
    b.box([0, 0.40, 2], [44, 0.80, 56], m.stone);
    b.walkableBox(0, 2, 44, 56, 0.80, 'plinth');
    b.stepsX(0, -33, -25.5, 22, 0, 0.80, 5);
    b.accessibilityRamp(-16, -29, 3.6, 8.0, 0.80, -1);

    const xL = -19, xR = 19, zF = -25, zB = 27, wt = 0.44;
    // Tall monumental front facade with giant glazed stained-glass gable & large timber portal doors
    b.segmentedWallX(xL, xR, 0.8, 15.2, zF + wt / 2, wt, m.white, [
      { x0: -14, x1: -8, y0: 2.2, y1: 12.6 },
      { x0: -5.5, x1: 5.5, y0: 0.8, y1: 13.8 },
      { x0: 8, x1: 14, y0: 2.2, y1: 12.6 }
    ]);
    // Stained-glass mosaic windows (vitral) on front & monumental timber doors
    b.windowX(-11, 2.2, 7.2, zF + wt / 2, 6, { glassMaterial: m.vitralBlue, frameMaterial: m.darkGrey });
    b.windowX(-11, 7.5, 12.6, zF + wt / 2, 6, { glassMaterial: m.vitralAmber, frameMaterial: m.darkGrey });
    b.windowX(11, 2.2, 7.2, zF + wt / 2, 6, { glassMaterial: m.vitralRuby, frameMaterial: m.darkGrey });
    b.windowX(11, 7.5, 12.6, zF + wt / 2, 6, { glassMaterial: m.vitralAmber, frameMaterial: m.darkGrey });
    // Grand Sanctuary Portal Doors with marble frame, treated-wood double leaves, gold hardware & flanking sidelights
    b.windowX(-4.3, 0.8, 6.8, zF + wt / 2, 2.4, { glassMaterial: m.vitralBlue, frameMaterial: m.gold });
    b.windowX(4.3, 0.8, 6.8, zF + wt / 2, 2.4, { glassMaterial: m.vitralBlue, frameMaterial: m.gold });
    DoorBuilder.buildDoor(b, {
      type: 'institutional_door',
      cx: 0,
      y0: 0.8,
      y1: 6.8,
      z: zF + wt / 2,
      width: 6.2,
      thickness: wt,
      materials: m,
      geometry: this.engine.geometry,
      frameMaterial: m.marble,
      leafMaterial: m.treatedWood,
      hardwareMaterial: m.gold,
      doubleLeaf: true
    });
    b.windowX(0, 7.0, 13.8, zF + wt / 2, 11, { glassMaterial: m.vitralAmber, frameMaterial: m.aluminum });

    // Side Nave Walls with tall alternating stained-glass vertical lancets
    const sideOps = [
      { z0: -18, z1: -12, y0: 2.2, y1: 12.2 },
      { z0: -6, z1: 0, y0: 2.2, y1: 12.2 },
      { z0: 6, z1: 12, y0: 2.2, y1: 12.2 }
    ];
    b.segmentedWallZ(zF + wt, zB - wt, 0.8, 15.2, xL + wt / 2, wt, m.white, sideOps);
    b.segmentedWallZ(zF + wt, zB - wt, 0.8, 15.2, xR - wt / 2, wt, m.white, sideOps);
    const vitrals = [m.vitralAmber, m.vitralBlue, m.vitralRuby];
    for (let i = 0; i < sideOps.length; i++) {
      const cz = (sideOps[i].z0 + sideOps[i].z1) / 2;
      b.windowZ(xL + wt / 2, 2.2, 12.2, cz, 6, { glassMaterial: vitrals[i % 3], frameMaterial: m.darkGrey });
      b.windowZ(xR - wt / 2, 2.2, 12.2, cz, 6, { glassMaterial: vitrals[(i + 1) % 3], frameMaterial: m.darkGrey });
    }
    b.wallX(xL, xR, 0.8, 15.2, zB - wt / 2, wt, m.white);

    // Sweeping Contemporary Cantilevered Wing Roof Blades
    b.box([-9.5, 16.0, 1], [22, 0.65, 58], m.graphite, { rotation: [0, 0, -0.14] });
    b.box([9.5, 16.0, 1], [22, 0.65, 58], m.graphite, { rotation: [0, 0, 0.14] });
    b.box([0, 17.6, 1], [3.6, 1.4, 58], m.wood);

    // Sculptural Vertical Bell Spire Tower on Left Front (X = -22, Z = -22, H = 26m)
    b.box([-22, 13.0, -22], [5.8, 26.0, 5.8], m.white);
    b.box([-22, 14.0, -25.0], [1.4, 18.0, 0.25], m.vitralAmber);
    b.box([-22, 26.8, -22], [0.45, 4.2, 0.45], m.gold);
    b.box([-22, 27.6, -22], [2.4, 0.45, 0.45], m.gold);

    this._buildInteriorNave(b, 20, 0.8);

    // Gardens, Bollards & Parking
    b.parkingLot(-58, -62, 62, 42, { cols: 14, rows: 2, accessibleCount: 2 });
    b.parkingLot(58, -62, 62, 42, { cols: 14, rows: 2, accessibleCount: 2 });
    b.planter(-44, -8, 22, 28, true, 101);
    b.planter(44, -8, 22, 28, true, 102);
    for (const bx of [-12, 12]) {
      b.plazaLampBollard(bx, -35, m.ledWarm);
    }

    b.registerLocalCollider('nave', [0, 8.0, 1], [20, 8.0, 27]);
    b.registerLocalCollider('spire', [-22, 13.0, -22], [3.2, 13.0, 3.2]);
    return b.finalizeParcel();
  }

  // Church 02: Igreja São Lucas da Vila (Classic Modern Architecture)
  buildClassicModern(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    // Parcel local X: [-108, +108], Z: [-98, +98]
    b.box([0, 0.03, -64], [198, 0.06, 56], m.paving);
    b.box([0, 0.45, 2], [40, 0.90, 54], m.stone);
    b.walkableBox(0, 2, 40, 54, 0.90, 'plinth');
    b.stepsX(0, -32, -24.5, 24, 0, 0.90, 5);
    b.accessibilityRamp(17, -28, 3.6, 8.0, 0.90, -1);

    const xL = -17, xR = 17, zF = -20, zB = 26, wt = 0.46;
    // Symmetrical Stone & Cream Nave
    b.segmentedWallX(xL, xR, 0.9, 13.0, zF + wt / 2, wt, m.cream, [
      { x0: -13, x1: -8, y0: 2.6, y1: 10.6 },
      { x0: -4.5, x1: 4.5, y0: 0.9, y1: 7.4 },
      { x0: 8, x1: 13, y0: 2.6, y1: 10.6 }
    ]);
    b.windowX(-10.5, 2.6, 10.6, zF + wt / 2, 5, { glassMaterial: m.vitralBlue, frameMaterial: m.stone });
    b.windowX(10.5, 2.6, 10.6, zF + wt / 2, 5, { glassMaterial: m.vitralBlue, frameMaterial: m.stone });
    // Worked Classical Double Timber Doors + Rose Stained Glass Transom above
    DoorBuilder.buildDoor(b, {
      type: 'institutional_door',
      cx: 0,
      y0: 0.9,
      y1: 7.0,
      z: zF + wt / 2,
      width: 9.0,
      thickness: wt,
      materials: m,
      geometry: this.engine.geometry,
      frameMaterial: m.stone,
      leafMaterial: m.treatedWood,
      hardwareMaterial: m.gold,
      doubleLeaf: true
    });
    b.windowX(0, 7.0, 10.2, zF + wt / 2, 7.6, { glassMaterial: m.vitralAmber, frameMaterial: m.gold });

    // Tall Arched-Proportion Side Windows
    const sideOps = [
      { z0: -14, z1: -9, y0: 2.6, y1: 10.6 },
      { z0: -3, z1: 2, y0: 2.6, y1: 10.6 },
      { z0: 8, z1: 13, y0: 2.6, y1: 10.6 }
    ];
    b.segmentedWallZ(zF + wt, zB - wt, 0.9, 13.0, xL + wt / 2, wt, m.cream, sideOps);
    b.segmentedWallZ(zF + wt, zB - wt, 0.9, 13.0, xR - wt / 2, wt, m.cream, sideOps);
    for (let i = 0; i < sideOps.length; i++) {
      const cz = (sideOps[i].z0 + sideOps[i].z1) / 2;
      b.windowZ(xL + wt / 2, 2.6, 10.6, cz, 5, { glassMaterial: i === 1 ? m.vitralRuby : m.vitralAmber, frameMaterial: m.stone });
      b.windowZ(xR - wt / 2, 2.6, 10.6, cz, 5, { glassMaterial: i === 1 ? m.vitralRuby : m.vitralAmber, frameMaterial: m.stone });
    }
    b.wallX(xL, xR, 0.9, 13.0, zB - wt / 2, wt, m.cream);

    // Classical 6-Column Front Portico & Pitched Terracotta Roof
    for (const px of [-14, -9, -4.5, 4.5, 9, 14]) {
      b.cylinder([px, 6.8, -24.5], 0.46, 11.8, 0.46, m.stone, { segments: 12 });
      b.registerPropCollider({ kind: 'capsule', x: px, z: -24.5, radius: 0.48, yMin: 0.9, yMax: 12.7, category: 'column', cameraBlocks: true });
    }
    b.box([0, 13.0, -22.5], [35, 1.1, 6.5], m.stone);
    // Pitched roof slopes over nave
    b.box([-9.2, 14.8, 3], [19.5, 0.6, 50], m.terracottaRoof, { rotation: [0, 0, 0.28] });
    b.box([9.2, 14.8, 3], [19.5, 0.6, 50], m.terracottaRoof, { rotation: [0, 0, -0.28] });
    b.box([0, 17.5, 3], [2.4, 0.8, 50], m.stone);

    // Symmetrical Central Bell Tower (Torre Sineira, Height 30m!)
    b.box([0, 16.5, -16], [8.8, 12.0, 8.8], m.cream);
    // Open belfry level (Y = 22.5 .. 26.8) with 4 corner stone piers & bronze bell
    for (const sx of [-3.4, 3.4]) {
      for (const sz of [-3.4, 3.4]) {
        b.box([sx, 24.6, -16 + sz], [1.4, 4.2, 1.4], m.stone);
      }
    }
    b.cylinder([0, 24.8, -16], 1.1, 1.8, 1.1, m.gold, { tapered: true, bottomR: 1.1, topR: 0.55, segments: 10 });
    b.box([0, 27.1, -16], [9.4, 0.8, 9.4], m.stone);
    b._addRaw(this.engine.geometry.cone(4), [0, 29.4, -16], [6.2, 2.2, 6.2], m.terracottaRoof, [0, Math.PI / 4, 0]);
    b.box([0, 32.8, -16], [0.38, 3.6, 0.38], m.gold);
    b.box([0, 33.4, -16], [2.0, 0.38, 0.38], m.gold);

    this._buildInteriorNave(b, 19, 0.9);

    // Exterior Courtyard Plaza, Gardens & Parking
    b.parkingLot(-64, -62, 66, 42, { cols: 16, rows: 2, accessibleCount: 2 });
    b.parkingLot(64, -62, 66, 42, { cols: 16, rows: 2, accessibleCount: 2 });
    b.planter(-44, 0, 24, 32, true, 103);
    b.planter(44, 0, 24, 32, true, 104);
    b.bench(-28, -28, Math.PI / 2);
    b.bench(28, -28, -Math.PI / 2);
    for (const bx of [-16, 16]) {
      b.plazaLampBollard(bx, -35, m.ledWarm);
    }

    b.registerLocalCollider('nave', [0, 8.0, 3], [19, 8.0, 25]);
    return b.finalizeParcel();
  }

  buildAll(specs) {
    const out = [];
    for (const spec of specs) {
      if (spec.id === 'church_contemporanea') out.push(this.buildContemporary(spec));
      else if (spec.id === 'church_classica') out.push(this.buildClassicModern(spec));
    }
    return out;
  }
}
