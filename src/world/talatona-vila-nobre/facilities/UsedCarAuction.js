import { FacilityBuilder } from '../planning/BuildingPlacement.js';

export class UsedCarAuction {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  _drawWheelSculpture(b, cx, cy, cz, radius = 3.2) {
    const m = this.m;
    // Outer tire torus-like ring
    b.cylinder([cx, cy, cz], radius, 0.55, radius, m.black, { rotation: [Math.PI / 2, 0, 0], segments: 16 });
    b.cylinder([cx, cy, cz - 0.04], radius * 0.66, 0.62, radius * 0.66, m.aluminum, { rotation: [Math.PI / 2, 0, 0], segments: 14 });
    // 6 turbine spokes
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      b.box([cx, cy, cz - 0.22], [radius * 1.25, 0.24, 0.14], m.graphite, { rotation: [0, 0, a], lod: 'detail' });
    }
    b.cylinder([cx, cy, cz - 0.18], radius * 0.22, 0.42, radius * 0.22, m.ledBlue, { rotation: [Math.PI / 2, 0, 0], segments: 12, lod: 'detail' });
  }

  _drawV8Relief(b, cx, cy, cz) {
    const m = this.m;
    // Backing panel
    b.box([cx, cy, cz], [14, 7.2, 0.3], m.graphite);
    // Crankcase + angled V8 cylinder banks + 4 glowing exhaust headers each side
    b.box([cx, cy - 1.2, cz - 0.25], [2.4, 2.2, 0.4], m.aluminum, { lod: 'detail' });
    for (const sx of [-1, 1]) {
      b.box([cx + sx * 2.2, cy + 0.4, cz - 0.25], [3.6, 1.8, 0.42], m.metal, { rotation: [0, 0, sx * 0.68], lod: 'detail' });
      for (let i = 0; i < 4; i++) {
        b.box([cx + sx * (2.6 + i * 0.75), cy + 1.8 - i * 0.32, cz - 0.36], [0.22, 1.3, 0.20], m.ledBlue, { rotation: [0, 0, sx * 0.68], lod: 'detail' });
      }
    }
    b.box([cx, cy + 1.6, cz - 0.30], [3.4, 0.85, 0.36], m.ledWarm, { lod: 'detail' });
  }

  _drawVehicleSilhouette(b, cx, cy, cz, isSUV = false) {
    const m = this.m;
    b.box([cx, cy, cz], [16, 6.8, 0.3], m.graphite);
    // Lower chassis bar + front/rear stylized wheel arches
    b.box([cx, cy - 1.1, cz - 0.28], [11.6, 1.4, 0.24], m.aluminum, { lod: 'detail' });
    if (isSUV) {
      // Boxy adventure SUV cabin & roof rack motif
      b.box([cx + 0.5, cy + 0.5, cz - 0.28], [7.8, 1.8, 0.22], m.aluminum, { lod: 'detail' });
      b.box([cx + 0.5, cy + 1.6, cz - 0.32], [6.6, 0.22, 0.22], m.ledWarm, { lod: 'detail' });
      b.box([cx - 5.9, cy - 0.9, cz - 0.30], [0.4, 1.3, 0.24], m.warningOrange, { lod: 'detail' });
    } else {
      // Sleek luxury coupe fastback silhouette
      b.box([cx, cy + 0.35, cz - 0.28], [6.4, 1.15, 0.22], m.aluminum, { lod: 'detail' });
      b.box([cx - 4.4, cy - 0.55, cz - 0.32], [1.8, 0.28, 0.22], m.ledBlue, { lod: 'detail' });
      b.box([cx + 4.4, cy - 0.55, cz - 0.32], [1.8, 0.28, 0.22], m.ledRed, { lod: 'detail' });
    }
    for (const wx of [cx - 3.6, cx + 3.6]) {
      b.cylinder([wx, cy - 1.75, cz - 0.32], 1.15, 0.3, 1.15, m.black, { rotation: [Math.PI / 2, 0, 0], segments: 12, lod: 'detail' });
      b.cylinder([wx, cy - 1.75, cz - 0.40], 0.72, 0.32, 0.72, m.aluminum, { rotation: [Math.PI / 2, 0, 0], segments: 10, lod: 'detail' });
    }
  }

  build(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    // Parcel local X: [-190, +190] (380m), Z: [-98, +98] (196m)
    b.box([0, 0.03, -64], [356, 0.06, 62], m.paving);
    b.box([0, 0.03, 66], [356, 0.06, 54], m.paving);
    b.box([68, 0.03, 0], [42, 0.06, 178], m.asphalt); // Vehicle inspection & service loop

    // 1. Monumental Showroom Hall (Local X: [-44, +44] (88m), Z: [-24, +34] (58m), H = 15.5m)
    const xL = -44, xR = 44, zF = -24, zB = 34, wt = 0.42;
    b.box([0, 0.22, 5], [90, 0.44, 60], m.stone);
    b.walkableBox(0, 5, 90, 60, 0.44, 'plinth');
    b.stepsX(0, -29, -25, 22, 0, 0.44, 3);
    b.accessibilityRamp(-16, -27, 3.6, 7.0, 0.44, -1);

    // Steel Exoskeleton Portal Columns & Roof Beam
    for (let px = -43; px <= 43; px += 14.3) {
      b.box([px, 7.8, zF - 0.4], [0.85, 15.2, 0.95], m.black);
      b.box([px, 7.8, zB + 0.4], [0.85, 15.2, 0.95], m.black);
    }

    // Front Monumental Glazed Curtain Wall with wide 16m central automatic vehicle/public portal
    b.segmentedWallX(xL, xR, 0.44, 15.0, zF + wt / 2, wt, m.graphite, [
      { x0: -41, x1: -12, y0: 0.44, y1: 10.6 },
      { x0: -8, x1: 8, y0: 0.44, y1: 10.6 },
      { x0: 12, x1: 41, y0: 0.44, y1: 10.6 }
    ]);
    b.windowX(-26.5, 0.6, 10.5, zF + wt / 2, 29, { glassMaterial: m.reflectiveGlass });
    b.automaticDoorsX(0, 0.44, 6.2, zF + wt / 2, 16, m.stainlessSteel);
    b.windowX(0, 6.4, 10.5, zF + wt / 2, 16, { glassMaterial: m.smokedGlass });
    b.windowX(26.5, 0.6, 10.5, zF + wt / 2, 29, { glassMaterial: m.reflectiveGlass });

    // Side Walls with large showroom side glazing & East Inspection Drive-Through Portal
    b.segmentedWallZ(zF + wt, zB - wt, 0.44, 15.0, xL + wt / 2, wt, m.graphite, [
      { z0: -16, z1: 18, y0: 1.0, y1: 9.8 }
    ]);
    b.windowZ(xL + wt / 2, 1.0, 9.8, 1, 34);

    b.segmentedWallZ(zF + wt, zB - wt, 0.44, 15.0, xR - wt / 2, wt, m.graphite, [
      { z0: -16, z1: 6, y0: 1.0, y1: 9.8 },
      { z0: 12, z1: 24, y0: 0.44, y1: 5.2 } // Clear 12m wide Inspection Drive-Through Roll-Up Door!
    ]);
    b.windowZ(xR - wt / 2, 1.0, 9.8, -5, 22);
    b.box([xR - wt / 2, 5.3, 18], [0.55, 0.3, 12.2], m.warningOrange);

    // Rear Wall with mezzanine glazing + rear service bay door
    b.segmentedWallX(xL, xR, 0.44, 15.0, zB - wt / 2, wt, m.graphite, [
      { x0: -32, x1: -10, y0: 7.2, y1: 11.4 },
      { x0: 10, x1: 32, y0: 7.2, y1: 11.4 },
      { x0: -8, x1: 8, y0: 0.44, y1: 5.0 }
    ]);
    b.windowX(-21, 7.2, 11.4, zB - wt / 2, 22);
    b.windowX(21, 7.2, 11.4, zB - wt / 2, 22);

    // Roof Structure, Cantilevered Steel Blade Canopy & LED Fascia Strips
    b.box([0, 15.4, 5], [92, 0.9, 62], m.black);
    b.box([0, 15.9, -24.5], [92, 0.4, 0.4], m.ledBlue, { lod: 'detail' });
    b.box([0, 7.2, -29.5], [32, 0.55, 11], m.black);
    b.box([0, 7.55, -35.0], [32, 0.25, 0.3], m.ledWarm, { lod: 'detail' });
    b.cylinder([-14, 3.6, -34], 0.42, 7.2, 0.42, m.aluminum);
    b.cylinder([14, 3.6, -34], 0.42, 7.2, 0.42, m.aluminum);
    b.registerPropCollider({ kind: 'capsule', x: -14, z: -34, radius: 0.44, yMin: 0, yMax: 7.2, category: 'column', cameraBlocks: false });
    b.registerPropCollider({ kind: 'capsule', x: 14, z: -34, radius: 0.44, yMin: 0, yMax: 7.2, category: 'column', cameraBlocks: false });

    // 2. Thematic Automotive Sculptures & Reliefs on Facade & Interior
    this._drawWheelSculpture(b, 0, 11.8, zF - 0.8, 3.1);
    this._drawV8Relief(b, -26.5, 13.0, zF - 0.3);
    this._drawVehicleSilhouette(b, 26.5, 13.0, zF - 0.3, false);
    this._drawVehicleSilhouette(b, 0, 7.5, 28, true); // Interior rear exhibition wall SUV silhouette!

    // 3. Real-Scale Interior Spaces (Polished Concrete Showroom Floor, Turntable Stage, Reception Counter, Mezzanine)
    b.box([0, 0.45, 5], [86, 0.06, 56], m.polishedConcrete, { lod: 'medium' });
    b.serviceDoorX(-36, 0.44, 3.0, zB - wt / 2, 2.2, { rotationY: Math.PI });
    // Central Auction Turntable Stage (visible through main glass)
    b.cylinder([0, 0.65, -4], 9.0, 0.45, 9.0, m.darkGrey, { segments: 18 });
    b.cylinder([0, 0.90, -4], 8.6, 0.08, 8.6, m.ledBlue, { segments: 18, lod: 'detail' });
    // Reception & Auctioneer Desk + Rear Administrative Mezzanine Slab
    b.box([-24, 1.05, 6], [10, 1.2, 3.0], m.treatedWood);
    b.box([-24, 1.68, 6], [10.2, 0.14, 3.2], m.stainlessSteel, { lod: 'detail' });
    b.box([0, 6.2, 23], [84, 0.42, 20], m.concrete); // Admin & Meeting Mezzanine
    // External covered Vehicle Inspection Gantry on East Side (X: +56)
    b.box([56, 2.8, 18], [16, 0.36, 14], m.black);
    b.cylinder([63, 1.4, 12], 0.24, 2.8, 0.24, m.warningOrange);
    b.cylinder([63, 1.4, 24], 0.24, 2.8, 0.24, m.warningOrange);
    b.registerPropCollider({ kind: 'capsule', x: 63, z: 12, radius: 0.28, yMin: 0, yMax: 2.8, category: 'column', cameraBlocks: false });
    b.registerPropCollider({ kind: 'capsule', x: 63, z: 24, radius: 0.28, yMin: 0, yMax: 2.8, category: 'column', cameraBlocks: false });

    // 4. Display Lot Parking & Visitor Parking
    b.parkingLot(-104, -56, 122, 42, { cols: 24, rows: 2, accessibleCount: 2 }); // Front Featured Display Vehicles
    b.parkingLot(104, -56, 122, 42, { cols: 24, rows: 2, accessibleCount: 4 });  // Customer Parking
    b.parkingLot(0, 68, 196, 40, { cols: 44, rows: 2, accessibleCount: 0 });     // Rear Auction Inventory Lot
    b.planter(-36, -34, 16, 5, true, 70);
    b.planter(36, -34, 16, 5, true, 71);
    b.rooftopPlant(0, 15.9, 12, 34, 22, true);

    b.registerLocalCollider('showroom', [0, 7.8, 5], [45, 7.8, 30]);
    return b.finalizeParcel();
  }
}
