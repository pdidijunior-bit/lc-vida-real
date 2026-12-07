import { FacilityBuilder } from '../planning/BuildingPlacement.js';

export class HospitalComplex {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  buildTalatonaHospital(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;
    // Paved civic apron across parcel front, flanking central corridors, & emergency driveway (0.074 sits cleanly between 0.060 paving and 0.088 parking)
    b.box([0, 0.03, -62], [244, 0.06, 62], m.paving);
    b.box([0, 0.03, 56], [244, 0.06, 62], m.paving);
    b.box([36.5, 0.03, -3], [171, 0.06, 56], m.paving); // Seamless central plaza/east apron X:[-49,+122], Z:[-31,+25] (zero overlap with [-103,-49] ER asphalt)
    b.box([-112.5, 0.03, -3], [19, 0.06, 56], m.paving); // Outer west border apron X:[-122,-103], Z:[-31,+25]
    b.box([-76, 0.037, 0], [54, 0.074, 178], m.asphalt); // Dedicated East/Side Emergency Ambulance Loop (in local -X when rotY=PI)

    // 1. Plinth & Accessibility Ramps (Center block shifted slightly back z = +2)
    b.box([10, 0.25, 2], [96, 0.50, 52], m.concrete);
    b.walkableBox(10, 2, 96, 52, 0.50, 'plinth');
    b.box([10, 0.515, -20.5], [32, 0.03, 7], m.paving);
    b.stepsX(10, -32, -24, 16, 0.06, 0.50, 4);
    b.accessibilityRamp(-10, -28, 3.6, 8.0, 0.50, -1, 0.06);
    b.accessibilityRamp(30, -28, 3.6, 8.0, 0.50, -1, 0.06);

    // 2. Main 4-Floor Central Clinical Spine (X: [-36, +56], Z: [-16, +14], Y: [0.5, 17.5])
    const xL = -36, xR = 56, zF = -16, zB = 14;
    const wt = 0.42;

    // Floor slabs & structural perimeter columns
    for (const fy of [0.5, 4.7, 8.9, 13.1, 17.3]) {
      b.box([10, fy, -1], [93, 0.38, 31], m.concrete);
    }
    for (let cx = xL + 0.5; cx <= xR - 0.5; cx += 11.5) {
      b.box([cx, 8.9, zF + 0.3], [0.65, 16.8, 0.65], m.concrete);
      b.box([cx, 8.9, zB - 0.3], [0.65, 16.8, 0.65], m.concrete);
    }

    // Double-height Glazed Reception Entrance on front ground floor (X: [-2, +22])
    const groundFrontOps = [
      { x0: -32, x1: -20, y0: 1.3, y1: 3.9 },
      { x0: -16, x1: -6, y0: 1.3, y1: 3.9 },
      { x0: -2, x1: 22, y0: 0.5, y1: 8.5 }, // Double-height atrium opening!
      { x0: 26, x1: 38, y0: 1.3, y1: 3.9 },
      { x0: 42, x1: 52, y0: 1.3, y1: 3.9 }
    ];
    b.segmentedWallX(xL, xR, 0.5, 4.7, zF + wt / 2, wt, m.white, groundFrontOps);
    b.windowX(-26, 1.3, 3.9, zF + wt / 2, 12);
    b.windowX(-11, 1.3, 3.9, zF + wt / 2, 10);
    b.windowX(32, 1.3, 3.9, zF + wt / 2, 12);
    b.windowX(47, 1.3, 3.9, zF + wt / 2, 10);

    // Atrium Doors & Upper Atrium Curtain Wall
    b.automaticDoorsX(10, 0.5, 4.3, zF + wt / 2, 7.6, m.hospitalBlue);
    b.windowX(2, 0.9, 4.3, zF + wt / 2, 7.0);
    b.windowX(18, 0.9, 4.3, zF + wt / 2, 7.0);
    b.windowX(10, 4.9, 8.4, zF + wt / 2, 23.0);

    // Floor 2..4 Segmented Facades (Floor 2 skips atrium [ -2, +22 ] cleanly)
    b.segmentedWallX(xL, -2, 4.7, 8.9, zF + wt / 2, wt, m.white, [
      { x0: -32, x1: -20, y0: 5.6, y1: 8.1 },
      { x0: -16, x1: -5, y0: 5.6, y1: 8.1 }
    ]);
    b.segmentedWallX(22, xR, 4.7, 8.9, zF + wt / 2, wt, m.white, [
      { x0: 26, x1: 38, y0: 5.6, y1: 8.1 },
      { x0: 42, x1: 52, y0: 5.6, y1: 8.1 }
    ]);
    b.windowX(-26, 5.6, 8.1, zF + wt / 2, 12);
    b.windowX(-10.5, 5.6, 8.1, zF + wt / 2, 11);
    b.windowX(32, 5.6, 8.1, zF + wt / 2, 12);
    b.windowX(47, 5.6, 8.1, zF + wt / 2, 10);

    for (const [fy0, fy1] of [[8.9, 13.1], [13.1, 17.3]]) {
      const wy0 = fy0 + 0.9, wy1 = fy1 - 0.8;
      const ops = [
        { x0: -32, x1: -18, y0: wy0, y1: wy1 },
        { x0: -13, x1: 3, y0: wy0, y1: wy1 },
        { x0: 17, x1: 33, y0: wy0, y1: wy1 },
        { x0: 38, x1: 52, y0: wy0, y1: wy1 }
      ];
      b.segmentedWallX(xL, xR, fy0, fy1, zF + wt / 2, wt, m.white, ops);
      for (const op of ops) {
        b.windowX((op.x0 + op.x1) / 2, wy0, wy1, zF + wt / 2, op.x1 - op.x0);
      }
    }

    // Rear wall with recessed clinic windows across 4 floors
    for (const [fy0, fy1] of [[0.5, 4.7], [4.7, 8.9], [8.9, 13.1], [13.1, 17.3]]) {
      const wy0 = fy0 + 0.95, wy1 = fy1 - 0.85;
      const ops = [
        { x0: -30, x1: -14, y0: wy0, y1: wy1 },
        { x0: -6, x1: 12, y0: wy0, y1: wy1 },
        { x0: 20, x1: 36, y0: wy0, y1: wy1 },
        { x0: 42, x1: 52, y0: wy0, y1: wy1 }
      ];
      b.segmentedWallX(xL, xR, fy0, fy1, zB - wt / 2, wt, m.concrete, ops);
      for (const op of ops) {
        b.windowX((op.x0 + op.x1) / 2, wy0, wy1, zB - wt / 2, op.x1 - op.x0);
      }
    }

    // Side walls (West & East)
    for (const [fy0, fy1] of [[0.5, 4.7], [4.7, 8.9], [8.9, 13.1], [13.1, 17.3]]) {
      const wy0 = fy0 + 1.0, wy1 = fy1 - 0.8;
      b.segmentedWallZ(zF + wt, zB - wt, fy0, fy1, xL + wt / 2, wt, m.white, [{ z0: -8, z1: 6, y0: wy0, y1: wy1 }]);
      b.windowZ(xL + wt / 2, wy0, wy1, -1, 14);
      b.segmentedWallZ(zF + wt, zB - wt, fy0, fy1, xR - wt / 2, wt, m.white, [{ z0: -8, z1: 6, y0: wy0, y1: wy1 }]);
      b.windowZ(xR - wt / 2, wy0, wy1, -1, 14);
    }

    // 3. Dedicated Front Emergency Wing & Covered Ambulance Canopy (Local X: [-62, -36], Z: [-22, +10])
    b.box([-49, 0.25, -4], [26, 0.50, 32], m.concrete);
    b.walkableBox(-49, -4, 26, 32, 0.50, 'plinth');
    b.box([-49, 5.2, -4], [26, 0.40, 32], m.concrete);
    b.segmentedWallX(-62, -36, 0.5, 5.0, -20, wt, m.hospitalBlue, [
      { x0: -56, x1: -44, y0: 0.5, y1: 4.3 }
    ]);
    b.automaticDoorsX(-50, 0.5, 4.3, -20, 12, m.aluminum);
    b.wallX(-62, -36, 0.5, 5.0, 12, wt, m.white);
    b.wallZ(-20, 12, 0.5, 5.0, -61.8, wt, m.white);
    // Ambulance Bay Canopy projecting out over Emergency Drive (-X)
    b.box([-70, 5.4, -10], [20, 0.45, 20], m.hospitalBlue);
    b.box([-70, 5.68, -10], [18, 0.14, 18], m.white);
    b.cylinder([-78.5, 2.7, -18.5], 0.36, 5.4, 0.36, m.concrete);
    b.cylinder([-78.5, 2.7, -1.5], 0.36, 5.4, 0.36, m.concrete);
    // Illuminated Red Emergency Cross & LED signage strip
    b.box([-70, 6.2, -19.8], [3.6, 0.9, 0.18], m.ledRed, { lod: 'detail' });
    b.box([-70, 6.2, -19.8], [0.9, 3.2, 0.20], m.ledRed, { lod: 'detail' });

    // 4. Monumental Main Entrance Porte-Cochère Canopy & Medical Cross Signage
    b.box([10, 5.4, -22], [28, 0.45, 13], m.hospitalBlue);
    b.box([10, 5.7, -22], [26, 0.18, 11], m.aluminum);
    b.cylinder([-2.5, 2.7, -27.5], 0.38, 5.4, 0.38, m.stainlessSteel);
    b.cylinder([22.5, 2.7, -27.5], 0.38, 5.4, 0.38, m.stainlessSteel);
    // Rooftop Architectural Crown, Cross Sign & Helipad
    b.box([10, 18.2, -1], [93, 1.3, 31], m.concrete);
    b.box([10, 19.0, -15.8], [34, 0.42, 0.36], m.ledBlue, { lod: 'detail' });
    b.box([10, 14.8, -16.1], [2.4, 0.65, 0.22], m.ledBlue, { lod: 'detail' });
    b.box([10, 14.8, -16.1], [0.65, 2.4, 0.22], m.ledBlue, { lod: 'detail' });
    // Helipad on West Roof Deck
    b.cylinder([-18, 19.05, -1], 10.5, 0.35, 10.5, m.darkGrey, { segments: 16 });
    b.box([-20.5, 19.26, -1], [0.9, 0.06, 6.2], m.yellow, { lod: 'detail' });
    b.box([-15.5, 19.26, -1], [0.9, 0.06, 6.2], m.yellow, { lod: 'detail' });
    b.box([-18, 19.26, -1], [4.2, 0.06, 0.9], m.yellow, { lod: 'detail' });
    b.rooftopPlant(32, 18.85, 2, 32, 22, true);

    // 5. Rear Administrative & Technical Service Annex (X: [+20, +68], Z: [+14, +34])
    b.box([44, 4.4, 24], [48, 8.8, 20], m.concrete);
    b.windowX(44, 1.4, 3.8, 34.1, 18);
    b.windowX(44, 5.5, 7.9, 34.1, 18);
    b.serviceDoorX(26, 0.5, 3.1, 34.0, 2.4, { rotationY: Math.PI });

    // 6. Parking, Gardens, Benches & Bollards
    b.parkingLot(22, -62, 134, 42, { cols: 32, rows: 2, accessibleCount: 6 }); // Front Visitor Parking
    b.parkingLot(-18, 66, 98, 36, { cols: 24, rows: 2, accessibleCount: 2 });  // Rear Staff Parking
    b.planter(-18, -32, 18, 5, true, 10);
    b.planter(38, -32, 18, 5, true, 11);
    b.bench(-14, -27.5, 0);
    b.bench(34, -27.5, 0);
    for (const bx of [-4, 24, -18, 38]) {
      b.plazaLampBollard(bx, -30, m.ledBlue);
    }

    // Colliders
    b.registerLocalCollider('main_spine', [10, 9.5, -1], [46.5, 9.5, 15.5]);
    b.registerLocalCollider('er_wing', [-49, 2.8, -4], [13.5, 2.8, 16]);
    b.registerLocalCollider('admin_annex', [44, 4.4, 24], [24, 4.4, 10]);
    for (const [cx, cz] of [[-78.5, -18.5], [-78.5, -1.5], [-2.5, -27.5], [22.5, -27.5]]) {
      b.registerPropCollider({ kind: 'capsule', x: cx, z: cz, radius: 0.40, yMin: 0, yMax: 5.4, category: 'column', cameraBlocks: false });
    }

    return b.finalizeParcel();
  }

