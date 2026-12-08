import { FacilityBuilder } from '../planning/BuildingPlacement.js';

export class FoodAndLeisure {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  _tableAndChairs(b, cx, cz, baseY = 0.4, tableMat = this.m.wood, chairMat = this.m.darkGrey) {
    b.cylinder([cx, baseY + 0.38, cz], 0.08, 0.76, 0.08, this.m.metal, { segments: 8, lod: 'detail' });
    b.cylinder([cx, baseY + 0.78, cz], 0.72, 0.08, 0.72, tableMat, { segments: 10, lod: 'detail' });
    for (const [ox, oz] of [[-0.95, 0], [0.95, 0], [0, -0.95], [0, 0.95]]) {
      b.box([cx + ox, baseY + 0.44, cz + oz], [0.46, 0.08, 0.46], chairMat, { lod: 'detail' });
      b.cylinder([cx + ox, baseY + 0.22, cz + oz], 0.06, 0.44, 0.06, this.m.metal, { segments: 6, lod: 'detail' });
    }
    b.registerPropCollider({
      kind: 'capsule',
      x: cx,
      z: cz,
      radius: 1.08,
      yMin: baseY,
      yMax: baseY + 0.9,
      category: 'furniture',
      cameraBlocks: false
    });
  }

  // 1. Reference Bar: Miradouro Lounge Bar
  buildBar(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    b.interactiveStore = true;
    const m = this.m;

    // Parcel local X: [-128, +128], Z: [-96, +96]
    b.box([0, 0.03, -58], [220, 0.06, 56], m.paving);

    // Raised Outdoor Lounge Terrace Deck (X: [-22, +22], Z: [-26, -8], Y = 0..0.45)
    b.box([0, 0.22, -17], [46, 0.44, 18], m.treatedWood);
    b.walkableBox(0, -17, 46, 18, 0.44, 'plinth');
    b.stepsX(0, -29, -25.5, 14, 0, 0.44, 3);
    b.accessibilityRamp(-16, -27, 3.0, 5.5, 0.44, -1);
    // Terrace Smoked Glass Balustrade + Pergola Shading Beams
    b.box([-15, 0.92, -25.8], [14, 0.96, 0.08], m.smokedGlass);
    b.box([15, 0.92, -25.8], [14, 0.96, 0.08], m.smokedGlass);
    b.registerPropCollider({ kind: 'obb', center: [-15, 0.92, -25.8], halfExtents: [7.0, 0.5, 0.12], category: 'wall', cameraBlocks: false });
    b.registerPropCollider({ kind: 'obb', center: [15, 0.92, -25.8], halfExtents: [7.0, 0.5, 0.12], category: 'wall', cameraBlocks: false });
    b.box([0, 4.6, -17], [44, 0.28, 16], m.graphite);
    for (const px of [-20, -7, 7, 20]) {
      b.cylinder([px, 2.3, -24.5], 0.20, 4.6, 0.20, m.stainlessSteel);
      b.registerPropCollider({ kind: 'capsule', x: px, z: -24.5, radius: 0.24, yMin: 0.44, yMax: 4.6, category: 'column', cameraBlocks: false });
    }

    // Outdoor Lounge Tables & Chairs on Terrace
    for (const tx of [-15, -7, 7, 15]) {
      this._tableAndChairs(b, tx, -17, 0.44, m.wood, m.sand);
    }

    // Main Lounge Building (X: [-20, +20], Z: [-8, +16], H = 9.0m)
    const xL = -20, xR = 20, zF = -8, zB = 16, wt = 0.38;
    b.box([0, 0.22, 4], [42, 0.44, 26], m.stone);
    b.walkableBox(0, 4, 42, 26, 0.44, 'plinth');
    b.segmentedWallX(xL, xR, 0.44, 7.6, zF + wt / 2, wt, m.graphite, [
      { x0: -17, x1: -6, y0: 0.7, y1: 5.4 },
      { x0: -4, x1: 4, y0: 0.44, y1: 4.8 },
      { x0: 6, x1: 17, y0: 0.7, y1: 5.4 }
    ]);
    b.windowX(-11.5, 0.7, 5.4, zF + wt / 2, 11);
    b.automaticDoorsX(0, 0.44, 4.8, zF + wt / 2, 8, m.gold);
    b.windowX(11.5, 0.7, 5.4, zF + wt / 2, 11);
    b.wallX(xL, xR, 0.44, 7.6, zB - wt / 2, wt, m.graphite);
    b.wallZ(zF + wt, zB - wt, 0.44, 7.6, xL + wt / 2, wt, m.graphite);
    b.wallZ(zF + wt, zB - wt, 0.44, 7.6, xR - wt / 2, wt, m.graphite);

    // Illuminated Interior Main Marble Bar Counter & Roof Fascia
    b.serviceDoorX(-14, 0.44, 2.8, zB - wt / 2, 1.8, { rotationY: Math.PI });
    b.box([0, 8.0, 4], [44, 0.8, 28], m.black);
    b.box([0, 8.6, -9.8], [26, 0.42, 0.26], m.ledWarm, { lod: 'detail' });

    // Parking & Tropical Landscaping
    b.parkingLot(0, -62, 146, 40, { cols: 30, rows: 2, accessibleCount: 3 });
    b.planter(-44, -10, 22, 12, true, 111);
    b.planter(44, -10, 22, 12, true, 112);
    for (const bx of [-22, -8, 8, 22]) {
      b.plazaLampBollard(bx, -28, m.ledWarm);
    }

    b.buildWalkableInterior({
      xL,
      xR,
      zF,
      zB,
      yFloor: 0.44,
      wallTopY: 7.6,
      wt,
      doorOpenings: [{ cx: 0, width: 8 }],
      counter: { cx: 0, cz: 8.0, width: 14.0, depth: 1.6, height: 1.15, material: m.marble },
      aisles: [
        { cx: -12.0, cz: 2.0, width: 1.6, depth: 6.5, height: 1.7, material: m.wood },
        { cx: 12.0, cz: 2.0, width: 1.6, depth: 6.5, height: 1.7, material: m.wood }
      ],
      npcSpec: { localX: 0, localZ: 9.6, variant: 'male' }
    });
    return b.finalizeParcel();
  }

