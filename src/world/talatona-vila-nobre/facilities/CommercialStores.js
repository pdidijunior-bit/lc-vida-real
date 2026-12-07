import { FacilityBuilder } from '../planning/BuildingPlacement.js';

export class CommercialStores {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  // 1. Loja de Eletrónica e Tecnologia: Kwanza Tech
  buildTechStore(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    b.box([0, 0.03, -44], [102, 0.06, 52], m.paving);
    b.box([0, 0.18, 2], [34, 0.36, 26], m.concrete);
    b.walkableBox(0, 2, 34, 26, 0.36, 'plinth');
    b.stepsX(2, -14, -10.8, 10, 0, 0.36, 2);

    // 2-story sleek graphite & aluminum cube with cantilevered glass display prism
    const xL = -16, xR = 16, zF = -10, zB = 14, wt = 0.36;
    b.segmentedWallX(xL, xR, 0.36, 8.8, zF + wt / 2, wt, m.graphite, [
      { x0: -13, x1: -3, y0: 0.7, y1: 4.4 },
      { x0: -2, x1: 6, y0: 0.36, y1: 4.5 },
      { x0: 7, x1: 13, y0: 5.0, y1: 8.0 }
    ]);
    b.windowX(-8, 0.7, 4.4, zF + wt / 2, 10, { glassMaterial: m.smokedGlass, frameMaterial: m.stainlessSteel });
    b.automaticDoorsX(2, 0.36, 4.5, zF + wt / 2, 8, m.ledBlue);
    b.windowX(10, 5.0, 8.0, zF + wt / 2, 6, { glassMaterial: m.smokedGlass });
    b.serviceDoorX(-10, 0.36, 2.8, zB - wt / 2, 1.8, { rotationY: Math.PI });
    b.wallX(xL, xR, 0.36, 8.8, zB - wt / 2, wt, m.graphite);
    b.wallZ(zF + wt, zB - wt, 0.36, 8.8, xL + wt / 2, wt, m.graphite);
    b.wallZ(zF + wt, zB - wt, 0.36, 8.8, xR - wt / 2, wt, m.graphite);

    // Cantilevered metal blade canopy & illuminated vertical Tech Totem
    b.box([0, 9.1, 2], [35, 0.6, 27], m.aluminum);
    b.box([0, 4.9, -12.5], [22, 0.35, 5], m.black);
    b.box([0, 9.5, -11.4], [24, 0.35, 0.25], m.ledBlue, { lod: 'detail' });
    b.box([-18, 5.2, -14], [2.4, 10.4, 1.4], m.black);
    b.box([-18, 6.8, -14.8], [1.6, 5.4, 0.16], m.ledBlue, { lod: 'detail' });

    b.parkingLot(4, -44, 68, 32, { cols: 16, rows: 2, accessibleCount: 2 });
    b.planter(24, -14, 10, 4, false, 81);
    b.registerLocalCollider('store', [0, 4.5, 2], [17, 4.5, 13]);
    return b.finalizeParcel();
  }

