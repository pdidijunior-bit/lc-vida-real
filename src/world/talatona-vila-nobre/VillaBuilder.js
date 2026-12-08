import { SpatialTransform } from '../../core/WorldSpace.js';
import { createRandom } from '../../core/Random.js';
import { DoorBuilder } from './architecture/DoorBuilder.js';
import { MailboxBuilder } from './architecture/MailboxBuilder.js';

export class VillaBuilder {
  constructor(origin, dimensions, options = {}) {
    this.origin = origin;
    this.dimensions = dimensions;
    this.rotationY = options.rotationY ?? 0;
    this.transform = new SpatialTransform(
      [origin.x, origin.y ?? 0, origin.z],
      [0, this.rotationY, 0],
      [1, 1, 1]
    );
    this.style = options.style;
    this.materials = options.materials;
    this.geometry = options.geometry;
    this.chunk = options.chunk ?? 'world';
    this.id = options.id ?? 'V000';
    this.components = [];
    this.mailbox = null;
  }

  addComponent(component, localPosition = [0, 0, 0]) {
    component.localPosition = localPosition;
    const localRotation = component.localRotation ?? [0, 0, 0];
    const localScale = component.localScale ?? [1, 1, 1];
    component.worldMatrix = this.transform.composeChild(localPosition, localRotation, localScale);
    this.components.push(component);
    return component;
  }

  getComponents() {
    return this.components;
  }

  _box(group, center, size, material, options = {}) {
    return this.addComponent(
      {
        id: `${this.id}_${group}_${this.components.length}`,
        group,
        geometry: options.geometry ?? this.geometry.cube(),
        material,
        localRotation: options.rotation ?? [0, 0, 0],
        localScale: [size[0] / 2, size[1] / 2, size[2] / 2],
        lod: options.lod ?? 'primary'
      },
      center
    );
  }

  _wallX(group, x0, x1, y0, y1, z, thickness, material) {
    const w = x1 - x0;
    const h = y1 - y0;
    if (w <= 0.02 || h <= 0.02) return;
    this._box(group, [(x0 + x1) / 2, (y0 + y1) / 2, z], [w, h, thickness], material);
  }

  _wallZ(group, z0, z1, y0, y1, x, thickness, material) {
    const d = z1 - z0;
    const h = y1 - y0;
    if (d <= 0.02 || h <= 0.02) return;
    this._box(group, [x, (y0 + y1) / 2, (z0 + z1) / 2], [thickness, h, d], material);
  }

  _segmentedWallX(group, xStart, xEnd, yBottom, yTop, z, thickness, material, openings = []) {
    const sorted = [...openings].sort((a, b) => a.x0 - b.x0);
    let cursor = xStart;
    for (const op of sorted) {
      if (op.x0 > cursor) this._wallX(group, cursor, op.x0, yBottom, yTop, z, thickness, material);
      if (op.y0 > yBottom) this._wallX(group, op.x0, op.x1, yBottom, op.y0, z, thickness, material);
      if (op.y1 < yTop) this._wallX(group, op.x0, op.x1, op.y1, yTop, z, thickness, material);
      cursor = op.x1;
    }
    if (cursor < xEnd) this._wallX(group, cursor, xEnd, yBottom, yTop, z, thickness, material);
  }

  _segmentedWallZ(group, zStart, zEnd, yBottom, yTop, x, thickness, material, openings = []) {
    const sorted = [...openings].sort((a, b) => a.z0 - b.z0);
    let cursor = zStart;
    for (const op of sorted) {
      if (op.z0 > cursor) this._wallZ(group, cursor, op.z0, yBottom, yTop, x, thickness, material);
      if (op.y0 > yBottom) this._wallZ(group, op.z0, op.z1, yBottom, op.y0, x, thickness, material);
      if (op.y1 < yTop) this._wallZ(group, op.z0, op.z1, op.y1, yTop, x, thickness, material);
      cursor = op.z1;
    }
    if (cursor < zEnd) this._wallZ(group, cursor, zEnd, yBottom, yTop, x, thickness, material);
  }