  // 2. Snack-Bar Urbano Contemporâneo: Snack-Bar Avenida 24
  buildUrbanSnackBar(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    b.interactiveStore = true;
    const m = this.m;

    // Parcel local X: [-57, +57], Z: [-96, +96]
    b.box([0, 0.03, -46], [102, 0.06, 54], m.paving);
    b.box([0, 0.16, 4], [28, 0.32, 18], m.concrete);
    b.walkableBox(0, 4, 28, 18, 0.32, 'plinth');
    b.stepsX(3, -8.2, -5.0, 7.5, 0, 0.32, 2);

    const xL = -13, xR = 13, zF = -5, zB = 13, wt = 0.34;
    b.segmentedWallX(xL, xR, 0.32, 5.6, zF + wt / 2, wt, m.graphite, [
      { x0: -10, x1: -2, y0: 1.0, y1: 4.0 },
      { x0: 0, x1: 6, y0: 0.32, y1: 4.0 },
      { x0: 7, x1: 11, y0: 1.0, y1: 4.0 }
    ]);
    // Service counter window & exterior serving ledge
    b.windowX(-6, 1.0, 4.0, zF + wt / 2, 8);
    b.box([-6, 1.0, zF - 0.3], [8.4, 0.18, 0.85], m.aluminum, { lod: 'detail' });
    b.automaticDoorsX(3, 0.32, 4.0, zF + wt / 2, 6, m.warningOrange);
    b.windowX(9, 1.0, 4.0, zF + wt / 2, 4);
    b.wallX(xL, xR, 0.32, 5.6, zB - wt / 2, wt, m.graphite);
    b.wallZ(zF + wt, zB - wt, 0.32, 5.6, xL + wt / 2, wt, m.graphite);
    b.wallZ(zF + wt, zB - wt, 0.32, 5.6, xR - wt / 2, wt, m.graphite);

    // Metallic Cantilever Canopy & Glowing Orange Sign
    b.box([0, 6.0, 4], [29, 0.7, 20], m.warningOrange);
    b.box([0, 4.4, -10], [28, 0.30, 10], m.aluminum);
    b.box([0, 6.5, -5.8], [18, 0.42, 0.25], m.ledWarm, { lod: 'detail' });

    // Outdoor Bistro Tables & Chairs on Front Terrace
    for (const tx of [-9, -3, 9]) {
      this._tableAndChairs(b, tx, -13, 0.06, m.aluminum, m.warningOrange);
    }

    b.parkingLot(0, -48, 76, 32, { cols: 14, rows: 2, accessibleCount: 2 });
    b.planter(24, -6, 12, 6, true, 113);
    b.buildWalkableInterior({
      xL,
      xR,
      zF,
      zB,
      yFloor: 0.32,
      wallTopY: 5.6,
      wt,
      doorOpenings: [{ cx: 3, width: 6 }],
      counter: { cx: -2.0, cz: 7.4, width: 8.0, depth: 1.35, height: 1.10, material: m.warningOrange },
      aisles: [
        { cx: 8.0, cz: 4.5, width: 1.4, depth: 6.0, height: 1.9, material: m.graphite }
      ],
      npcSpec: { localX: -2.0, localZ: 8.9, variant: 'male' }
    });
    return b.finalizeParcel();
  }