  // 2. Loja de Mobiliário e Decoração: Casa Nobre Mobiliário
  buildFurnitureStore(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    b.box([0, 0.03, -44], [154, 0.06, 52], m.paving);
    b.box([0, 0.20, 4], [48, 0.40, 30], m.stone);
    b.walkableBox(0, 4, 48, 30, 0.40, 'plinth');
    b.stepsX(0, -14, -10.5, 18, 0, 0.40, 3);
    b.accessibilityRamp(-12, -13, 3.0, 5.0, 0.40, -1);

    // Double-height gallery in sand plaster + vertical timber louvers + panoramic vitrines
    const xL = -23, xR = 23, zF = -10, zB = 18, wt = 0.38;
    b.segmentedWallX(xL, xR, 0.4, 9.8, zF + wt / 2, wt, m.sand, [
      { x0: -20, x1: -6, y0: 0.6, y1: 8.4 },
      { x0: -4, x1: 4, y0: 0.4, y1: 4.8 },
      { x0: 6, x1: 20, y0: 0.6, y1: 8.4 }
    ]);
    b.windowX(-13, 0.6, 8.4, zF + wt / 2, 14);
    b.automaticDoorsX(0, 0.4, 4.8, zF + wt / 2, 8, m.wood);
    b.windowX(13, 0.6, 8.4, zF + wt / 2, 14);
    // Warm showroom display lighting visible inside vitrines
    b.box([-13, 2.2, zF + 4.5], [10, 1.8, 0.25], m.ledWarm, { lod: 'detail' });
    b.box([13, 2.2, zF + 4.5], [10, 1.8, 0.25], m.ledWarm, { lod: 'detail' });

    b.wallX(xL, xR, 0.4, 9.8, zB - wt / 2, wt, m.sand);
    b.wallZ(zF + wt, zB - wt, 0.4, 9.8, xL + wt / 2, wt, m.sand);
    b.wallZ(zF + wt, zB - wt, 0.4, 9.8, xR - wt / 2, wt, m.sand);

    // Vertical wood brise-soleil crown & entrance canopy
    for (let lx = -22; lx <= 22; lx += 2.2) {
      b.box([lx, 8.9, zF - 0.3], [0.18, 2.2, 0.45], m.treatedWood, { lod: 'detail' });
    }
    b.box([0, 10.1, 4], [49, 0.6, 32], m.treatedWood);
    b.box([0, 5.2, -13.5], [16, 0.35, 7], m.treatedWood);
    b.box([0, 10.6, -12.0], [20, 0.4, 0.25], m.ledWarm, { lod: 'detail' });
    b.serviceDoorX(-16, 0.4, 2.9, zB - wt / 2, 2.0, { rotationY: Math.PI });

    // Rear Furniture Delivery Dock
    b.box([0, 0.6, 23], [14, 1.2, 8], m.concrete);

    b.parkingLot(0, -44, 98, 34, { cols: 20, rows: 2, accessibleCount: 2 });
    b.planter(-34, -14, 14, 5, true, 82);
    b.planter(34, -14, 14, 5, true, 83);
    b.registerLocalCollider('store', [0, 5.0, 4], [24, 5.0, 15]);
    return b.finalizeParcel();
  }

  // 3. Loja de Vestuário: Atelier Moda & Estilo
  buildApparelStore(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    b.box([0, 0.03, -44], [128, 0.06, 52], m.paving);
    b.box([0, 0.20, 2], [38, 0.40, 28], m.stone);
    b.walkableBox(0, 2, 38, 28, 0.40, 'plinth');
    b.stepsX(0, -15, -11.8, 12, 0, 0.40, 3);

    const xL = -18, xR = 18, zF = -11, zB = 15, wt = 0.36;
    b.segmentedWallX(xL, xR, 0.4, 9.4, zF + wt / 2, wt, m.white, [
      { x0: -14, x1: -6, y0: 0.7, y1: 7.4 },
      { x0: -4, x1: 4, y0: 0.4, y1: 5.2 },
      { x0: 6, x1: 14, y0: 0.7, y1: 7.4 }
    ]);
    b.windowX(-10, 0.7, 7.4, zF + wt / 2, 8, { frameMaterial: m.gold, glassMaterial: m.reflectiveGlass });
    b.automaticDoorsX(0, 0.4, 5.2, zF + wt / 2, 8, m.gold);
    b.windowX(10, 0.7, 7.4, zF + wt / 2, 8, { frameMaterial: m.gold, glassMaterial: m.reflectiveGlass });
    b.wallX(xL, xR, 0.4, 9.4, zB - wt / 2, wt, m.white);
    b.wallZ(zF + wt, zB - wt, 0.4, 9.4, xL + wt / 2, wt, m.white);
    b.wallZ(zF + wt, zB - wt, 0.4, 9.4, xR - wt / 2, wt, m.white);

    // Tall travertine/marble fins & gold boutique portal crown
    for (const fx of [-17, -5, 5, 17]) {
      b.box([fx, 4.9, zF - 0.45], [0.9, 9.0, 1.1], m.marble);
    }
    b.box([0, 9.7, 2], [39, 0.65, 29], m.stone);
    b.box([0, 10.1, -12.6], [39, 0.28, 0.3], m.gold);
    b.box([0, 6.2, -13.2], [12, 0.32, 4.6], m.gold);
    b.box([0, 10.6, -12.4], [18, 0.38, 0.22], m.ledWarm, { lod: 'detail' });

    b.parkingLot(0, -44, 86, 34, { cols: 18, rows: 2, accessibleCount: 2 });
    b.planter(-26, -16, 12, 4, true, 84);
    b.planter(26, -16, 12, 4, true, 85);
    b.registerLocalCollider('store', [0, 4.9, 2], [19, 4.9, 14]);
    return b.finalizeParcel();
  }

