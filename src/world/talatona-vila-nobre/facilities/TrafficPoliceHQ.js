import { FacilityBuilder } from '../planning/BuildingPlacement.js';

export class TrafficPoliceHQ {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.hierarchy = hierarchy;
  }

  build(spec) {
    const b = new FacilityBuilder(this.engine, this.m, this.hierarchy, spec);
    const m = this.m;

    // Total parcel local X: [-270, +270] (540m!), local Z: [-96, +96] (192m!)
    // WEST COMPOUND (X: [-264, -44]): Institutional HQ Building + Public Plaza + Guarded Gate
    // EAST COMPOUND (X: [-40, +264]): Giant Operational Patrol Fleet, Motorcycle Zone, Covered Bays, Inspection Gantries, & Walled Impound Yard

    // 1. Continuous Security Compound Asphalt & West Compound Paving (zero seam at X = -40)
    b.box([112, 0.025, 0], [304, 0.05, 182], m.asphalt);
    b.box([-152, 0.03, -52], [224, 0.06, 82], m.paving);
    b.box([-152, 0.025, 40], [224, 0.05, 102], m.paving);

    // HQ West Perimeter Security Wall (with main entrance gap X: [-174, -142] and patrol exit gap [-40, -18])
    b.wallX(-266, -174, 0, 2.2, -91, 0.35, m.concrete);
    b.wallX(-142, -40, 0, 2.2, -91, 0.35, m.concrete);
    b.wallZ(-91, 91, 0, 2.2, -266, 0.35, m.concrete);
    b.wallX(-266, 266, 0, 2.2, 91, 0.35, m.concrete);

    // 2. Main Traffic Police HQ Building (Local X: [-194, -120], Z: [-16, +26], 3 Floors, Height 15.5m)
    const xL = -194, xR = -120, zF = -16, zB = 26, wt = 0.42;
    b.box([-157, 0.28, 5], [76, 0.56, 44], m.concrete);
    b.walkableBox(-157, 5, 76, 44, 0.56, 'plinth');
    b.stepsX(-157, -21, -17, 16, 0, 0.56, 4);
    b.accessibilityRamp(-143, -19, 3.2, 6.5, 0.56, -1);

    for (let f = 0; f < 3; f++) {
      const fy0 = 0.56 + f * 4.4, fy1 = fy0 + 4.4;
      b.box([-157, fy0, 5], [75, 0.38, 43], m.concrete);
      const wy0 = fy0 + 0.9, wy1 = fy1 - 0.7;
      const frontOps = f === 0
        ? [
            { x0: -189, x1: -172, y0: wy0, y1: wy1 },
            { x0: -165, x1: -149, y0: fy0, y1: fy1 - 0.4 },
            { x0: -142, x1: -125, y0: wy0, y1: wy1 }
          ]
        : [
            { x0: -189, x1: -170, y0: wy0, y1: wy1 },
            { x0: -165, x1: -149, y0: wy0, y1: wy1 },
            { x0: -144, x1: -125, y0: wy0, y1: wy1 }
          ];
      b.segmentedWallX(xL, xR, fy0, fy1, zF + wt / 2, wt, f === 0 ? m.policeNavy : m.white, frontOps);
      if (f === 0) {
        b.windowX(-180.5, wy0, wy1, zF + wt / 2, 17);
        b.automaticDoorsX(-157, fy0, fy1 - 0.4, zF + wt / 2, 16, m.policeNavy);
        b.windowX(-133.5, wy0, wy1, zF + wt / 2, 17);
      } else {
        b.windowX(-179.5, wy0, wy1, zF + wt / 2, 19);
        b.windowX(-157, wy0, wy1, zF + wt / 2, 16);
        b.windowX(-134.5, wy0, wy1, zF + wt / 2, 19);
      }

      b.segmentedWallX(xL, xR, fy0, fy1, zB - wt / 2, wt, m.white, [
        { x0: -186, x1: -166, y0: wy0, y1: wy1 },
        { x0: -148, x1: -128, y0: wy0, y1: wy1 }
      ]);
      b.windowX(-176, wy0, wy1, zB - wt / 2, 20);
      b.windowX(-138, wy0, wy1, zB - wt / 2, 20);
      b.wallZ(zF + wt, zB - wt, fy0, fy1, xL + wt / 2, wt, m.policeNavy);
      b.wallZ(zF + wt, zB - wt, fy0, fy1, xR - wt / 2, wt, m.policeNavy);
    }

    // Institutional Navy Canopy, Police LED Beacon Band & Rooftop Comms Mast
    b.box([-157, 14.3, 5], [76, 1.0, 44], m.policeNavy);
    b.box([-157, 5.2, -22], [24, 0.45, 12], m.policeNavy);
    b.cylinder([-167.5, 2.6, -27], 0.36, 5.2, 0.36, m.aluminum);
    b.cylinder([-146.5, 2.6, -27], 0.36, 5.2, 0.36, m.aluminum);
    b.box([-157, 15.0, -16.8], [52, 0.35, 0.30], m.ledBlue, { lod: 'detail' });
    b.box([-157, 5.65, -28.0], [16, 0.45, 0.25], m.ledBlue, { lod: 'detail' });
    b.cylinder([-157, 18.8, 5], 0.25, 8.0, 0.25, m.aluminum, { tapered: true, bottomR: 1, topR: 0.4 });
    b.sphere([-157, 23.0, 5], [0.35, 0.35, 0.35], m.ledRed);
    b.rooftopPlant(-178, 14.85, 8, 20, 14, true);

    // 3. Security Guardhouse & Controlled Access Gate at Front HQ Drive (X: -158, Z: -86)
    b.box([-169, 0.06, -86], [5.4, 0.12, 4.6], m.concrete);
    b.segmentedWallX(-171.7, -166.3, 0.12, 3.6, -88.15, 0.28, m.policeNavy, [{ x0: -170.9, x1: -167.1, y0: 1.3, y1: 2.8 }]);
    b.segmentedWallX(-171.7, -166.3, 0.12, 3.6, -83.85, 0.28, m.policeNavy, [{ x0: -169.6, x1: -168.4, y0: 0.12, y1: 2.4 }]);
    b.wallZ(-88.3, -83.7, 0.12, 3.6, -171.56, 0.28, m.policeNavy);
    b.wallZ(-88.3, -83.7, 0.12, 3.6, -166.44, 0.28, m.policeNavy);
    b.box([-169, 3.8, -86], [6.4, 0.4, 5.4], m.white);
    b.windowX(-169, 1.3, 2.8, -88.15, 3.8);
    b.serviceDoorX(-169, 0.12, 2.4, -83.85, 1.2, { rotationY: Math.PI, type: 'technical_door' });
    b.serviceDoorX(-157, 0.56, 3.1, zB - wt / 2, 2.4, { rotationY: Math.PI, type: 'technical_door' });
    // Boom barrier arms
    b.box([-164, 0.65, -86], [0.5, 1.3, 0.5], m.warningOrange);
    b.box([-158, 1.10, -86], [11.5, 0.14, 0.14], m.roadWhite);

    // Visitor Parking in West Forecourt
    b.parkingLot(-218, -56, 72, 34, { cols: 16, rows: 2, accessibleCount: 3 });
    b.parkingLot(-94, -56, 68, 34, { cols: 14, rows: 2, accessibleCount: 2 });
    b.planter(-214, 10, 26, 10, true, 50);

    // 4. GIANT OPERATIONAL PATROL & SERVICE FLEET ZONE (X: [-32, +114], Z: [-84, +84])
    // Central internal patrol road corridor at Z = 0 (20m wide) and Z = -46
    b.box([40, 0.025, -4], [142, 0.015, 0.18], m.yellow); // Double centerline

    // 36 Operational Patrol Vehicle Bays (North Patrol Lot)
    b.parkingLot(38, -56, 134, 48, { cols: 32, rows: 2, accessibleCount: 0 });
    // Covered Carport Canopies over 16 Priority Rapid-Response Patrol Bays (Z = -70)
    b.box([38, 4.4, -71], [110, 0.35, 9.5], m.policeNavy);
    for (let cx = -12; cx <= 88; cx += 20) {
      b.cylinder([cx, 2.2, -71], 0.24, 4.4, 0.24, m.aluminum);
    }

    // Motorcycle Enforcement Bays (20 compact yellow-striped stalls at X: [-28, +22], Z: [+28])
    b.parkingLot(-2, 26, 52, 22, { cols: 20, rows: 2, accessibleCount: 0 });
    b.box([-2, 3.6, 26], [52, 0.25, 14], m.concrete);
    for (const mx of [-24, 0, 24]) {
      b.cylinder([mx, 1.8, 20], 0.18, 3.6, 0.18, m.metal);
      b.cylinder([mx, 1.8, 32], 0.18, 3.6, 0.18, m.metal);
    }

    // 5. VEHICLE INSPECTION STATION (X: [+58, +108], Z: [+46])
    b.box([83, 0.12, 48], [48, 0.24, 24], m.concrete);
    b.walkableBox(83, 48, 48, 24, 0.24, 'plinth');
    for (let ix = 65; ix <= 101; ix += 12) {
      b.box([ix - 5, 2.8, 48], [0.4, 5.6, 18], m.warningOrange);
      b.box([ix + 5, 2.8, 48], [0.4, 5.6, 18], m.warningOrange);
      b.box([ix, 5.7, 48], [10.6, 0.45, 18.4], m.metal);
      b.box([ix, 5.2, 39.0], [4.5, 0.28, 0.22], m.ledWarm, { lod: 'detail' });
    }

    // 6. PHYSICALLY SEGREGATED IMPOUND VEHICLE YARD (ZONA DE VEÍCULOS APREENDIDOS, X: [+124, +264], Z: [-88, +88])
    // High security wall separating Impound Yard from Operational Fleet!
    b.wallZ(-88, -14, 0, 2.8, 122, 0.42, m.concrete);
    b.wallZ(14, 88, 0, 2.8, 122, 0.42, m.concrete); // Controlled 28m gated passage at Z [-14, +14]
    b.wallX(122, 266, 0, 2.8, -88, 0.42, m.concrete);
    b.wallZ(-88, 88, 0, 2.8, 266, 0.42, m.concrete);
    // Impound Yard Control Kiosk & Sliding Gate
    b.box([122, 1.8, -18], [5.0, 3.6, 4.4], m.policeNavy);
    b.box([122, 1.3, 0], [0.22, 2.4, 24], m.warningOrange);
    // 44 Impound Vehicle Storage Bays + Release/Reception Apron
    b.parkingLot(194, -52, 128, 52, { cols: 24, rows: 2, accessibleCount: 0 });
    b.parkingLot(194, 48, 128, 52, { cols: 24, rows: 2, accessibleCount: 0 });
    // Impound Yard Floodlight Masts
    for (const fx of [146, 242]) {
      for (const fz of [-52, 48]) {
        b.cylinder([fx, 6.5, fz], 0.22, 13.0, 0.22, m.metal, { tapered: true, bottomR: 1, topR: 0.5 });
        b.box([fx, 13.2, fz], [2.4, 0.4, 1.0], m.ledWarm, { lod: 'detail' });
      }
    }

    // Front Operational Gate Access (X: [+12, +48], Z: -91)
    b.wallX(-40, 12, 0, 2.2, -91, 0.35, m.concrete);
    b.wallX(48, 122, 0, 2.2, -91, 0.35, m.concrete);
    b.box([10, 0.06, -88], [4.5, 0.12, 4.0], m.concrete);
    b.segmentedWallX(7.75, 12.25, 0.12, 3.6, -89.85, 0.26, m.policeNavy, [{ x0: 8.6, x1: 11.4, y0: 1.3, y1: 2.7 }]);
    b.segmentedWallX(7.75, 12.25, 0.12, 3.6, -86.15, 0.26, m.policeNavy, [{ x0: 9.4, x1: 10.6, y0: 0.12, y1: 2.4 }]);
    b.wallZ(-90.0, -86.0, 0.12, 3.6, 7.88, 0.26, m.policeNavy);
    b.wallZ(-90.0, -86.0, 0.12, 3.6, 12.12, 0.26, m.policeNavy);
    b.box([10, 3.7, -88], [5.2, 0.36, 4.6], m.white);
    b.windowX(10, 1.3, 2.7, -89.85, 2.8);
    b.serviceDoorX(10, 0.12, 2.4, -86.15, 1.2, { rotationY: Math.PI, type: 'technical_door' });
    b.box([30, 1.1, -91], [32, 0.14, 0.14], m.warningOrange);

    // Colliders
    b.registerLocalCollider('hq_building', [-157, 7.5, 5], [37.5, 7.5, 21.5]);
    b.registerLocalCollider('impound_wall_n', [194, 1.4, -88], [72, 1.4, 0.6]);
    b.registerLocalCollider('impound_wall_e', [266, 1.4, 0], [0.6, 1.4, 88]);
    b.registerLocalCollider('impound_wall_w_n', [122, 1.4, -51], [0.6, 1.4, 37]);
    b.registerLocalCollider('impound_wall_w_s', [122, 1.4, 51], [0.6, 1.4, 37]);
    b.registerLocalCollider('sec_wall_nw', [-220, 1.1, -91], [46, 1.1, 0.25], 'wall', ['solid', 'wall']);
    b.registerLocalCollider('sec_wall_nc', [-91, 1.1, -91], [51, 1.1, 0.25], 'wall', ['solid', 'wall']);
    b.registerLocalCollider('sec_wall_w', [-266, 1.1, 0], [0.25, 1.1, 91], 'wall', ['solid', 'wall']);
    b.registerLocalCollider('sec_wall_s', [0, 1.1, 91], [266, 1.1, 0.25], 'wall', ['solid', 'wall']);
    b.registerLocalCollider('sec_wall_ne1', [-14, 1.1, -91], [26, 1.1, 0.25], 'wall', ['solid', 'wall']);
    b.registerLocalCollider('sec_wall_ne2', [85, 1.1, -91], [37, 1.1, 0.25], 'wall', ['solid', 'wall']);
    b.registerLocalCollider('guardhouse_west', [-169, 1.8, -86], [2.75, 1.8, 2.35]);
    b.registerLocalCollider('guardhouse_east', [10, 1.8, -88], [2.3, 1.8, 2.05]);
    b.registerLocalCollider('impound_kiosk', [122, 1.8, -18], [2.5, 1.8, 2.2]);
    b.registerPropCollider({ kind: 'obb', center: [-164, 0.65, -86], halfExtents: [0.3, 0.65, 0.3], category: 'barrier', cameraBlocks: false });
    b.registerPropCollider({ kind: 'capsule', x: -167.5, z: -27, radius: 0.40, yMin: 0, yMax: 5.2, category: 'column', cameraBlocks: false });
    b.registerPropCollider({ kind: 'capsule', x: -146.5, z: -27, radius: 0.40, yMin: 0, yMax: 5.2, category: 'column', cameraBlocks: false });
    for (let cx = -12; cx <= 88; cx += 20) {
      b.registerPropCollider({ kind: 'capsule', x: cx, z: -71, radius: 0.28, yMin: 0, yMax: 4.4, category: 'column', cameraBlocks: false });
    }
    for (const mx of [-24, 0, 24]) {
      b.registerPropCollider({ kind: 'capsule', x: mx, z: 20, radius: 0.22, yMin: 0, yMax: 3.6, category: 'column', cameraBlocks: false });
      b.registerPropCollider({ kind: 'capsule', x: mx, z: 32, radius: 0.22, yMin: 0, yMax: 3.6, category: 'column', cameraBlocks: false });
    }
    for (let ix = 65; ix <= 101; ix += 12) {
      b.registerPropCollider({ kind: 'obb', center: [ix - 5, 2.8, 48], halfExtents: [0.22, 2.8, 9.0], category: 'structure', cameraBlocks: false });
      b.registerPropCollider({ kind: 'obb', center: [ix + 5, 2.8, 48], halfExtents: [0.22, 2.8, 9.0], category: 'structure', cameraBlocks: false });
    }
    for (const fx of [146, 242]) {
      for (const fz of [-52, 48]) {
        b.registerPropCollider({ kind: 'capsule', x: fx, z: fz, radius: 0.26, yMin: 0, yMax: 13.0, category: 'streetlight', cameraBlocks: false });
      }
    }

    return b.finalizeParcel();
  }
}
