import { FacilityBuilder } from '../planning/BuildingPlacement.js';

export class PrivateClinics {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  // Clinic 01: Clínica Privada Horizonte (Cantilevered white & hospitalBlue modern 2-story)
  buildHorizonte(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    b.box([0, 0.03, -44], [126, 0.06, 52], m.paving);
    b.box([-21, 0.03, 1], [84, 0.06, 38], m.paving); // Side/rear courtyard paving X:[-63,+21], Z:[-18,+20]
    b.box([55, 0.03, 1], [16, 0.06, 38], m.paving); // Outer east border X:[+47,+63], Z:[-18,+20]
    b.box([34, 0.037, -8], [26, 0.074, 56], m.asphalt); // Ambulance bay apron

    // Plinth & stairs
    b.box([-6, 0.20, 0], [46, 0.40, 30], m.stone);
    b.walkableBox(-6, 0, 46, 30, 0.40, 'plinth');
    b.stepsX(-6, -19, -15, 12, 0.06, 0.40, 3);
    b.accessibilityRamp(10, -17, 3.0, 6.0, 0.40, -1, 0.06);

    // 2 Floors with cantilevered upper volume
    const x0 = -28, x1 = 16, zF = -14, zB = 14, wt = 0.36;
    b.box([-6, 4.5, 0], [46, 0.38, 30], m.hospitalBlue);
    b.segmentedWallX(x0, x1, 0.4, 4.3, zF + wt / 2, wt, m.white, [
      { x0: -24, x1: -14, y0: 1.2, y1: 3.6 },
      { x0: -10, x1: -2, y0: 0.4, y1: 3.8 },
      { x0: 2, x1: 12, y0: 1.2, y1: 3.6 }
    ]);
    b.windowX(-19, 1.2, 3.6, zF + wt / 2, 10);
    b.automaticDoorsX(-6, 0.4, 3.8, zF + wt / 2, 8, m.hospitalBlue);
    b.windowX(7, 1.2, 3.6, zF + wt / 2, 10);
    b.segmentedWallX(x0, x1, 0.4, 4.3, zB - wt / 2, wt, m.white, [{ x0: -20, x1: 8, y0: 1.3, y1: 3.6 }]);
    b.windowX(-6, 1.3, 3.6, zB - wt / 2, 28);
    b.wallZ(zF + wt, zB - wt, 0.4, 4.3, x0 + wt / 2, wt, m.white);
    b.wallZ(zF + wt, zB - wt, 0.4, 4.3, x1 - wt / 2, wt, m.white);

    // Cantilevered upper wing
    b.segmentedWallX(x0 - 2, x1 + 2, 4.7, 9.2, zF - 2.0, wt, m.white, [
      { x0: -26, x1: -10, y0: 5.5, y1: 8.3 },
      { x0: -6, x1: 14, y0: 5.5, y1: 8.3 }
    ]);
    b.windowX(-18, 5.5, 8.3, zF - 2.0, 16);
    b.windowX(4, 5.5, 8.3, zF - 2.0, 20);
    b.wallX(x0 - 2, x1 + 2, 4.7, 9.2, zB - wt / 2, wt, m.white);
    b.wallZ(zF - 2.0, zB, 4.7, 9.2, x0 - 2 + wt / 2, wt, m.white);
    b.wallZ(zF - 2.0, zB, 4.7, 9.2, x1 + 2 - wt / 2, wt, m.white);

    // Roof + Signage + Ambulance Canopy
    b.box([-6, 9.5, -1], [50, 0.65, 34], m.concrete);
    b.box([-6, 9.9, -18.2], [18, 0.35, 0.28], m.ledBlue, { lod: 'detail' });
    b.box([28, 4.6, -2], [14, 0.36, 14], m.hospitalBlue);
    b.cylinder([34, 2.3, -8], 0.28, 4.6, 0.28, m.aluminum);
    b.cylinder([34, 2.3, 4], 0.28, 4.6, 0.28, m.aluminum);
    b.box([34.5, 5.1, -2], [0.2, 1.8, 0.55], m.ledRed, { lod: 'detail' });
    b.box([34.5, 5.1, -2], [0.2, 0.55, 1.8], m.ledRed, { lod: 'detail' });
    b.rooftopPlant(-6, 9.85, 2, 22, 14, true);

    b.parkingLot(-14, -44, 78, 34, { cols: 16, rows: 2, accessibleCount: 3 });
    b.planter(-38, -16, 12, 5, true, 31);
    b.plazaLampBollard(-14, -20, m.ledBlue);
    b.plazaLampBollard(2, -20, m.ledBlue);

    b.registerLocalCollider('body', [-6, 4.8, 0], [25, 4.8, 17]);
    return b.finalizeParcel();
  }