  // Window assembly with uniform dark-tint residential glass, bronze-anthracite frame, and outward stone sill + header
  _windowX(cx, y0, y1, z, width, withMullion = true, outDir = -1) {
    const m = this.materials;
    const h = y1 - y0;
    const cy = (y0 + y1) / 2;
    const darkGlass = m.residentialDarkTintGlass ?? m.smokedGlass;
    const frameMat = m.residentialWindowFrame ?? m.darkGrey;
    this._box('Windows', [cx, cy, z], [width, h, 0.26], frameMat, {
      geometry: this.geometry.windowFrame(withMullion),
      lod: 'primary'
    });
    // Outward-facing stone sill (peitoril & pingadeira) + header lintel trim (verga)
    this._box('Windows', [cx, y0 - 0.045, z + outDir * 0.09], [width + 0.28, 0.10, 0.38], m.stone, { lod: 'medium' });
    this._box('Windows', [cx, y1 + 0.04, z + outDir * 0.06], [width + 0.22, 0.08, 0.28], m.stone, { lod: 'medium' });
    // Full-aperture glassPane: _box divides size by 2 once, so [width - 0.10, h - 0.10] fills 100% of frame opening
    this._box('Windows', [cx, cy, z], [width - 0.10, h - 0.10, 1], darkGlass, {
      geometry: this.geometry.glassPane(),
      lod: 'primary'
    });
  }

  _windowZ(x, y0, y1, cz, depth, outDir = -1) {
    const m = this.materials;
    const h = y1 - y0;
    const cy = (y0 + y1) / 2;
    const darkGlass = m.residentialDarkTintGlass ?? m.smokedGlass;
    const frameMat = m.residentialWindowFrame ?? m.darkGrey;
    this._box('Windows', [x, cy, cz], [depth, h, 0.26], frameMat, {
      geometry: this.geometry.windowFrame(true),
      rotation: [0, Math.PI / 2, 0],
      lod: 'primary'
    });
    this._box('Windows', [x + outDir * 0.09, y0 - 0.045, cz], [0.38, 0.10, depth + 0.26], m.stone, { lod: 'medium' });
    this._box('Windows', [x + outDir * 0.06, y1 + 0.04, cz], [0.28, 0.08, depth + 0.20], m.stone, { lod: 'medium' });
    this._box('Windows', [x, cy, cz], [depth - 0.10, h - 0.10, 1], darkGlass, {
      geometry: this.geometry.glassPane(),
      rotation: [0, Math.PI / 2, 0],
      lod: 'primary'
    });
  }

