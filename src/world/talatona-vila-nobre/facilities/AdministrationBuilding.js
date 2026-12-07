import { FacilityBuilder } from '../planning/BuildingPlacement.js';

export class AdministrationBuilding {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  build(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    // 1. Continuous Monumental Forecourt, Side Plazas & Rear Courtyard (zero paving seams)
    b.box([0, 0.03, -56], [238, 0.06, 72], m.paving);
    b.box([0, 0.03, 60], [238, 0.06, 56], m.paving);
    b.box([-78, 0.03, 6], [82, 0.06, 52], m.paving);
    b.box([78, 0.03, 6], [82, 0.06, 52], m.paving);
    // Decorative queuing stanchion plaza markings & pergola shade
    b.box([0, 0.08, -30], [38, 0.04, 16], m.stone);
    for (const sx of [-12, 12]) {
      b.planter(sx, -31, 8, 4, false, 40 + sx);
      b.bench(sx, -26, 0);
    }

    // 2. Monumental Raised Marble/Granite Podium (Y = 0 .. 0.90) + Grand Staircase + Dual Accessibility Ramps
    b.box([0, 0.42, 2], [74, 0.84, 48], m.stone);
    b.box([0, 0.87, 2], [74.4, 0.06, 48.4], m.marble);
    b.walkableBox(0, 2, 74.4, 48.4, 0.90, 'plinth');
    b.stepsX(0, -29, -20, 26, 0.0, 0.90, 5);
    b.accessibilityRamp(-20, -25, 3.6, 10.0, 0.90, -1);
    b.accessibilityRamp(20, -25, 3.6, 10.0, 0.90, -1);

    // 3. 3-Story Institutional Palace (Local X: [-35, +35], Z: [-18, +22], Height ~17.5m)
    const xL = -35, xR = 35, zF = -18, zB = 22, wt = 0.44;
    for (const fy of [0.9, 5.5, 10.1, 14.7]) {
      b.box([0, fy, 2], [71, 0.40, 41], m.concrete);
    }

    // Ground Floor + Double-Height Civic Atrium (X: [-12, +12], Y: [0.9, 9.8])
    b.segmentedWallX(xL, xR, 0.9, 5.5, zF + wt / 2, wt, m.cream, [
      { x0: -31, x1: -22, y0: 1.7, y1: 4.8 },
      { x0: -19, x1: -14, y0: 1.7, y1: 4.8 },
      { x0: -12, x1: 12, y0: 0.9, y1: 9.8 },
      { x0: 14, x1: 19, y0: 1.7, y1: 4.8 },
      { x0: 22, x1: 31, y0: 1.7, y1: 4.8 }
    ]);
    b.windowX(-26.5, 1.7, 4.8, zF + wt / 2, 9);
    b.windowX(-16.5, 1.7, 4.8, zF + wt / 2, 5);
    b.automaticDoorsX(0, 0.9, 5.1, zF + wt / 2, 9.6, m.gold);
    b.windowX(-8, 1.2, 5.1, zF + wt / 2, 6.2);
    b.windowX(8, 1.2, 5.1, zF + wt / 2, 6.2);
    b.windowX(0, 5.7, 9.6, zF + wt / 2, 23.0);
    b.windowX(16.5, 1.7, 4.8, zF + wt / 2, 5);
    b.windowX(26.5, 1.7, 4.8, zF + wt / 2, 9);

    // 2nd Floor Flanking Wings
    b.segmentedWallX(xL, -12, 5.5, 10.1, zF + wt / 2, wt, m.cream, [
      { x0: -31, x1: -22, y0: 6.4, y1: 9.4 },
      { x0: -19, x1: -14, y0: 6.4, y1: 9.4 }
    ]);
    b.segmentedWallX(12, xR, 5.5, 10.1, zF + wt / 2, wt, m.cream, [
      { x0: 14, x1: 19, y0: 6.4, y1: 9.4 },
      { x0: 22, x1: 31, y0: 6.4, y1: 9.4 }
    ]);
    b.windowX(-26.5, 6.4, 9.4, zF + wt / 2, 9);
    b.windowX(-16.5, 6.4, 9.4, zF + wt / 2, 5);
    b.windowX(16.5, 6.4, 9.4, zF + wt / 2, 5);
    b.windowX(26.5, 6.4, 9.4, zF + wt / 2, 9);

    // 3rd Floor Full Facade
    b.segmentedWallX(xL, xR, 10.1, 14.7, zF + wt / 2, wt, m.cream, [
      { x0: -30, x1: -18, y0: 11.0, y1: 13.8 },
      { x0: -12, x1: 12, y0: 11.0, y1: 13.8 },
      { x0: 18, x1: 30, y0: 11.0, y1: 13.8 }
    ]);
    b.windowX(-24, 11.0, 13.8, zF + wt / 2, 12);
    b.windowX(0, 11.0, 13.8, zF + wt / 2, 24);
    b.windowX(24, 11.0, 13.8, zF + wt / 2, 12);

    // Rear & Side Walls
    for (const [fy0, fy1] of [[0.9, 5.5], [5.5, 10.1], [10.1, 14.7]]) {
      const wy0 = fy0 + 0.9, wy1 = fy1 - 0.8;
      b.segmentedWallX(xL, xR, fy0, fy1, zB - wt / 2, wt, m.cream, [
        { x0: -26, x1: -8, y0: wy0, y1: wy1 },
        { x0: 8, x1: 26, y0: wy0, y1: wy1 }
      ]);
      b.windowX(-17, wy0, wy1, zB - wt / 2, 18);
      b.windowX(17, wy0, wy1, zB - wt / 2, 18);
      b.segmentedWallZ(zF + wt, zB - wt, fy0, fy1, xL + wt / 2, wt, m.cream, [{ z0: -8, z1: 12, y0: wy0, y1: wy1 }]);
      b.windowZ(xL + wt / 2, wy0, wy1, 2, 20);
      b.segmentedWallZ(zF + wt, zB - wt, fy0, fy1, xR - wt / 2, wt, m.cream, [{ z0: -8, z1: 12, y0: wy0, y1: wy1 }]);
      b.windowZ(xR - wt / 2, wy0, wy1, 2, 20);
    }

    // 4. Grand Colonnade Pillars & Cantilevered Monumental Roof Crown
    b.serviceDoorX(0, 0.9, 3.5, zB - wt / 2, 2.6, { rotationY: Math.PI, type: 'institutional_door', frameMaterial: m.stone, leafMaterial: m.treatedWood });
    for (const px of [-28, -20, -12, -4, 4, 12, 20, 28]) {
      b.cylinder([px, 7.8, -22.2], 0.56, 13.8, 0.56, m.marble, { segments: 12 });
      b.box([px, 1.15, -22.2], [1.45, 0.5, 1.45], m.marble);
      b.box([px, 14.4, -22.2], [1.45, 0.5, 1.45], m.gold);
      b.registerPropCollider({ kind: 'capsule', x: px, z: -22.2, radius: 0.72, yMin: 0.9, yMax: 14.7, category: 'column', cameraBlocks: true });
    }
    b.box([0, 15.2, -1], [76, 1.1, 47], m.stone);
    b.box([0, 16.0, -1], [74, 0.55, 45], m.graphite);
    // Illuminated Architectural Header Crest & Gold Cornice
    b.box([0, 15.7, -24.6], [76, 0.30, 0.35], m.gold);
    b.box([0, 16.7, -24.4], [28, 0.9, 0.45], m.ledWarm, { lod: 'detail' });
    b.rooftopPlant(0, 16.3, 6, 36, 20, true);

    // 5. Ceremonial Flagpoles & Perimeter Landscaping
    for (const fx of [-28, 0, 28]) {
      b.cylinder([fx, 5.5, -36], 0.10, 11.0, 0.10, m.aluminum, { segments: 8, lod: 'detail' });
      b.registerPropCollider({ kind: 'capsule', x: fx, z: -36, radius: 0.16, yMin: 0, yMax: 11.0, category: 'prop', cameraBlocks: false });
    }
    b.planter(-44, -22, 22, 6, true, 41);
    b.planter(44, -22, 22, 6, true, 42);
    for (const bx of [-34, -18, 18, 34]) {
      b.plazaLampBollard(bx, -26, m.ledWarm);
    }

    // 6. Visitor Parking (Front) + Administrative Staff Parking (Rear)
    b.parkingLot(-64, -56, 86, 38, { cols: 20, rows: 2, accessibleCount: 4 });
    b.parkingLot(64, -56, 86, 38, { cols: 16, rows: 2, accessibleCount: 2 });
    b.parkingLot(0, 62, 108, 34, { cols: 22, rows: 2, accessibleCount: 2 });

    b.registerLocalCollider('palace', [0, 8.2, 2], [35.2, 8.2, 20.5]);
    return b.finalizeParcel();
  }
}