  // Clinic 02: Clínica Médica Vitalis (3-story cream & timber fin tower-podium)
  buildVitalis(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    b.box([0, 0.03, -44], [136, 0.06, 52], m.paving);
    b.box([19, 0.03, 2], [98, 0.06, 40], m.paving); // Main courtyard/rear paving X:[-30,+68], Z:[-18,+22]
    b.box([-61, 0.03, 2], [14, 0.06, 40], m.paving); // Outer west border X:[-68,-54], Z:[-18,+22]
    b.box([-42, 0.037, -4], [24, 0.074, 52], m.asphalt); // Ambulance bay

    b.box([4, 0.22, 2], [48, 0.44, 32], m.stone);
    b.walkableBox(4, 2, 48, 32, 0.44, 'plinth');
    b.stepsX(7, -18, -14, 12, 0.06, 0.44, 3);
    b.accessibilityRamp(18, -16, 3.0, 5.5, 0.44, -1, 0.06);
    // 2-story Horizontal Base + 3-story East Stair/Diagnostics Tower
    for (let f = 0; f < 2; f++) {
      const fy0 = 0.44 + f * 4.2, fy1 = fy0 + 4.2;
      b.box([4, fy0, 2], [47, 0.34, 31], m.cream);
      b.segmentedWallX(-19, 27, fy0, fy1, -13, 0.36, m.cream, [
        { x0: -14, x1: -2, y0: fy0 + 0.8, y1: fy1 - 0.7 },
        { x0: 2, x1: 12, y0: f === 0 ? fy0 : fy0 + 0.8, y1: fy1 - 0.5 },
        { x0: 15, x1: 24, y0: fy0 + 0.8, y1: fy1 - 0.7 }
      ]);
      b.windowX(-8, fy0 + 0.8, fy1 - 0.7, -13, 12);
      if (f === 0) b.automaticDoorsX(7, fy0, fy1 - 0.5, -13, 10, m.wood);
      else b.windowX(7, fy0 + 0.8, fy1 - 0.5, -13, 10);
      b.windowX(19.5, fy0 + 0.8, fy1 - 0.7, -13, 9);
      b.wallX(-19, 27, fy0, fy1, 17, 0.36, m.cream);
      b.wallZ(-13, 17, fy0, fy1, -19, 0.36, m.cream);
      b.wallZ(-13, 17, fy0, fy1, 27, 0.36, m.cream);
    }

    // 3rd Floor Tower Volume on Right (+X)
    b.box([16, 8.84, 2], [24, 0.34, 30], m.cream);
    b.segmentedWallX(4, 27, 8.84, 13.0, -13, 0.36, m.cream, [{ x0: 8, x1: 23, y0: 9.7, y1: 12.3 }]);
    b.windowX(15.5, 9.7, 12.3, -13, 15);
    b.wallX(4, 27, 8.84, 13.0, 17, 0.36, m.cream);
    b.wallZ(-13, 17, 8.84, 13.0, 4, 0.36, m.cream);
    b.wallZ(-13, 17, 8.84, 13.0, 27, 0.36, m.cream);
    b.box([16, 13.3, 2], [25, 0.6, 31], m.medicalGreen);
    b.box([-8, 9.1, 2], [24, 0.5, 31], m.medicalGreen);

    // Timber Facade Louvers & Pergola Canopy
    for (let lx = -17; lx <= -3; lx += 2.8) {
      b.box([lx, 4.6, -13.4], [0.22, 8.0, 0.5], m.treatedWood, { lod: 'detail' });
    }
    b.box([7, 4.6, -18], [16, 0.36, 10], m.treatedWood);
    b.cylinder([0, 2.3, -22], 0.28, 4.6, 0.28, m.marble);
    b.cylinder([14, 2.3, -22], 0.28, 4.6, 0.28, m.marble);
    b.serviceDoorX(-8, 0.44, 2.9, 17.0, 1.8, { rotationY: Math.PI });
    b.box([16, 13.8, -13.4], [14, 0.35, 0.25], m.ledGreen, { lod: 'detail' });

    // Ambulance bay canopy (-X)
    b.box([-28, 4.5, -2], [16, 0.35, 14], m.medicalGreen);
    b.cylinder([-35, 2.25, -8], 0.25, 4.5, 0.25, m.aluminum);
    b.cylinder([-35, 2.25, 4], 0.25, 4.5, 0.25, m.aluminum);

    b.parkingLot(10, -44, 84, 34, { cols: 18, rows: 2, accessibleCount: 3 });
    b.planter(42, -16, 14, 5, true, 32);
    b.rooftopPlant(16, 13.6, 2, 16, 14, false);

    b.registerLocalCollider('body', [4, 6.5, 2], [24, 6.5, 16]);
    return b.finalizeParcel();
  }

