import { FacilityBuilder } from '../planning/BuildingPlacement.js';

export class Supermarkets {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  _cartCorral(b, cx, cz) {
    b.box([cx, 0.65, cz], [3.2, 1.3, 5.4], this.m.aluminum, { lod: 'detail' });
    // Decorative stacked shopping cart baskets inside corral
    for (let i = -1; i <= 1; i++) {
      b.box([cx, 0.65, cz + i * 1.2], [1.4, 0.85, 0.9], this.m.metal, { lod: 'detail' });
    }
    b.registerPropCollider({
      kind: 'obb',
      center: [cx, 0.65, cz],
      halfExtents: [1.62, 0.65, 2.72],
      rotationY: 0,
      category: 'prop',
      cameraBlocks: false
    });
  }

  _loadingDocksAndWaste(b, cx, rearZ, count = 3) {
    const m = this.m;
    // Paved rear truck apron
    b.box([cx, 0.02, rearZ + 18], [count * 14 + 28, 0.06, 32], m.asphalt);
    // Raised loading dock platform + dock bumpers + roll-up bay doors
    b.box([cx, 0.60, rearZ + 3], [count * 12 + 8, 1.20, 6.0], m.concrete);
    for (let i = 0; i < count; i++) {
      const dx = cx + (i - (count - 1) / 2) * 11;
      b.box([dx, 2.8, rearZ + 0.1], [5.4, 4.4, 0.3], m.darkGrey);
      b.box([dx, 5.2, rearZ + 2.5], [6.2, 0.3, 5.0], m.metal);
    }
    // Fenced waste & recycling bin enclosure
    const wx = cx + (count * 12) / 2 + 12;
    b.box([wx, 1.1, rearZ + 10], [8.5, 2.2, 6.5], m.graphite);
    b.box([wx - 2.2, 0.8, rearZ + 10], [2.4, 1.5, 2.0], m.medicalGreen, { lod: 'detail' });
    b.box([wx + 2.2, 0.8, rearZ + 10], [2.4, 1.5, 2.0], m.blue, { lod: 'detail' });
  }