  // 4. Loja de Conveniência e Serviços Vila Nobre
  buildConvenienceStore(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    b.box([0, 0.03, -42], [134, 0.06, 52], m.paving);
    b.box([0, 0.16, 2], [34, 0.32, 24], m.concrete);
    b.walkableBox(0, 2, 34, 24, 0.32, 'plinth');
    b.stepsX(1, -13, -9.8, 12, 0, 0.32, 2);

    const xL = -16, xR = 16, zF = -9, zB = 13, wt = 0.34;
    b.segmentedWallX(xL, xR, 0.32, 6.2, zF + wt / 2, wt, m.cream, [
      { x0: -13, x1: -4, y0: 0.8, y1: 4.2 },
      { x0: -3, x1: 5, y0: 0.32, y1: 4.2 },
      { x0: 7, x1: 13, y0: 0.8, y1: 4.2 }
    ]);
    b.windowX(-8.5, 0.8, 4.2, zF + wt / 2, 9);
    b.automaticDoorsX(1, 0.32, 4.2, zF + wt / 2, 8, m.medicalGreen);
    b.windowX(10, 0.8, 4.2, zF + wt / 2, 6);
    b.wallX(xL, xR, 0.32, 6.2, zB - wt / 2, wt, m.cream);
    b.wallZ(zF + wt, zB - wt, 0.32, 6.2, xL + wt / 2, wt, m.cream);
    b.wallZ(zF + wt, zB - wt, 0.32, 6.2, xR - wt / 2, wt, m.cream);

    // Wide shaded front walkway awning + service/ATM wall alcove + colorful roof band
    b.box([0, 4.6, -12.5], [34, 0.32, 7.2], m.ceramic);
    for (const cx of [-15, -5, 7, 15]) {
      b.cylinder([cx, 2.3, -15.6], 0.20, 4.6, 0.20, m.stainlessSteel);
      b.registerPropCollider({ kind: 'capsule', x: cx, z: -15.6, radius: 0.24, yMin: 0, yMax: 4.6, category: 'column', cameraBlocks: false });
    }
    b.serviceDoorX(-10, 0.32, 2.6, zB - wt / 2, 1.6, { rotationY: Math.PI });
    b.box([0, 6.6, 2], [35, 0.75, 25], m.medicalGreen);
    b.box([0, 7.2, -10.4], [22, 0.38, 0.25], m.ledGreen, { lod: 'detail' });
    b.bench(-10, -13, 0);

    b.parkingLot(0, -42, 88, 32, { cols: 18, rows: 2, accessibleCount: 2 });
    b.registerLocalCollider('store', [0, 3.4, 2], [17, 3.4, 12]);
    return b.finalizeParcel();
  }

  buildAll(specs) {
    const builders = {
      store_tech: spec => this.buildTechStore(spec),
      store_furniture: spec => this.buildFurnitureStore(spec),
      store_apparel: spec => this.buildApparelStore(spec),
      store_convenience: spec => this.buildConvenienceStore(spec)
    };
    const out = [];
    for (const spec of specs) {
      if (builders[spec.id]) out.push(builders[spec.id](spec));
    }
    return out;
  }
}