  // Clinic 03: Clínica Premium Talatona (3-story luxury stone & champagne-gold portico)
  buildPremium(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    b.box([0, 0.03, -44], [162, 0.06, 54], m.paving);
    b.box([-24, 0.03, 5.5], [114, 0.06, 45], m.paving); // Side/rear plaza X:[-81,+33], Z:[-17,+28]
    b.box([70, 0.03, 5.5], [22, 0.06, 45], m.paving); // Outer east border X:[+59,+81], Z:[-17,+28]
    b.box([46, 0.037, 0], [26, 0.074, 56], m.asphalt);

    b.box([0, 0.30, 4], [54, 0.60, 36], m.stone);
    b.walkableBox(0, 4, 54, 36, 0.60, 'plinth');
    b.stepsX(0, -18, -13.5, 16, 0.06, 0.60, 4);
    b.accessibilityRamp(-14, -16, 3.2, 6.5, 0.60, -1, 0.06);

    // Symmetrical 3-story luxury medical block (X: [-25, +25], Z: [-13, +21])
    const x0 = -25, x1 = 25, zF = -13, zB = 21, wt = 0.40;
    for (let f = 0; f < 3; f++) {
      const fy0 = 0.60 + f * 4.2, fy1 = fy0 + 4.2;
      b.box([0, fy0, 4], [52, 0.36, 35], m.sand);
      const wy0 = fy0 + 0.85, wy1 = fy1 - 0.65;
      const ops = f === 0
        ? [
            { x0: -21, x1: -10, y0: wy0, y1: wy1 },
            { x0: -6, x1: 6, y0: fy0, y1: fy1 - 0.4 },
            { x0: 10, x1: 21, y0: wy0, y1: wy1 }
          ]
        : [
            { x0: -21, x1: -9, y0: wy0, y1: wy1 },
            { x0: -6, x1: 6, y0: wy0, y1: wy1 },
            { x0: 9, x1: 21, y0: wy0, y1: wy1 }
          ];
      b.segmentedWallX(x0, x1, fy0, fy1, zF + wt / 2, wt, m.sand, ops);
      if (f === 0) {
        b.windowX(-15.5, wy0, wy1, zF + wt / 2, 11);
        b.automaticDoorsX(0, fy0, fy1 - 0.4, zF + wt / 2, 12, m.gold);
        b.windowX(15.5, wy0, wy1, zF + wt / 2, 11);
      } else {
        b.windowX(-15, wy0, wy1, zF + wt / 2, 12);
        b.windowX(0, wy0, wy1, zF + wt / 2, 12);
        b.windowX(15, wy0, wy1, zF + wt / 2, 12);
      }
      b.wallX(x0, x1, fy0, fy1, zB - wt / 2, wt, m.sand);
      b.wallZ(zF + wt, zB - wt, fy0, fy1, x0 + wt / 2, wt, m.sand);
      b.wallZ(zF + wt, zB - wt, fy0, fy1, x1 - wt / 2, wt, m.sand);
    }

    // Monumental Double-Height Gold & Marble Portico Columns
    b.serviceDoorX(-16, 0.60, 3.0, zB - wt / 2, 1.8, { rotationY: Math.PI });
    for (const cx of [-9.5, -4.5, 4.5, 9.5]) {
      b.cylinder([cx, 6.8, -17.5], 0.44, 12.4, 0.44, m.marble);
    }
    b.box([0, 13.4, -15.2], [24, 0.9, 6.5], m.stone);
    b.box([0, 13.9, -18.2], [24.2, 0.35, 0.35], m.gold);
    b.box([0, 13.6, 4], [54, 0.85, 37], m.stone);
    b.box([0, 14.3, -14.2], [18, 0.38, 0.25], m.ledWarm, { lod: 'detail' });

    // East Ambulance Canopy
    b.box([34, 4.6, 2], [16, 0.36, 14], m.stone);
    b.cylinder([41, 2.3, -4], 0.28, 4.6, 0.28, m.stone);
    b.cylinder([41, 2.3, 8], 0.28, 4.6, 0.28, m.stone);

    b.parkingLot(0, -44, 102, 36, { cols: 22, rows: 2, accessibleCount: 4 });
    b.planter(-48, -16, 18, 6, true, 33);
    b.planter(48, -16, 18, 6, true, 34);
    b.rooftopPlant(0, 14.0, 6, 28, 16, true);

    b.registerLocalCollider('body', [0, 7.0, 4], [26, 7.0, 18.5]);
    return b.finalizeParcel();
  }