  // 1. Mercado Kwanza (NE-Inner, Bold Warm Orange & White Portal Hypermarket, 92x54m)
  buildKwanza(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    b.interactiveStore = true;
    const m = this.m;

    b.box([0, 0.03, -58], [268, 0.06, 68], m.paving);
    b.box([0, 0.25, 6], [94, 0.50, 56], m.concrete);
    b.walkableBox(0, 6, 94, 56, 0.50, 'plinth');
    b.stepsX(0, -27, -22, 28, 0, 0.50, 3);
    b.accessibilityRamp(-20, -24, 3.8, 7.0, 0.50, -1);

    const xL = -46, xR = 46, zF = -21, zB = 33, wt = 0.42;
    b.segmentedWallX(xL, xR, 0.5, 11.2, zF + wt / 2, wt, m.white, [
      { x0: -40, x1: -18, y0: 1.0, y1: 6.4 },
      { x0: -14, x1: 14, y0: 0.5, y1: 6.8 },
      { x0: 18, x1: 40, y0: 1.0, y1: 6.4 }
    ]);
    b.windowX(-29, 1.0, 6.4, zF + wt / 2, 22);
    b.automaticDoorsX(-6, 0.5, 5.2, zF + wt / 2, 10, m.warningOrange);
    b.automaticDoorsX(6, 0.5, 5.2, zF + wt / 2, 10, m.warningOrange);
    b.windowX(0, 5.4, 6.8, zF + wt / 2, 26);
    b.windowX(29, 1.0, 6.4, zF + wt / 2, 22);

    b.wallX(xL, xR, 0.5, 11.2, zB - wt / 2, wt, m.white);
    b.wallZ(zF + wt, zB - wt, 0.5, 11.2, xL + wt / 2, wt, m.white);
    b.wallZ(zF + wt, zB - wt, 0.5, 11.2, xR - wt / 2, wt, m.white);

    // Sculptural Orange Portal Crown + Wide Covered Customer Promenade
    b.box([0, 11.8, 6], [95, 1.1, 57], m.graphite);
    b.box([0, 12.6, -21.5], [44, 2.2, 2.2], m.warningOrange);
    b.box([0, 13.8, -22.8], [34, 0.55, 0.28], m.ledWarm, { lod: 'detail' });
    b.box([0, 6.8, -26.5], [76, 0.42, 11], m.warningOrange);
    for (const cx of [-34, -18, 18, 34]) {
      b.cylinder([cx, 3.4, -31], 0.36, 6.8, 0.36, m.stainlessSteel);
      b.registerPropCollider({ kind: 'capsule', x: cx, z: -31, radius: 0.38, yMin: 0, yMax: 6.8, category: 'column', cameraBlocks: false });
    }
    b.serviceDoorX(-24, 0.5, 3.0, zB - wt / 2, 2.2, { rotationY: Math.PI });

    this._cartCorral(b, -38, -36);
    this._cartCorral(b, 38, -36);
    this._loadingDocksAndWaste(b, 0, 33, 3);
    b.rooftopPlant(0, 12.5, 10, 44, 26, true);

    b.parkingLot(0, -64, 212, 46, { cols: 42, rows: 2, accessibleCount: 6 });
    b.planter(-118, -34, 18, 6, true, 90);
    b.planter(118, -34, 18, 6, true, 91);

    b.buildWalkableInterior({
      xL,
      xR,
      zF,
      zB,
      yFloor: 0.50,
      wallTopY: 11.2,
      wt,
      doorOpenings: [{ cx: -6, width: 10 }, { cx: 6, width: 10 }],
      counter: { cx: 0, cz: 22.0, width: 14.0, depth: 1.6, height: 1.12, material: m.warningOrange },
      aisles: [
        { cx: -28, cz: 3.0, width: 2.2, depth: 18.0, height: 2.3, material: m.graphite },
        { cx: -14, cz: 3.0, width: 2.2, depth: 18.0, height: 2.3, material: m.graphite },
        { cx: 14, cz: 3.0, width: 2.2, depth: 18.0, height: 2.3, material: m.graphite },
        { cx: 28, cz: 3.0, width: 2.2, depth: 18.0, height: 2.3, material: m.graphite }
      ],
      npcSpec: { localX: 0, localZ: 23.6, variant: 'female' }
    });
    return b.finalizeParcel();
  }