  buildNovaVidaHospital(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    // Ground campus apron (0.074 emergency driveway sits cleanly between 0.060 paving and 0.088 parking)
    b.box([0, 0.03, -64], [284, 0.06, 56], m.paving);
    b.box([0, 0.03, 62], [284, 0.06, 54], m.paving);
    b.box([-37.5, 0.03, -0.5], [209, 0.06, 71], m.paving); // Central campus paving X:[-142,+67], Z:[-36,+35] (avoids [+67,+109] ER asphalt)
    b.box([125.5, 0.03, -0.5], [33, 0.06, 71], m.paving); // Outer east perimeter apron X:[+109,+142], Z:[-36,+35]
    b.box([88, 0.037, 0], [42, 0.074, 178], m.asphalt); // Dedicated Ambulance/Emergency Driveway

    // 1. Central Healing Courtyard Garden between West Clinical Tower & East Outpatient Pavilion
    b.box([0, 0.16, 4], [28, 0.32, 40], m.paving);
    b.walkableBox(0, 4, 28, 40, 0.32, 'plinth');
    b.stepsX(0, -19.5, -16, 12, 0.06, 0.32, 2);
    b.planter(0, 4, 16, 22, true, 22);
    b.bench(-10, -2, Math.PI / 2);
    b.bench(10, 10, -Math.PI / 2);

    // 2. West 5-Story Clinical Tower (Local X: [-56, -18], Z: [-18, +16], H = 22.5m)
    const tx0 = -56, tx1 = -18, tzF = -18, tzB = 16, wt = 0.40;
    b.box([-37, 0.25, -1], [40, 0.50, 36], m.stone);
    b.walkableBox(-37, -1, 40, 36, 0.50, 'plinth');
    b.stepsX(-30, -23.5, -19, 12, 0.06, 0.50, 3);
    for (let f = 0; f < 5; f++) {
      const fy0 = 0.5 + f * 4.3;
      const fy1 = fy0 + 4.3;
      b.box([-37, fy0, -1], [39.5, 0.36, 35.5], m.cream);
      const wy0 = fy0 + 0.9, wy1 = fy1 - 0.75;
      const frontOps = f === 0
        ? [{ x0: -52, x1: -41, y0: wy0, y1: wy1 }, { x0: -38, x1: -22, y0: 0.5, y1: 4.1 }]
        : [{ x0: -52, x1: -39, y0: wy0, y1: wy1 }, { x0: -35, x1: -22, y0: wy0, y1: wy1 }];
      b.segmentedWallX(tx0, tx1, fy0, fy1, tzF + wt / 2, wt, m.cream, frontOps);
      if (f === 0) {
        b.windowX(-46.5, wy0, wy1, tzF + wt / 2, 11);
        b.automaticDoorsX(-30, 0.5, 4.1, tzF + wt / 2, 7.2, m.medicalGreen);
      } else {
        b.windowX(-45.5, wy0, wy1, tzF + wt / 2, 13);
        b.windowX(-28.5, wy0, wy1, tzF + wt / 2, 13);
      }
      const rearOps = [
        { x0: -51, x1: -39, y0: wy0, y1: wy1 },
        { x0: -35, x1: -23, y0: wy0, y1: wy1 }
      ];
      b.segmentedWallX(tx0, tx1, fy0, fy1, tzB - wt / 2, wt, m.cream, rearOps);
      b.windowX(-45, wy0, wy1, tzB - wt / 2, 12);
      b.windowX(-29, wy0, wy1, tzB - wt / 2, 12);
      b.segmentedWallZ(tzF + wt, tzB - wt, fy0, fy1, tx0 + wt / 2, wt, m.cream, [{ z0: -10, z1: 8, y0: wy0, y1: wy1 }]);
      b.windowZ(tx0 + wt / 2, wy0, wy1, -1, 18);
      b.segmentedWallZ(tzF + wt, tzB - wt, fy0, fy1, tx1 - wt / 2, wt, m.cream, [{ z0: -10, z1: 8, y0: wy0, y1: wy1 }]);
      b.windowZ(tx1 - wt / 2, wy0, wy1, -1, 18);
    }
    // Wood architectural brise-soleil fins on tower front
    for (let lx = -53; lx <= -21; lx += 3.2) {
      b.box([lx, 12.0, tzF - 0.25], [0.22, 17.0, 0.55], m.wood, { lod: 'detail' });
    }
    b.box([-37, 22.3, -1], [40, 1.0, 36], m.medicalGreen);
    b.box([-37, 23.0, -1], [14, 0.2, 14], m.darkGrey); // Helipad
    b.box([-37, 23.12, -1], [4.5, 0.06, 0.9], m.yellow, { lod: 'detail' });
    b.box([-37, 23.12, -1], [0.9, 0.06, 4.5], m.yellow, { lod: 'detail' });

    // 3. East 2-Story Diagnostics & Emergency Pavilion (Local X: [+18, +66], Z: [-18, +20], H = 9.4m)
    const ex0 = 18, ex1 = 66;
    b.box([42, 0.25, 1], [50, 0.50, 40], m.stone);
    b.walkableBox(42, 1, 50, 40, 0.50, 'plinth');
    b.stepsX(48, -23.5, -19, 12, 0.06, 0.50, 3);
    for (let f = 0; f < 2; f++) {
      const fy0 = 0.5 + f * 4.4;
      const fy1 = fy0 + 4.4;
      b.box([42, fy0, 1], [49, 0.36, 39], m.white);
      const wy0 = fy0 + 0.9, wy1 = fy1 - 0.7;
      const ops = f === 0
        ? [{ x0: 22, x1: 36, y0: wy0, y1: wy1 }, { x0: 40, x1: 56, y0: 0.5, y1: 4.2 }]
        : [{ x0: 22, x1: 39, y0: wy0, y1: wy1 }, { x0: 44, x1: 62, y0: wy0, y1: wy1 }];
      b.segmentedWallX(ex0, ex1, fy0, fy1, tzF + wt / 2, wt, m.white, ops);
      if (f === 0) {
        b.windowX(29, wy0, wy1, tzF + wt / 2, 14);
        b.automaticDoorsX(48, 0.5, 4.2, tzF + wt / 2, 8.0, m.medicalGreen);
      } else {
        b.windowX(30.5, wy0, wy1, tzF + wt / 2, 17);
        b.windowX(53, wy0, wy1, tzF + wt / 2, 18);
      }
      b.segmentedWallX(ex0, ex1, fy0, fy1, 20 - wt / 2, wt, m.white, [{ x0: 24, x1: 58, y0: wy0, y1: wy1 }]);
      b.windowX(41, wy0, wy1, 20 - wt / 2, 34);
      b.wallZ(tzF + wt, 20 - wt, fy0, fy1, ex0 + wt / 2, wt, m.white);
      b.segmentedWallZ(tzF + wt, 20 - wt, fy0, fy1, ex1 - wt / 2, wt, m.white, [
        { z0: -10, z1: 8, y0: f === 0 ? 0.5 : wy0, y1: f === 0 ? 4.2 : wy1 }
      ]);
      if (f === 0) {
        b.windowZ(ex1 - wt / 2, 0.5, 4.2, -1, 18);
      } else {
        b.windowZ(ex1 - wt / 2, wy0, wy1, -1, 18);
      }
    }
    b.box([42, 9.6, 1], [50, 0.7, 40], m.medicalGreen);
    // Timber & Steel Entrance Pergola Canopy + Ambulance Bay Canopy on East Side (+X)
    b.box([-30, 4.8, -24], [18, 0.4, 12], m.wood);
    b.cylinder([-38, 2.4, -29], 0.34, 4.8, 0.34, m.aluminum);
    b.cylinder([-22, 2.4, -29], 0.34, 4.8, 0.34, m.aluminum);

    b.box([77, 5.1, -1], [22, 0.42, 22], m.medicalGreen);
    b.cylinder([87, 2.55, -11], 0.35, 5.1, 0.35, m.aluminum);
    b.cylinder([87, 2.55, 9], 0.35, 5.1, 0.35, m.aluminum);
    b.box([88, 5.7, -1], [0.22, 0.85, 3.2], m.ledRed, { lod: 'detail' });
    b.box([88, 5.7, -1], [0.22, 3.2, 0.85], m.ledRed, { lod: 'detail' });

    // 4. Elevated Glazed Skybridge connecting Clinical Tower and East Pavilion (X: [-18, +18], Y: [5.0, 9.0], Z: [+4, +12])
    b.box([0, 5.1, 8], [36, 0.42, 8], m.concrete);
    b.box([0, 8.9, 8], [36, 0.42, 8], m.medicalGreen);
    b.windowX(0, 5.3, 8.7, 4.1, 35.5);
    b.windowX(0, 5.3, 8.7, 11.9, 35.5);

    // 5. Rear Inpatient & Service Wing (Local X: [-30, +42], Z: [+20, +42])
    b.box([6, 4.8, 31], [72, 9.0, 22], m.cream);
    b.box([6, 9.5, 31], [73, 0.5, 23], m.concrete);
    b.serviceDoorX(6, 0.5, 3.1, 42.0, 2.6, { rotationY: Math.PI });
    b.rooftopPlant(6, 9.75, 31, 36, 16, true);

    // 6. Front & Rear Parking + Landscaping
    b.parkingLot(-34, -64, 152, 42, { cols: 36, rows: 2, accessibleCount: 6 });
    b.parkingLot(-12, 66, 134, 34, { cols: 30, rows: 2, accessibleCount: 2 });
    b.accessibilityRamp(-21.5, -23, 3.6, 8.0, 0.50, -1, 0.06);
    b.planter(24, -26, 20, 5, true, 24);
    for (const bx of [-42, -18, 22, 54]) {
      b.plazaLampBollard(bx, -29, m.ledGreen);
    }

    // Colliders
    b.registerLocalCollider('clinical_tower', [-37, 11.5, -1], [20, 11.5, 18]);
    b.registerLocalCollider('outpatient_pavilion', [42, 4.8, 1], [25, 4.8, 20]);
    b.registerLocalCollider('rear_ward', [6, 4.8, 31], [36, 4.8, 11]);
    for (const [cx, cz] of [[-38, -29], [-22, -29], [87, -11], [87, 9]]) {
      b.registerPropCollider({ kind: 'capsule', x: cx, z: cz, radius: 0.38, yMin: 0, yMax: 5.1, category: 'column', cameraBlocks: false });
    }

    return b.finalizeParcel();
  }
}