  // Clinic 04: Centro Clínico Bem-Estar (U-shaped 2-story wellness campus around garden court)
  buildBemEstar(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    b.box([0, 0.03, -44], [220, 0.06, 54], m.paving);
    b.box([-33.5, 0.03, 5.5], [153, 0.06, 45], m.paving); // U-court & side plaza X:[-110,+43], Z:[-17,+28]
    b.box([89.5, 0.03, 5.5], [41, 0.06, 45], m.paving); // Outer east border X:[+69,+110], Z:[-17,+28]
    b.box([56, 0.037, 0], [26, 0.074, 56], m.asphalt);

    // Central garden court & U-shaped stepped building wings
    b.planter(0, -6, 18, 14, true, 35);
    b.bench(-12, -6, Math.PI / 2);
    b.bench(12, -6, -Math.PI / 2);

    // Rear Main Spine (X: [-28, +28], Z: [+4, +24], 2 floors)
    b.box([0, 0.22, 14], [58, 0.44, 22], m.stone);
    b.walkableBox(0, 14, 58, 22, 0.44, 'plinth');
    b.stepsX(0, -0.5, 3.0, 12, 0.06, 0.44, 3);
    for (let f = 0; f < 2; f++) {
      const fy0 = 0.44 + f * 4.4, fy1 = fy0 + 4.4;
      b.box([0, fy0, 14], [57, 0.34, 21], m.white);
      b.segmentedWallX(-28, 28, fy0, fy1, 4.2, 0.38, m.white, [
        { x0: -20, x1: -8, y0: fy0 + 0.8, y1: fy1 - 0.6 },
        { x0: -5, x1: 5, y0: f === 0 ? fy0 : fy0 + 0.8, y1: fy1 - 0.4 },
        { x0: 8, x1: 20, y0: fy0 + 0.8, y1: fy1 - 0.6 }
      ]);
      b.windowX(-14, fy0 + 0.8, fy1 - 0.6, 4.2, 12);
      if (f === 0) b.automaticDoorsX(0, fy0, fy1 - 0.4, 4.2, 10, m.medicalGreen);
      else b.windowX(0, fy0 + 0.8, fy1 - 0.4, 4.2, 10);
      b.windowX(14, fy0 + 0.8, fy1 - 0.6, 4.2, 12);
      b.wallX(-28, 28, fy0, fy1, 24, 0.38, m.white);
    }
    b.box([0, 9.6, 14], [59, 0.65, 23], m.terracottaRoof);

    // Flanking West & East Pavilions (X: [-28, -14] and [+14, +28], Z: [-16, +4], 1 high floor)
    for (const wx of [-21, 21]) {
      b.box([wx, 0.22, -6], [16, 0.44, 20], m.stone);
      b.walkableBox(wx, -6, 16, 20, 0.44, 'plinth');
      b.segmentedWallX(wx - 7, wx + 7, 0.44, 5.2, -16, 0.36, m.white, [
        { x0: wx - 5, x1: wx + 5, y0: 1.2, y1: 4.3 }
      ]);
      b.windowX(wx, 1.2, 4.3, -16, 10);
      b.wallZ(-16, 4, 0.44, 5.2, wx - 7, 0.36, m.white);
      b.wallZ(-16, 4, 0.44, 5.2, wx + 7, 0.36, m.white);
      b.box([wx, 5.5, -6], [17, 0.55, 21], m.terracottaRoof);
    }

    // Glazed canopy bridging court entrance
    b.box([0, 5.1, -1], [28, 0.32, 10], m.wood);
    b.box([0, 10.2, 3.8], [16, 0.38, 0.25], m.ledGreen, { lod: 'detail' });

    // East Ambulance Canopy
    b.box([38, 4.5, 6], [16, 0.35, 14], m.medicalGreen);
    b.cylinder([45, 2.25, 0], 0.26, 4.5, 0.26, m.aluminum);
    b.cylinder([45, 2.25, 12], 0.26, 4.5, 0.26, m.aluminum);

    b.parkingLot(-18, -44, 118, 36, { cols: 24, rows: 2, accessibleCount: 4 });
    b.accessibilityRamp(-9, 1.0, 3.4, 5.0, 0.44, -1, 0.06);
    b.rooftopPlant(0, 9.95, 14, 28, 14, true);

    b.registerLocalCollider('spine', [0, 4.8, 14], [29, 4.8, 11]);
    b.registerLocalCollider('west_wing', [-21, 2.8, -6], [7.5, 2.8, 10]);
    b.registerLocalCollider('east_wing', [21, 2.8, -6], [7.5, 2.8, 10]);
    return b.finalizeParcel();
  }

  buildAll(specs) {
    const builders = {
      clinic_horizonte: spec => this.buildHorizonte(spec),
      clinic_vitalis: spec => this.buildVitalis(spec),
      clinic_premium_talatona: spec => this.buildPremium(spec),
      clinic_bem_estar: spec => this.buildBemEstar(spec)
    };
    const results = [];
    for (const spec of specs) {
      if (builders[spec.id]) results.push(builders[spec.id](spec));
    }
    return results;
  }
}