  buildVilla(lotNumber = 1, lotId = null) {
    const m = this.materials;
    const s = this.style;
    const resolvedLotId = lotId ?? `L${String(lotNumber).padStart(3, '0')}`;

    const xL = -16, xR = 16;
    const zF = -11, zB = 15;
    const wt = 0.36;

    // 1. FOUNDATION & STEPS (Y = 0 .. 0.45)
    this._box('Foundation', [0, 0.10, 2.0], [32.6, 0.20, 26.6], m.concrete);
    this._box('Foundation', [0, 0.32, 2.0], [32.1, 0.24, 26.1], m.stone);
    // Exterior plinth skirting (rodapé exterior) sealing ground-to-wall joint
    this._box('ExteriorFinishes', [-4.0, 0.54, zF - 0.03], [24.0, 0.20, 0.10], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [0, 0.54, zB + 0.03], [32.1, 0.20, 0.10], m.stone, { lod: 'medium' });

    // Social entrance steps (Z: -12.8 .. -11.0)
    this._box('Foundation', [-4.4, 0.08, -12.3], [4.6, 0.16, 1.4], m.stone);
    this._box('Foundation', [-4.4, 0.23, -11.8], [4.4, 0.16, 1.1], m.stone);
    this._box('Foundation', [-4.4, 0.37, -11.35], [4.2, 0.14, 0.8], m.paving);
    // Rear terrace slab
    this._box('Foundation', [-2.0, 0.22, 16.6], [16.0, 0.40, 3.2], m.paving);

    // 2. GROUND FLOOR STRUCTURE, VISIBLE INTERIOR DEPTH & WALLS (Y = 0.45 .. 4.55)
    const yG0 = 0.45, yG1 = 4.55;
    for (const cx of [xL + 0.22, -7.2, -1.6, 4.4, xR - 0.22]) {
      this._box('Structure', [cx, (yG0 + yG1) / 2, zF + 0.22], [0.46, yG1 - yG0, 0.46], m.concrete);
    }
    for (const cx of [xL + 0.22, -4.0, 6.0, xR - 0.22]) {
      this._box('Structure', [cx, (yG0 + yG1) / 2, zB - 0.22], [0.46, yG1 - yG0, 0.46], m.concrete);
    }

    // Interior structural floor & recessed dark neutral partition wall (prevents yellow light bleed)
    const interiorNeutral = m.residentialInteriorWarm ?? m.graphite;
    this._box('GroundFloor', [-4.2, 0.49, -5.0], [18.0, 0.08, 10.5], m.porcelain, { lod: 'detail' });
    this._box('GroundFloor', [-4.4, 2.50, -3.5], [22.0, 3.80, 0.24], interiorNeutral, { lod: 'detail' });

    // Front ground facade (Z = -11) with open windows, social portal door, and garage opening
    const frontOpeningsG = [
      { x0: -13.8, x1: -9.8, y0: 1.35, y1: 3.70 },
      { x0: -6.2, x1: -2.6, y0: 0.45, y1: 3.85 },
      { x0: -0.8, x1: 2.8, y0: 1.35, y1: 3.70 },
      { x0: 5.4, x1: 12.8, y0: 0.45, y1: 3.55 }
    ];
    this._segmentedWallX('GroundFloor', xL, xR, yG0, yG1, zF + wt / 2, wt, s.wall, frontOpeningsG);

    this._windowX(-11.8, 1.35, 3.70, zF + wt / 2, 4.0, true, -1);
    this._windowX(1.0, 1.35, 3.70, zF + wt / 2, 3.6, true, -1);

    // Modular Architectural Residential Social Door (recovered luxury proportions + separated profile)
    const doorStyle = lotNumber % 3 === 0 ? 'pivot_luxury' : lotNumber % 2 === 0 ? 'residential_classic' : 'double_door';
    DoorBuilder.buildDoor(this, {
      category: 'residential',
      group: 'Doors',
      type: doorStyle,
      cx: -4.4,
      y0: 0.45,
      y1: 3.85,
      z: zF + wt / 2,
      width: 3.6,
      thickness: wt,
      materials: m,
      geometry: this.geometry,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass,
      doubleLeaf: doorStyle !== 'pivot_luxury'
    });

    // Entrance porch canopy (alpendre) + support columns + column collars
    this._box('GroundFloor', [-4.4, 4.25, zF - 1.35], [5.8, 0.24, 2.8], s.accent);
    this._box('GroundFloor', [-7.0, 2.35, zF - 2.45], [0.34, 3.80, 0.34], m.stone);
    this._box('GroundFloor', [-1.8, 2.35, zF - 2.45], [0.34, 3.80, 0.34], m.stone);
    for (const px of [-7.0, -1.8]) {
      this._box('ExteriorFinishes', [px, 0.48, zF - 2.45], [0.46, 0.14, 0.46], m.stone, { lod: 'detail' });
      this._box('ExteriorFinishes', [px, 4.08, zF - 2.45], [0.46, 0.14, 0.46], m.aluminum, { lod: 'detail' });
    }

    // Rear ground wall (Z = 15) with detailed patio sliding glass doors & kitchen window
    const rearOpeningsG = [
      { x0: -12.4, x1: -7.6, y0: 0.45, y1: 3.65 },
      { x0: -4.2, x1: 1.4, y0: 0.45, y1: 3.65 },
      { x0: 6.2, x1: 10.8, y0: 1.45, y1: 3.65 }
    ];
    this._segmentedWallX('GroundFloor', xL, xR, yG0, yG1, zB - wt / 2, wt, s.wall, rearOpeningsG);
    DoorBuilder.buildDoor(this, {
      category: 'residential',
      group: 'Doors',
      type: 'sliding_glass',
      cx: -10.0,
      y0: 0.45,
      y1: 3.65,
      z: zB - wt / 2,
      width: 4.8,
      thickness: wt,
      materials: m,
      geometry: this.geometry,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass
    });
    DoorBuilder.buildDoor(this, {
      category: 'residential',
      group: 'Doors',
      type: 'sliding_glass',
      cx: -1.4,
      y0: 0.45,
      y1: 3.65,
      z: zB - wt / 2,
      width: 5.6,
      thickness: wt,
      materials: m,
      geometry: this.geometry,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass
    });
    this._windowX(8.5, 1.45, 3.65, zB - wt / 2, 4.6, true, 1);

    // Side ground walls
    this._segmentedWallZ('GroundFloor', zF + wt, zB - wt, yG0, yG1, xL + wt / 2, wt, s.wall, [
      { z0: -4.5, z1: 0.5, y0: 1.35, y1: 3.65 },
      { z0: 5.0, z1: 9.8, y0: 1.35, y1: 3.65 }
    ]);
    this._windowZ(xL + wt / 2, 1.35, 3.65, -2.0, 5.0, -1);
    this._windowZ(xL + wt / 2, 1.35, 3.65, 7.4, 4.8, -1);

    this._segmentedWallZ('GroundFloor', zF + wt, zB - wt, yG0, yG1, xR - wt / 2, wt, s.wall, [
      { z0: 4.5, z1: 9.5, y0: 1.35, y1: 3.65 }
    ]);
    this._windowZ(xR - wt / 2, 1.35, 3.65, 7.0, 5.0, 1);

    // 3. INTEGRATED GARAGE (7.4m x 7.5m) + Sectional Garage Door System
    this._box('Garage', [9.1, 0.24, -7.25], [8.0, 0.44, 7.6], m.polishedConcrete);
    this._box('Garage', [9.1, 0.14, -12.3], [7.6, 0.24, 2.6], m.concrete, { rotation: [0.08, 0, 0] });
    this._wallZ('Garage', zF + wt, -3.5, yG0, yG1, 5.2, 0.30, m.concrete);
    this._wallZ('Garage', zF + wt, -3.5, yG0, yG1, 13.0, 0.30, m.concrete);
    this._wallX('Garage', 5.2, 13.0, yG0, yG1, -3.5, 0.30, m.concrete);
    DoorBuilder.buildGarageDoor(this, {
      category: 'residential',
      group: 'Garage',
      cx: 9.1,
      y0: 0.45,
      y1: 3.55,
      z: zF,
      width: 7.4,
      materials: m,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass
    });

    // 4. UPPER FLOOR SLAB, CORNICE JOINT BAND & BALCONY (Y = 4.55 .. 4.95)
    this._box('UpperFloor', [0, 4.75, 2.0], [32.6, 0.40, 26.6], m.concrete);
    // Crisp architectural fascia cornice band covering slab-to-wall joint
    this._box('ExteriorFinishes', [0, 4.75, zF - 0.18], [32.7, 0.22, 0.12], m.stone, { lod: 'medium' });
    this._box('Balcony', [-2.2, 4.73, -12.45], [12.8, 0.36, 2.9], m.concrete);
    this._box('Balcony', [-2.2, 4.93, -12.45], [12.6, 0.06, 2.75], m.paving);
    this._box('Balcony', [-8.3, 2.50, -13.6], [0.34, 4.10, 0.34], m.concrete);
    this._box('Balcony', [3.9, 2.50, -13.6], [0.34, 4.10, 0.34], m.concrete);
    // Column bases & top capitals
    for (const bx of [-8.3, 3.9]) {
      this._box('ExteriorFinishes', [bx, 0.48, -13.6], [0.46, 0.16, 0.46], m.stone, { lod: 'detail' });
      this._box('ExteriorFinishes', [bx, 4.50, -13.6], [0.46, 0.16, 0.46], m.aluminum, { lod: 'detail' });
    }
    // Glass balustrade & stainless handrail
    this._box('Balcony', [-2.2, 5.45, -13.82], [12.4, 0.96, 0.06], m.glass, { lod: 'medium' });
    this._box('Balcony', [-8.52, 5.45, -12.45], [0.06, 0.96, 2.74], m.glass, { lod: 'medium' });
    this._box('Balcony', [4.12, 5.45, -12.45], [0.06, 0.96, 2.74], m.glass, { lod: 'medium' });
    this._box('Balcony', [-2.2, 5.98, -13.82], [12.6, 0.08, 0.12], m.stainlessSteel, { lod: 'medium' });
    this._box('Balcony', [-8.52, 5.98, -12.45], [0.12, 0.08, 2.80], m.stainlessSteel, { lod: 'medium' });
    this._box('Balcony', [4.12, 5.98, -12.45], [0.12, 0.08, 2.80], m.stainlessSteel, { lod: 'medium' });
    for (const px of [-8.5, -5.4, -2.2, 1.0, 4.1]) {
      this._box('Balcony', [px, 5.46, -13.82], [0.08, 1.0, 0.08], m.stainlessSteel, { lod: 'detail' });
    }

    // 5. UPPER FLOOR WALLS & PANORAMIC WINDOWS + BALCONY SLIDING DOOR (Y = 4.95 .. 9.05)
    const yU0 = 4.95, yU1 = 9.05;
    const zUF = -10.5, zUB = 14.2;
    const xUL = -15.6, xUR = 14.8;

    const frontOpeningsU = [
      { x0: -13.8, x1: -9.4, y0: 5.75, y1: 8.20 },
      { x0: -6.4, x1: -1.8, y0: 4.95, y1: 8.20 },
      { x0: 0.2, x1: 4.0, y0: 5.75, y1: 8.20 },
      { x0: 6.6, x1: 12.0, y0: 5.75, y1: 8.20 }
    ];
    this._segmentedWallX('UpperFloor', xUL, xUR, yU0, yU1, zUF + wt / 2, wt, s.wall, frontOpeningsU);
    this._box('UpperFloor', [-0.4, 7.0, -3.5], [24.0, 3.6, 0.22], interiorNeutral, { lod: 'detail' });
    this._windowX(-11.6, 5.75, 8.20, zUF + wt / 2, 4.4, true, -1);
    DoorBuilder.buildDoor(this, {
      category: 'residential',
      group: 'Doors',
      type: 'sliding_glass',
      cx: -4.1,
      y0: 4.95,
      y1: 8.20,
      z: zUF + wt / 2,
      width: 4.6,
      thickness: wt,
      materials: m,
      geometry: this.geometry,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass
    });
    this._windowX(2.1, 5.75, 8.20, zUF + wt / 2, 3.8, true, -1);
    this._windowX(9.3, 5.75, 8.20, zUF + wt / 2, 5.4, true, -1);

    for (let lx = 7.1; lx <= 11.5; lx += 1.1) {
      this._box('UpperFloor', [lx, 7.0, zUF - 0.14], [0.12, 2.5, 0.24], s.accent, { lod: 'detail' });
    }

    const rearOpeningsU = [
      { x0: -12.0, x1: -7.2, y0: 5.75, y1: 8.15 },
      { x0: -2.4, x1: 2.4, y0: 5.75, y1: 8.15 },
      { x0: 6.8, x1: 11.6, y0: 5.75, y1: 8.15 }
    ];
    this._segmentedWallX('UpperFloor', xUL, xUR, yU0, yU1, zUB - wt / 2, wt, s.wall, rearOpeningsU);
    this._windowX(-9.6, 5.75, 8.15, zUB - wt / 2, 4.8, true, 1);
    this._windowX(0.0, 5.75, 8.15, zUB - wt / 2, 4.8, true, 1);
    this._windowX(9.2, 5.75, 8.15, zUB - wt / 2, 4.8, true, 1);

    this._segmentedWallZ('UpperFloor', zUF + wt, zUB - wt, yU0, yU1, xUL + wt / 2, wt, s.wall, [
      { z0: -3.5, z1: 1.5, y0: 5.80, y1: 8.15 }
    ]);
    this._windowZ(xUL + wt / 2, 5.80, 8.15, -1.0, 5.0, -1);

    this._segmentedWallZ('UpperFloor', zUF + wt, zUB - wt, yU0, yU1, xUR - wt / 2, wt, s.wall, [
      { z0: 3.5, z1: 8.5, y0: 5.80, y1: 8.15 }
    ]);
    this._windowZ(xUR - wt / 2, 5.80, 8.15, 6.0, 5.0, 1);

    // 6. ROOF, 4-SIDED PARAPETS, FLASHING COPINGS (RUFOS), DOWNSPOUTS & SOLAR (Y = 9.05 .. 10.45)
    this._box('Roof', [-0.4, 9.22, 1.85], [31.6, 0.34, 25.9], s.roof);
    this._box('Roof', [-0.4, 9.42, 1.85], [29.8, 0.08, 24.0], m.roofWaterproof);
    this._wallX('Roof', xUL - 0.3, xUR + 0.3, 9.39, 10.05, zUF, 0.36, s.wall);
    this._wallX('Roof', xUL - 0.3, xUR + 0.3, 9.39, 10.05, zUB, 0.36, s.wall);
    this._wallZ('Roof', zUF, zUB, 9.39, 10.05, xUL, 0.36, s.wall);
    this._wallZ('Roof', zUF, zUB, 9.39, 10.05, xUR, 0.36, s.wall);
    // Complete 4-sided aluminum parapet coping (rufos)
    this._box('Roof', [-0.4, 10.10, zUF], [31.2, 0.10, 0.46], m.aluminum, { lod: 'medium' });
    this._box('Roof', [-0.4, 10.10, zUB], [31.2, 0.10, 0.46], m.aluminum, { lod: 'medium' });
    this._box('Roof', [xUL, 10.10, 1.85], [0.46, 0.10, 25.1], m.aluminum, { lod: 'medium' });
    this._box('Roof', [xUR, 10.10, 1.85], [0.46, 0.10, 25.1], m.aluminum, { lod: 'medium' });
    this._box('Roof', [-2.8, 9.76, 4.5], [2, 2, 2], m.solar, {
      geometry: this.geometry.solarArray(4),
      lod: 'detail'
    });
    // Rainwater downspouts & collector hoppers flush against facade corners
    for (const rx of [xUL - 0.08, xUR + 0.08]) {
      this._box('ExteriorFinishes', [rx, 4.70, zUB - 0.4], [0.14, 9.2, 0.14], m.aluminum, { lod: 'detail' });
      this._box('ExteriorFinishes', [rx, 9.32, zUB - 0.4], [0.28, 0.24, 0.28], m.aluminum, { lod: 'detail' });
    }

    // 7. ARCHITECTURAL EXTERIOR LIGHTING
    this._box('Exterior', [-6.6, 2.75, zF - 0.08], [0.20, 0.42, 0.18], m.porchLamp, { lod: 'detail' });
    this._box('Exterior', [-2.2, 2.75, zF - 0.08], [0.20, 0.42, 0.18], m.porchLamp, { lod: 'detail' });
    this._box('Exterior', [5.0, 3.10, zF - 0.08], [0.20, 0.42, 0.18], m.porchLamp, { lod: 'detail' });
    this._box('Exterior', [13.2, 3.10, zF - 0.08], [0.20, 0.42, 0.18], m.porchLamp, { lod: 'detail' });

    // 8. LOT BOUNDARY WALLS, GATES, INDIVIDUAL MAILBOX, DRIVEWAY & GARDENS (55m x 48m)
    const lxL = -27.35, lxR = 27.35, lzF = -23.85, lzB = 23.85;
    this._wallZ('Exterior', lzF, lzB, 0, 2.0, lxL, 0.28, s.wall);
    this._wallZ('Exterior', lzF, lzB, 0, 2.0, lxR, 0.28, s.wall);
    this._wallX('Exterior', lxL, lxR, 0, 2.0, lzB, 0.28, s.wall);
    // Wall top coping trim along front wall
    const frontLotOpenings = [
      { x0: -5.8, x1: -3.0, y0: 0, y1: 2.0 },
      { x0: 5.0, x1: 13.2, y0: 0, y1: 2.0 }
    ];
    this._segmentedWallX('Exterior', lxL, lxR, 0, 2.0, lzF, 0.28, s.wall, frontLotOpenings);
    this._box('ExteriorFinishes', [-16.6, 2.04, lzF], [21.4, 0.08, 0.36], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [1.0, 2.04, lzF], [7.8, 0.08, 0.36], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [20.3, 2.04, lzF], [14.0, 0.08, 0.36], m.stone, { lod: 'medium' });

    for (const gx of [-5.95, -2.85, 4.85, 13.35]) {
      this._box('Exterior', [gx, 1.15, lzF], [0.52, 2.30, 0.52], m.stone);
      this._box('ExteriorFinishes', [gx, 2.34, lzF], [0.60, 0.08, 0.60], m.aluminum, { lod: 'detail' });
    }
    // Trilho inferior embutido no chão para o portão duplo deslizante de veículos (folhas animadas via GateController)
    this._box('Exterior', [9.1, 0.02, lzF + 0.05], [8.0, 0.04, 0.14], m.metal);
    // Pedestal metálico do painel digital de segurança residencial junto ao pilar esquerdo
    this._box('Exterior', [4.55, 0.58, lzF - 0.36], [0.16, 1.16, 0.16], m.metal, { lod: 'medium' });
    this._box('Exterior', [4.55, 1.22, lzF - 0.36], [0.28, 0.34, 0.12], m.darkGrey, { lod: 'detail' });
    this._box('Exterior', [-4.4, 0.95, lzF + 0.05], [2.6, 1.80, 0.08], m.darkGrey);

    // Individual Architectural Mailbox + House Number Plaque
    this.mailbox = MailboxBuilder.buildForVilla(this, {
      lotNumber,
      villaId: this.id,
      lotId: resolvedLotId
    });

    // Vehicle driveway & pedestrian path
    this._box('Exterior', [9.1, 0.03, -18.7], [7.8, 0.06, 10.6], m.paving);
    this._box('Exterior', [-4.4, 0.03, -18.3], [2.8, 0.06, 11.4], m.paving);

    // Front & rear garden grass beds + deterministic shrubs
    this._box('Exterior', [-16.4, 0.02, -17.5], [21.2, 0.04, 12.2], m.grass);
    this._box('Exterior', [0.25, 0.02, -17.5], [6.2, 0.04, 12.2], m.grass2);
    this._box('Exterior', [20.2, 0.02, -17.5], [13.6, 0.04, 12.2], m.grass);
    this._box('Exterior', [0, 0.02, 19.6], [54.0, 0.04, 7.6], m.grass2);

    const rand = createRandom(20261205 + lotNumber * 97);
    const shrubSpots = [
      [-23.0, -18.0], [-14.0, -16.0], [20.5, -16.5], [-21.0, 19.6]
    ];
    for (let i = 0; i < shrubSpots.length; i++) {
      const [sx, sz] = shrubSpots[i];
      const r = 0.65 + rand() * 0.45;
      this._box(
        'Exterior',
        [sx + (rand() - 0.5) * 0.6, r * 0.68, sz + (rand() - 0.5) * 0.6],
        [r * 2.1, r * 1.4, r * 2.1],
        i % 2 === 0 ? m.shrub : m.darkGreen,
        { geometry: this.geometry.sphere(6, 4), lod: 'detail' }
      );
    }

    return this.components;
  }
}