  // 2. SuperMais Angola (SE-Outer, Stepped Blue/Yellow Steel Hypermarket, 98x58m)
  buildSuperMais(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    b.interactiveStore = true;
    const m = this.m;

    b.box([0, 0.03, -58], [346, 0.06, 68], m.paving);
    b.box([0, 0.25, 6], [100, 0.50, 60], m.concrete);
    b.walkableBox(0, 6, 100, 60, 0.50, 'plinth');
    b.stepsX(0, -29, -24, 34, 0, 0.50, 3);
    b.accessibilityRamp(-24, -26, 4.0, 7.5, 0.50, -1);

    const xL = -49, xR = 49, zF = -23, zB = 35, wt = 0.44;
    b.segmentedWallX(xL, xR, 0.5, 11.8, zF + wt / 2, wt, m.concrete, [
      { x0: -43, x1: -19, y0: 0.9, y1: 6.6 },
      { x0: -15, x1: 15, y0: 0.5, y1: 8.6 },
      { x0: 19, x1: 43, y0: 0.9, y1: 6.6 }
    ]);
    b.windowX(-31, 0.9, 6.6, zF + wt / 2, 24);
    b.automaticDoorsX(-7, 0.5, 5.2, zF + wt / 2, 11, m.hospitalBlue);
    b.automaticDoorsX(7, 0.5, 5.2, zF + wt / 2, 11, m.hospitalBlue);
    b.windowX(0, 5.4, 8.6, zF + wt / 2, 28);
    b.windowX(31, 0.9, 6.6, zF + wt / 2, 24);

    b.wallX(xL, xR, 0.5, 11.8, zB - wt / 2, wt, m.concrete);
    b.wallZ(zF + wt, zB - wt, 0.5, 11.8, xL + wt / 2, wt, m.hospitalBlue);
    b.wallZ(zF + wt, zB - wt, 0.5, 11.8, xR - wt / 2, wt, m.hospitalBlue);

    // Stepped Wave Roof + Yellow Corporate Canopy + Glowing Signage Tower
    b.box([0, 12.2, 6], [101, 0.9, 61], m.hospitalBlue);
    b.box([0, 13.6, -12], [44, 1.8, 22], m.hospitalBlue);
    b.box([0, 14.2, -23.2], [40, 0.45, 0.3], m.yellow);
    b.box([0, 14.8, -23.3], [32, 0.45, 0.25], m.ledBlue, { lod: 'detail' });
    b.box([0, 7.0, -28.5], [88, 0.42, 12], m.yellow);
    for (const cx of [-40, -20, 20, 40]) {
      b.cylinder([cx, 3.5, -33.5], 0.36, 7.0, 0.36, m.hospitalBlue);
      b.registerPropCollider({ kind: 'capsule', x: cx, z: -33.5, radius: 0.38, yMin: 0, yMax: 7.0, category: 'column', cameraBlocks: false });
    }

    this._cartCorral(b, -46, -38);
    this._cartCorral(b, 0, -40);
    this._cartCorral(b, 46, -38);
    this._loadingDocksAndWaste(b, 0, 35, 4);
    b.rooftopPlant(0, 13.2, 18, 52, 26, true);

    b.parkingLot(-74, -64, 136, 46, { cols: 28, rows: 2, accessibleCount: 4 });
    b.parkingLot(74, -64, 136, 46, { cols: 28, rows: 2, accessibleCount: 4 });
    b.planter(0, -64, 10, 40, true, 92);

    b.buildWalkableInterior({
      xL,
      xR,
      zF,
      zB,
      yFloor: 0.50,
      wallTopY: 11.8,
      wt,
      doorOpenings: [{ cx: -7, width: 11 }, { cx: 7, width: 11 }],
      counter: { cx: 0, cz: 24.0, width: 15.0, depth: 1.6, height: 1.12, material: m.hospitalBlue },
      aisles: [
        { cx: -30, cz: 3.0, width: 2.2, depth: 20.0, height: 2.3, material: m.hospitalBlue },
        { cx: -15, cz: 3.0, width: 2.2, depth: 20.0, height: 2.3, material: m.hospitalBlue },
        { cx: 15, cz: 3.0, width: 2.2, depth: 20.0, height: 2.3, material: m.hospitalBlue },
        { cx: 30, cz: 3.0, width: 2.2, depth: 20.0, height: 2.3, material: m.hospitalBlue }
      ],
      npcSpec: { localX: 0, localZ: 25.6, variant: 'male' }
    });
    return b.finalizeParcel();
  }