  // 3. Snack-Bar Descontraído Tropical: Kiosque & Snack-Bar da Palmeira
  buildTropicalSnackBar(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    b.interactiveStore = true;
    const m = this.m;

    // Parcel local X: [-70, +70], Z: [-96, +96]
    b.box([0, 0.03, -46], [126, 0.06, 56], m.paving);
    b.box([0, 0.16, 2], [30, 0.32, 22], m.stone);
    b.walkableBox(0, 2, 30, 22, 0.32, 'plinth');
    b.stepsX(4, -10.2, -7.0, 7.5, 0, 0.32, 2);

    // Timber & Cream Kiosk Pavilion + Open Wooden Serving Bar
    const xL = -14, xR = 14, zF = -7, zB = 11, wt = 0.34;
    b.segmentedWallX(xL, xR, 0.32, 5.2, zF + wt / 2, wt, m.cream, [
      { x0: -11, x1: -1, y0: 1.1, y1: 3.8 },
      { x0: 1, x1: 7, y0: 0.32, y1: 3.8 },
      { x0: 8, x1: 12, y0: 1.1, y1: 3.8 }
    ]);
    b.box([-6, 1.1, zF - 0.35], [10.4, 0.20, 1.1], m.treatedWood, { lod: 'detail' }); // Open wooden bar ledge
    b.box([-6, 0.72, zF - 0.04], [10.0, 0.76, 0.08], m.azulejo, { lod: 'detail' });
    b.windowX(-6, 1.2, 3.8, zF + wt / 2, 10);
    b.automaticDoorsX(4, 0.32, 3.8, zF + wt / 2, 6, m.treatedWood);
    b.windowX(10, 1.1, 3.8, zF + wt / 2, 4);
    b.wallX(xL, xR, 0.32, 5.2, zB - wt / 2, wt, m.cream);
    b.wallZ(zF + wt, zB - wt, 0.32, 5.2, xL + wt / 2, wt, m.cream);
    b.wallZ(zF + wt, zB - wt, 0.32, 5.2, xR - wt / 2, wt, m.cream);
    b.serviceDoorX(0, 0.32, 2.6, zB - wt / 2, 1.6, { rotationY: Math.PI });

    // Pitched Terracotta Canopy Roof + Front Timber Pergola Patio
    b.box([0, 5.6, -2], [34, 0.45, 28], m.terracottaRoof);
    for (const px of [-14, -4, 4, 14]) {
      b.cylinder([px, 2.8, -14.5], 0.22, 5.6, 0.22, m.treatedWood);
      b.registerPropCollider({ kind: 'capsule', x: px, z: -14.5, radius: 0.25, yMin: 0, yMax: 5.6, category: 'column', cameraBlocks: false });
    }
    b.box([0, 6.1, -15.8], [16, 0.35, 0.24], m.ledWarm, { lod: 'detail' });

    // Outdoor Patio Tables & Chairs
    for (const tx of [-12, -4, 4, 12]) {
      this._tableAndChairs(b, tx, -13, 0.06, m.wood, m.medicalGreen);
    }

    b.parkingLot(0, -48, 86, 34, { cols: 18, rows: 2, accessibleCount: 2 });
    b.planter(-34, -10, 18, 8, true, 114);
    b.planter(34, -10, 18, 8, true, 115);
    b.buildWalkableInterior({
      xL,
      xR,
      zF,
      zB,
      yFloor: 0.32,
      wallTopY: 5.2,
      wt,
      doorOpenings: [{ cx: 4, width: 6 }],
      counter: { cx: -2.0, cz: 5.8, width: 8.5, depth: 1.35, height: 1.10, material: m.treatedWood },
      aisles: [
        { cx: 8.5, cz: 3.0, width: 1.4, depth: 6.0, height: 1.9, material: m.cream }
      ],
      npcSpec: { localX: -2.0, localZ: 7.3, variant: 'female' }
    });
    return b.finalizeParcel();
  }

  buildAll(specs) {
    const out = [];
    for (const spec of specs) {
      if (spec.id === 'bar_miradouro') out.push(this.buildBar(spec));
      else if (spec.id === 'snackbar_urbano') out.push(this.buildUrbanSnackBar(spec));
      else if (spec.id === 'snackbar_palmeira') out.push(this.buildTropicalSnackBar(spec));
    }
    return out;
  }
}