  // 3. Nova Compra Hiper (NE-Outer, Terraced Timber & MedicalGreen Contemporary Hypermarket, 104x60m)
  buildNovaCompra(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    b.interactiveStore = true;
    const m = this.m;

    b.box([0, 0.03, -58], [344, 0.06, 68], m.paving);
    b.box([0, 0.25, 6], [106, 0.50, 62], m.stone);
    b.walkableBox(0, 6, 106, 62, 0.50, 'plinth');
    b.stepsX(0, -30, -25, 34, 0, 0.50, 3);
    b.accessibilityRamp(26, -27, 4.0, 7.5, 0.50, -1);

    const xL = -52, xR = 52, zF = -24, zB = 36, wt = 0.44;
    b.segmentedWallX(xL, xR, 0.5, 12.2, zF + wt / 2, wt, m.cream, [
      { x0: -46, x1: -20, y0: 0.9, y1: 6.8 },
      { x0: -16, x1: 16, y0: 0.5, y1: 8.8 },
      { x0: 20, x1: 46, y0: 0.9, y1: 6.8 }
    ]);
    b.windowX(-33, 0.9, 6.8, zF + wt / 2, 26);
    b.automaticDoorsX(-8, 0.5, 5.4, zF + wt / 2, 12, m.medicalGreen);
    b.automaticDoorsX(8, 0.5, 5.4, zF + wt / 2, 12, m.medicalGreen);
    b.windowX(0, 5.6, 8.8, zF + wt / 2, 30);
    b.windowX(33, 0.9, 6.8, zF + wt / 2, 26);

    b.wallX(xL, xR, 0.5, 12.2, zB - wt / 2, wt, m.cream);
    b.wallZ(zF + wt, zB - wt, 0.5, 12.2, xL + wt / 2, wt, m.cream);
    b.wallZ(zF + wt, zB - wt, 0.5, 12.2, xR - wt / 2, wt, m.cream);

    // Timber louver facade bands & Double-Tier Cantilevered Green/Wood Roof
    for (let lx = -50; lx <= 50; lx += 5.0) {
      b.box([lx, 9.8, zF - 0.3], [0.28, 3.6, 0.6], m.treatedWood, { lod: 'detail' });
    }
    b.box([0, 12.7, 6], [108, 1.0, 64], m.medicalGreen);
    b.box([0, 14.0, -18], [52, 1.4, 16], m.treatedWood);
    b.box([0, 14.2, -26.2], [36, 0.45, 0.28], m.ledGreen, { lod: 'detail' });
    b.box([0, 7.2, -29.5], [96, 0.45, 12], m.treatedWood);
    for (const cx of [-44, -22, 22, 44]) {
      b.cylinder([cx, 3.6, -34.5], 0.38, 7.2, 0.38, m.marble);
      b.registerPropCollider({ kind: 'capsule', x: cx, z: -34.5, radius: 0.40, yMin: 0, yMax: 7.2, category: 'column', cameraBlocks: false });
    }
    b.serviceDoorX(-28, 0.5, 3.0, zB - wt / 2, 2.2, { rotationY: Math.PI });

    this._cartCorral(b, -48, -40);
    this._cartCorral(b, 48, -40);
    this._loadingDocksAndWaste(b, 0, 36, 4);
    b.rooftopPlant(0, 13.4, 16, 56, 26, true);

    b.parkingLot(-72, -64, 132, 46, { cols: 26, rows: 2, accessibleCount: 4 });
    b.parkingLot(72, -64, 132, 46, { cols: 26, rows: 2, accessibleCount: 4 });
    b.planter(0, -64, 10, 40, true, 93);

    b.buildWalkableInterior({
      xL,
      xR,
      zF,
      zB,
      yFloor: 0.50,
      wallTopY: 12.2,
      wt,
      doorOpenings: [{ cx: -8, width: 12 }, { cx: 8, width: 12 }],
      counter: { cx: 0, cz: 25.0, width: 16.0, depth: 1.6, height: 1.12, material: m.medicalGreen },
      aisles: [
        { cx: -32, cz: 3.0, width: 2.2, depth: 20.0, height: 2.3, material: m.treatedWood },
        { cx: -16, cz: 3.0, width: 2.2, depth: 20.0, height: 2.3, material: m.treatedWood },
        { cx: 16, cz: 3.0, width: 2.2, depth: 20.0, height: 2.3, material: m.treatedWood },
        { cx: 32, cz: 3.0, width: 2.2, depth: 20.0, height: 2.3, material: m.treatedWood }
      ],
      npcSpec: { localX: 0, localZ: 26.6, variant: 'female' }
    });
    return b.finalizeParcel();
  }

  buildAll(specs) {
    const builders = {
      supermarket_kwanza: spec => this.buildKwanza(spec),
      supermarket_supermais: spec => this.buildSuperMais(spec),
      supermarket_novacompra: spec => this.buildNovaCompra(spec)
    };
    const out = [];
    for (const spec of specs) {
      if (builders[spec.id]) out.push(builders[spec.id](spec));
    }
    return out;
  }
}
