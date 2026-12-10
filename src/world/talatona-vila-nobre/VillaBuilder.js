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
    this._replaceOnInteriorTag = false;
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
        lod: options.lod ?? 'primary',
        replaceOnInterior: Boolean(options.replaceOnInterior || this._replaceOnInteriorTag),
        villaId: this.id
      },
      center
    );
  }

  _wallX(group, x0, x1, y0, y1, z, thickness, material, options = {}) {
    const w = x1 - x0;
    const h = y1 - y0;
    if (w <= 0.02 || h <= 0.02) return;
    this._box(group, [(x0 + x1) / 2, (y0 + y1) / 2, z], [w, h, thickness], material, options);
  }

  _wallZ(group, z0, z1, y0, y1, x, thickness, material, options = {}) {
    const d = z1 - z0;
    const h = y1 - y0;
    if (d <= 0.02 || h <= 0.02) return;
    this._box(group, [x, (y0 + y1) / 2, (z0 + z1) / 2], [thickness, h, d], material, options);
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

  buildVilla(lotNumber = 1, lotId = null, buildOptions = {}) {
    const m = this.materials;
    const s = this.style;
    const resolvedLotId = lotId ?? `L${String(lotNumber).padStart(3, '0')}`;
    const hasStreetExtension = Boolean(buildOptions.hasStreetExtension);

    const xL = -16, xR = 16;
    const zF = -11, zB = 15;
    const wt = 0.36;

    // 1. REALISTIC GROUNDED FOUNDATION, FRONT/REAR VERANDAS & ACCESS STEPS (Y = 0 .. 0.24)
    const yG0 = 0.24;
    const yG1 = 4.34;
    const yPaving = 0.06;

    // Main structural concrete sub-base footing (seals cleanly below ground to y = -0.02)
    this._box('Foundation', [0, 0.065, 2.0], [32.36, 0.17, 26.36], m.concrete);

    // Dressed stone residential podium partitioned cleanly around the garage slab (zero Z-fighting)
    this._box('Foundation', [-5.425, 0.195, 2.0], [21.25, 0.09, 26.10], m.stone);
    this._box('Foundation', [10.625, 0.195, 5.775], [10.85, 0.09, 18.55], m.stone);
    this._box('Foundation', [14.525, 0.195, -7.275], [3.05, 0.09, 7.55], m.stone);

    // Segmented exterior plinth skirting (rodapé) strictly along solid walls (never crossing doors/garage)
    this._box('ExteriorFinishes', [-11.11, 0.32, zF - 0.04], [9.78, 0.16, 0.08], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [1.31, 0.32, zF - 0.04], [7.78, 0.16, 0.08], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [14.49, 0.32, zF - 0.04], [2.98, 0.16, 0.08], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [-14.21, 0.32, zB + 0.04], [3.58, 0.16, 0.08], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [-5.90, 0.32, zB + 0.04], [3.36, 0.16, 0.08], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [8.70, 0.32, zB + 0.04], [14.60, 0.16, 0.08], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [xL - 0.04, 0.32, 2.0], [0.08, 0.16, 26.00], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [xR + 0.04, 0.32, 2.0], [0.08, 0.16, 26.00], m.stone, { lod: 'medium' });

    // Grounded Front Veranda / Portico Deck (X: -9.20..+4.60, Z: -14.20..-11.05, Y = 0..0.24)
    // Supports all 4 front porch & balcony columns solidly from the ground up with zero overlap
    this._box('Foundation', [-2.30, 0.065, -12.69], [13.90, 0.17, 3.02], m.concrete);
    this._box('Foundation', [-2.30, 0.195, -12.565], [13.56, 0.09, 3.03], m.paving);
    // Crisp stone perimeter edge trim framing the front veranda deck (butt-jointed, zero overlap)
    this._box('ExteriorFinishes', [-9.14, 0.195, -12.625], [0.12, 0.09, 3.15], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [4.54, 0.195, -12.625], [0.12, 0.09, 3.15], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [-7.74, 0.195, -14.14], [2.68, 0.09, 0.12], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [1.04, 0.195, -14.14], [6.88, 0.09, 0.12], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [-4.40, 0.195, -14.14], [4.00, 0.09, 0.12], m.stone, { lod: 'medium' });

    // Aligned Social Entrance Steps (centered at X = -4.40, 4.00m wide, connecting 0.06m walk -> 0.15m -> 0.24m veranda)
    this._box('Foundation', [-4.40, 0.075, -14.50], [4.00, 0.15, 0.60], m.stone);
    this._box('ExteriorFinishes', [-6.46, 0.09, -14.50], [0.12, 0.22, 0.64], m.stone, { lod: 'detail' });
    this._box('ExteriorFinishes', [-2.34, 0.09, -14.50], [0.12, 0.22, 0.64], m.stone, { lod: 'detail' });

    // Grounded Rear Veranda Terrace & Garden Steps (X: -12.80..+3.20, Z: 15.05..18.20, Y = 0..0.24)
    this._replaceOnInteriorTag = true;
    this._box('Foundation', [-4.80, 0.065, 16.69], [16.10, 0.17, 3.02], m.concrete);
    this._box('Foundation', [-4.80, 0.195, 16.625], [15.76, 0.09, 3.15], m.paving);
    this._box('ExteriorFinishes', [-12.74, 0.195, 16.625], [0.12, 0.09, 3.15], m.stone, { lod: 'medium' });
    this._box('ExteriorFinishes', [3.14, 0.195, 16.625], [0.12, 0.09, 3.15], m.stone, { lod: 'medium' });
    // Wide rear garden steps centered under patio doors -> stepping onto rear garden terrace paving
    this._box('Foundation', [-4.80, 0.075, 18.525], [6.00, 0.15, 0.65], m.stone);
    this._box('Exterior', [-4.80, 0.02, 19.95], [12.00, 0.08, 2.20], m.paving);
    this._box('ExteriorFinishes', [-4.80, 0.0275, 21.11], [12.24, 0.095, 0.12], m.curb, { lod: 'medium' });
    this._box('ExteriorFinishes', [-10.86, 0.0275, 19.65], [0.12, 0.095, 2.80], m.curb, { lod: 'medium' });
    this._box('ExteriorFinishes', [1.26, 0.0275, 19.65], [0.12, 0.095, 2.80], m.curb, { lod: 'medium' });
    this._replaceOnInteriorTag = false;

    // 2. GROUND FLOOR STRUCTURE, VISIBLE INTERIOR DEPTH & WALLS (Y = 0.24 .. 4.34)
    for (const cx of [xL + 0.22, -7.2, -1.6, 4.4, xR - 0.22]) {
      this._box('Structure', [cx, (yG0 + yG1) / 2, zF + 0.22], [0.46, yG1 - yG0, 0.46], m.concrete);
    }
    for (const cx of [xL + 0.22, -4.0, 6.0, xR - 0.22]) {
      this._box('Structure', [cx, (yG0 + yG1) / 2, zB - 0.22], [0.46, yG1 - yG0, 0.46], m.concrete);
    }

    // Interior structural floor & recessed dark neutral partition wall (prevents yellow light bleed)
    const interiorNeutral = m.residentialInteriorWarm ?? m.graphite;
    this._box('GroundFloor', [-4.2, yG0 + 0.014, -5.0], [18.0, 0.028, 10.5], m.porcelain, { lod: 'detail', replaceOnInterior: true });
    this._box('GroundFloor', [-4.4, yG0 + 2.05, -3.5], [22.0, 3.80, 0.24], interiorNeutral, { lod: 'detail', replaceOnInterior: true });

    // Front ground facade (Z = -11) with open windows, social portal door, and garage opening
    const frontOpeningsG = [
      { x0: -13.8, x1: -9.8, y0: yG0 + 0.90, y1: yG0 + 3.25 },
      { x0: -6.2, x1: -2.6, y0: yG0, y1: yG0 + 3.40 },
      { x0: -0.8, x1: 2.8, y0: yG0 + 0.90, y1: yG0 + 3.25 },
      { x0: 5.4, x1: 12.8, y0: yG0, y1: yG0 + 3.10 }
    ];
    this._segmentedWallX('GroundFloor', xL, xR, yG0, yG1, zF + wt / 2, wt, s.wall, frontOpeningsG);

    this._windowX(-11.8, yG0 + 0.90, yG0 + 3.25, zF + wt / 2, 4.0, true, -1);
    this._windowX(1.0, yG0 + 0.90, yG0 + 3.25, zF + wt / 2, 3.6, true, -1);

    // Modular Architectural Residential Social Door (recovered luxury proportions + separated profile)
    const doorStyle = lotNumber % 3 === 0 ? 'pivot_luxury' : lotNumber % 2 === 0 ? 'residential_classic' : 'double_door';
    this._replaceOnInteriorTag = true;
    DoorBuilder.buildDoor(this, {
      category: 'residential',
      group: 'Doors',
      type: doorStyle,
      cx: -4.4,
      y0: yG0,
      y1: yG0 + 3.40,
      z: zF + wt / 2,
      width: 3.6,
      thickness: wt,
      materials: m,
      geometry: this.geometry,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass,
      doubleLeaf: doorStyle !== 'pivot_luxury'
    });
    this._replaceOnInteriorTag = false;

    // Entrance porch canopy (alpendre) + grounded support columns resting solidly on y = 0.24 veranda deck
    this._box('GroundFloor', [-4.4, yG1 - 0.30, zF - 1.35], [5.8, 0.24, 2.8], s.accent);
    this._box('GroundFloor', [-7.0, yG0 + 1.90, zF - 2.45], [0.34, 3.80, 0.34], m.stone);
    this._box('GroundFloor', [-1.8, yG0 + 1.90, zF - 2.45], [0.34, 3.80, 0.34], m.stone);
    for (const px of [-7.0, -1.8]) {
      this._box('ExteriorFinishes', [px, yG0 + 0.07, zF - 2.45], [0.46, 0.14, 0.46], m.stone, { lod: 'detail' });
      this._box('ExteriorFinishes', [px, yG1 - 0.47, zF - 2.45], [0.46, 0.14, 0.46], m.aluminum, { lod: 'detail' });
    }

    // Rear ground wall (Z = 15) with detailed patio sliding glass doors & kitchen window
    const rearOpeningsG = [
      { x0: -12.4, x1: -7.6, y0: yG0, y1: yG0 + 3.20 },
      { x0: -4.2, x1: 1.4, y0: yG0, y1: yG0 + 3.20 },
      { x0: 6.2, x1: 10.8, y0: yG0 + 1.00, y1: yG0 + 3.20 }
    ];
    this._segmentedWallX('GroundFloor', xL, xR, yG0, yG1, zB - wt / 2, wt, s.wall, rearOpeningsG);
    this._replaceOnInteriorTag = true;
    DoorBuilder.buildDoor(this, {
      category: 'residential',
      group: 'Doors',
      type: 'sliding_glass',
      cx: -10.0,
      y0: yG0,
      y1: yG0 + 3.20,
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
      y0: yG0,
      y1: yG0 + 3.20,
      z: zB - wt / 2,
      width: 5.6,
      thickness: wt,
      materials: m,
      geometry: this.geometry,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass
    });
    this._replaceOnInteriorTag = false;
    this._windowX(8.5, yG0 + 1.00, yG0 + 3.20, zB - wt / 2, 4.6, true, 1);

    // Side ground walls
    this._segmentedWallZ('GroundFloor', zF + wt, zB - wt, yG0, yG1, xL + wt / 2, wt, s.wall, [
      { z0: -4.5, z1: 0.5, y0: yG0 + 0.90, y1: yG0 + 3.20 },
      { z0: 5.0, z1: 9.8, y0: yG0 + 0.90, y1: yG0 + 3.20 }
    ]);
    this._windowZ(xL + wt / 2, yG0 + 0.90, yG0 + 3.20, -2.0, 5.0, -1);
    this._windowZ(xL + wt / 2, yG0 + 0.90, yG0 + 3.20, 7.4, 4.8, -1);

    this._segmentedWallZ('GroundFloor', zF + wt, zB - wt, yG0, yG1, xR - wt / 2, wt, s.wall, [
      { z0: 4.5, z1: 9.5, y0: yG0 + 0.90, y1: yG0 + 3.20 }
    ]);
    this._windowZ(xR - wt / 2, yG0 + 0.90, yG0 + 3.20, 7.0, 5.0, 1);

    // 3. INTEGRATED GARAGE (7.8m x 7.55m) + Properly Grounded Driveway Ramp + Sectional Garage Door
    this._box('Garage', [9.10, 0.195, -7.275], [7.80, 0.09, 7.55], m.polishedConcrete, { replaceOnInterior: true });
    // Ramp smoothly rising from driveway (z = -13.40, topY = 0.06) up to garage floor (z = -11.05, topY = 0.24)
    const rampLen = 2.35;
    const rampTheta = Math.atan2(yG0 - yPaving, rampLen);
    const rampCenterY = (yG0 + yPaving) / 2 - 0.08 * Math.cos(rampTheta);
    this._box('Garage', [9.10, rampCenterY, -12.225], [7.80, 0.16, rampLen], m.paving, {
      rotation: [-rampTheta, 0, 0]
    });
    // Concrete ramp side curbs sealing ramp edges to courtyard
    this._box('ExteriorFinishes', [5.14, 0.12, -12.225], [0.12, 0.24, rampLen], m.curb, { lod: 'medium' });
    this._box('ExteriorFinishes', [13.06, 0.12, -12.225], [0.12, 0.24, rampLen], m.curb, { lod: 'medium' });

    this._wallZ('Garage', zF + wt, -3.5, yG0, yG1, 5.2, 0.30, m.concrete, { replaceOnInterior: true });
    this._wallZ('Garage', zF + wt, -3.5, yG0, yG1, 13.0, 0.30, m.concrete, { replaceOnInterior: true });
    this._wallX('Garage', 5.2, 13.0, yG0, yG1, -3.5, 0.30, m.concrete, { replaceOnInterior: true });
    this._replaceOnInteriorTag = true;
    DoorBuilder.buildGarageDoor(this, {
      category: 'residential',
      group: 'Garage',
      cx: 9.1,
      y0: yG0,
      y1: yG0 + 3.10,
      z: zF,
      width: 7.4,
      materials: m,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass
    });
    this._replaceOnInteriorTag = false;

    // 4. UPPER FLOOR SLAB, CORNICE JOINT BAND & BALCONY (Y = 4.34 .. 4.74)
    const ySlabMid = yG1 + 0.20;
    const yU0 = yG1 + 0.40; // 4.74
    const yU1 = yU0 + 4.10; // 8.84
    this._box('UpperFloor', [0, ySlabMid, 2.0], [32.6, 0.40, 26.6], m.concrete, { replaceOnInterior: true });
    // Crisp architectural fascia cornice band covering slab-to-wall joint
    this._box('ExteriorFinishes', [0, ySlabMid, zF - 0.18], [32.7, 0.22, 0.12], m.stone, { lod: 'medium' });
    this._box('Balcony', [-2.2, ySlabMid - 0.02, -12.45], [12.8, 0.36, 2.9], m.concrete);
    this._box('Balcony', [-2.2, yU0 - 0.02, -12.45], [12.6, 0.06, 2.75], m.paving);
    // Balcony columns resting solidly on the y = 0.24 front veranda deck (0.24 .. 4.34)
    this._box('Balcony', [-8.3, (yG0 + yG1) / 2, -13.6], [0.34, yG1 - yG0, 0.34], m.concrete);
    this._box('Balcony', [3.9, (yG0 + yG1) / 2, -13.6], [0.34, yG1 - yG0, 0.34], m.concrete);
    for (const bx of [-8.3, 3.9]) {
      this._box('ExteriorFinishes', [bx, yG0 + 0.08, -13.6], [0.46, 0.16, 0.46], m.stone, { lod: 'detail' });
      this._box('ExteriorFinishes', [bx, yG1 - 0.05, -13.6], [0.46, 0.16, 0.46], m.aluminum, { lod: 'detail' });
    }
    // Glass balustrade & stainless handrail
    this._box('Balcony', [-2.2, yU0 + 0.50, -13.82], [12.4, 0.96, 0.06], m.glass, { lod: 'medium' });
    this._box('Balcony', [-8.52, yU0 + 0.50, -12.45], [0.06, 0.96, 2.74], m.glass, { lod: 'medium' });
    this._box('Balcony', [4.12, yU0 + 0.50, -12.45], [0.06, 0.96, 2.74], m.glass, { lod: 'medium' });
    this._box('Balcony', [-2.2, yU0 + 1.03, -13.82], [12.6, 0.08, 0.12], m.stainlessSteel, { lod: 'medium' });
    this._box('Balcony', [-8.52, yU0 + 1.03, -12.45], [0.12, 0.08, 2.80], m.stainlessSteel, { lod: 'medium' });
    this._box('Balcony', [4.12, yU0 + 1.03, -12.45], [0.12, 0.08, 2.80], m.stainlessSteel, { lod: 'medium' });
    for (const px of [-8.5, -5.4, -2.2, 1.0, 4.1]) {
      this._box('Balcony', [px, yU0 + 0.51, -13.82], [0.08, 1.0, 0.08], m.stainlessSteel, { lod: 'detail' });
    }

    // 5. UPPER FLOOR WALLS & PANORAMIC WINDOWS + BALCONY SLIDING DOOR (Y = 4.74 .. 8.84)
    const zUF = -10.5, zUB = 14.2;
    const xUL = -15.6, xUR = 14.8;

    const frontOpeningsU = [
      { x0: -13.8, x1: -9.4, y0: yU0 + 0.80, y1: yU0 + 3.25 },
      { x0: -6.4, x1: -1.8, y0: yU0, y1: yU0 + 3.25 },
      { x0: 0.2, x1: 4.0, y0: yU0 + 0.80, y1: yU0 + 3.25 },
      { x0: 6.6, x1: 12.0, y0: yU0 + 0.80, y1: yU0 + 3.25 }
    ];
    this._segmentedWallX('UpperFloor', xUL, xUR, yU0, yU1, zUF + wt / 2, wt, s.wall, frontOpeningsU);
    this._box('UpperFloor', [-0.4, yU0 + 2.05, -3.5], [24.0, 3.6, 0.22], interiorNeutral, { lod: 'detail', replaceOnInterior: true });
    this._windowX(-11.6, yU0 + 0.80, yU0 + 3.25, zUF + wt / 2, 4.4, true, -1);
    this._replaceOnInteriorTag = true;
    DoorBuilder.buildDoor(this, {
      category: 'residential',
      group: 'Doors',
      type: 'sliding_glass',
      cx: -4.1,
      y0: yU0,
      y1: yU0 + 3.25,
      z: zUF + wt / 2,
      width: 4.6,
      thickness: wt,
      materials: m,
      geometry: this.geometry,
      glassMaterial: m.residentialDarkTintGlass ?? m.smokedGlass
    });
    this._replaceOnInteriorTag = false;
    this._windowX(2.1, yU0 + 0.80, yU0 + 3.25, zUF + wt / 2, 3.8, true, -1);
    this._windowX(9.3, yU0 + 0.80, yU0 + 3.25, zUF + wt / 2, 5.4, true, -1);

    for (let lx = 7.1; lx <= 11.5; lx += 1.1) {
      this._box('UpperFloor', [lx, yU0 + 2.05, zUF - 0.14], [0.12, 2.5, 0.24], s.accent, { lod: 'detail' });
    }

    const rearOpeningsU = [
      { x0: -12.0, x1: -7.2, y0: yU0 + 0.80, y1: yU0 + 3.20 },
      { x0: -2.4, x1: 2.4, y0: yU0 + 0.80, y1: yU0 + 3.20 },
      { x0: 6.8, x1: 11.6, y0: yU0 + 0.80, y1: yU0 + 3.20 }
    ];
    this._segmentedWallX('UpperFloor', xUL, xUR, yU0, yU1, zUB - wt / 2, wt, s.wall, rearOpeningsU);
    this._windowX(-9.6, yU0 + 0.80, yU0 + 3.20, zUB - wt / 2, 4.8, true, 1);
    this._windowX(0.0, yU0 + 0.80, yU0 + 3.20, zUB - wt / 2, 4.8, true, 1);
    this._windowX(9.2, yU0 + 0.80, yU0 + 3.20, zUB - wt / 2, 4.8, true, 1);

    this._segmentedWallZ('UpperFloor', zUF + wt, zUB - wt, yU0, yU1, xUL + wt / 2, wt, s.wall, [
      { z0: -3.5, z1: 1.5, y0: yU0 + 0.85, y1: yU0 + 3.20 }
    ]);
    this._windowZ(xUL + wt / 2, yU0 + 0.85, yU0 + 3.20, -1.0, 5.0, -1);

    this._segmentedWallZ('UpperFloor', zUF + wt, zUB - wt, yU0, yU1, xUR - wt / 2, wt, s.wall, [
      { z0: 3.5, z1: 8.5, y0: yU0 + 0.85, y1: yU0 + 3.20 }
    ]);
    this._windowZ(xUR - wt / 2, yU0 + 0.85, yU0 + 3.20, 6.0, 5.0, 1);

    // 6. ROOF, 4-SIDED PARAPETS, FLASHING COPINGS (RUFOS), DOWNSPOUTS & SOLAR (Y = 8.84 .. 10.24)
    this._box('Roof', [-0.4, yU1 + 0.17, 1.85], [31.6, 0.34, 25.9], s.roof);
    this._box('Roof', [-0.4, yU1 + 0.37, 1.85], [29.8, 0.08, 24.0], m.roofWaterproof);
    this._wallX('Roof', xUL - 0.3, xUR + 0.3, yU1 + 0.34, yU1 + 1.00, zUF, 0.36, s.wall);
    this._wallX('Roof', xUL - 0.3, xUR + 0.3, yU1 + 0.34, yU1 + 1.00, zUB, 0.36, s.wall);
    this._wallZ('Roof', zUF, zUB, yU1 + 0.34, yU1 + 1.00, xUL, 0.36, s.wall);
    this._wallZ('Roof', zUF, zUB, yU1 + 0.34, yU1 + 1.00, xUR, 0.36, s.wall);
    // Complete 4-sided aluminum parapet coping (rufos)
    this._box('Roof', [-0.4, yU1 + 1.05, zUF], [31.2, 0.10, 0.46], m.aluminum, { lod: 'medium' });
    this._box('Roof', [-0.4, yU1 + 1.05, zUB], [31.2, 0.10, 0.46], m.aluminum, { lod: 'medium' });
    this._box('Roof', [xUL, yU1 + 1.05, 1.85], [0.46, 0.10, 25.1], m.aluminum, { lod: 'medium' });
    this._box('Roof', [xUR, yU1 + 1.05, 1.85], [0.46, 0.10, 25.1], m.aluminum, { lod: 'medium' });
    this._box('Roof', [-2.8, yU1 + 0.71, 4.5], [2, 2, 2], m.solar, {
      geometry: this.geometry.solarArray(4),
      lod: 'detail'
    });
    // Rainwater downspouts & collector hoppers reaching cleanly down to side walkway paving (y = 0.06)
    for (const rx of [xUL - 0.08, xUR + 0.08]) {
      this._box('ExteriorFinishes', [rx, (0.06 + yU1 + 0.25) / 2, zUB - 0.4], [0.14, yU1 + 0.19, 0.14], m.aluminum, { lod: 'detail' });
      this._box('ExteriorFinishes', [rx, yU1 + 0.27, zUB - 0.4], [0.28, 0.24, 0.28], m.aluminum, { lod: 'detail' });
    }

    // 7. ARCHITECTURAL EXTERIOR LIGHTING
    this._box('Exterior', [-6.6, yG0 + 2.30, zF - 0.08], [0.20, 0.42, 0.18], m.porchLamp, { lod: 'detail' });
    this._box('Exterior', [-2.2, yG0 + 2.30, zF - 0.08], [0.20, 0.42, 0.18], m.porchLamp, { lod: 'detail' });
    this._box('Exterior', [5.0, yG0 + 2.65, zF - 0.08], [0.20, 0.42, 0.18], m.porchLamp, { lod: 'detail' });
    this._box('Exterior', [13.2, yG0 + 2.65, zF - 0.08], [0.20, 0.42, 0.18], m.porchLamp, { lod: 'detail' });

    // 8. LOT BOUNDARY WALLS, GATES, INDIVIDUAL MAILBOX & ORGANIZED COURTYARD PAVING (55m x 48m)
    const lxL = -27.35, lxR = 27.35, lzF = -23.85, lzB = 23.85;
    this._wallZ('Exterior', lzF, lzB, 0, 2.0, lxL, 0.28, s.wall);
    this._wallZ('Exterior', lzF, lzB, 0, 2.0, lxR, 0.28, s.wall);
    this._wallX('Exterior', lxL, lxR, 0, 2.0, lzB, 0.28, s.wall);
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
    // Vehicle sliding gate rail sitting flush atop driveway paving (fits strictly inside 5.20..13.00 driveway curbs)
    this._box('Exterior', [9.1, 0.062, lzF + 0.05], [7.76, 0.032, 0.14], m.metal);
    // Pedestrian gate stone threshold & digital keypad pedestal
    this._box('Exterior', [-4.4, 0.062, lzF], [2.8, 0.032, 0.26], m.stone);
    this._box('Exterior', [4.55, 0.58, lzF - 0.36], [0.16, 1.16, 0.16], m.metal, { lod: 'medium' });
    this._box('Exterior', [4.55, 1.22, lzF - 0.36], [0.28, 0.34, 0.12], m.darkGrey, { lod: 'detail' });
    this._box('Exterior', [-4.4, 0.96, lzF + 0.05], [2.6, 1.78, 0.08], m.darkGrey);

    // Individual Architectural Mailbox + House Number Plaque
    this.mailbox = MailboxBuilder.buildForVilla(this, {
      lotNumber,
      villaId: this.id,
      lotId: resolvedLotId
    });

    // ORGANIZED COURTYARD PAVING (all topY = 0.06, partitioned with zero overlap & zero sunken gaps)
    // A. Main vehicular driveway (gate -> garage ramp, X: 5.20..13.00, Z: -24.00..-13.40)
    this._box('Exterior', [9.10, 0.02, -18.70], [7.80, 0.08, 10.60], m.paving);
    // B. Pedestrian walkway from gate to front entrance steps (X: -5.80..-3.00, Z: -24.00..-14.80)
    this._box('Exterior', [-4.40, 0.02, -19.40], [2.80, 0.08, 9.20], m.paving);
    // C. Welcoming front courtyard arrival apron & driveway-to-porch cross-walk (X: -6.50..+5.20, Z: -14.80..-13.40; -6.50..-2.30 to -14.20)
    this._box('Exterior', [-0.65, 0.02, -14.10], [11.70, 0.08, 1.40], m.paving);
    // D. Perimeter paved walkways wrapping house sides cleanly to rear terrace (topY = 0.06)
    this._box('Exterior', [-16.65, 0.02, 2.00], [1.30, 0.08, 32.40], m.paving);
    this._box('Exterior', [16.65, 0.02, 0.90], [1.30, 0.08, 28.60], m.paving);
    // E. Link front left veranda flank to left side walkway (X: -16.00..-9.20, Z: -14.20..-11.20)
    this._box('Exterior', [-12.60, 0.02, -12.70], [6.80, 0.08, 3.00], m.paving);

    // Exterior gate threshold apron + smooth transition lip onto outer verge (skipped for VillaExpansion which bridges 4m to sidewalk)
    if (!hasStreetExtension) {
      this._box('Exterior', [9.10, 0.02, -24.70], [7.80, 0.08, 1.40], m.paving);
      this._box('Exterior', [-4.40, 0.02, -24.60], [2.80, 0.08, 1.20], m.paving);
      const lipTheta = Math.atan2(0.085, 0.75);
      const lipCenterY = 0.0175 - 0.05 * Math.cos(lipTheta);
      this._box('Exterior', [9.10, lipCenterY, -25.775], [7.80, 0.10, 0.75], m.stone, { rotation: [-lipTheta, 0, 0], lod: 'medium' });
      this._box('Exterior', [-4.40, lipCenterY, -25.575], [2.80, 0.10, 0.75], m.stone, { rotation: [-lipTheta, 0, 0], lod: 'medium' });
    }

    // F. Architectural curb borders (lancis, topY = 0.075) framing pedestrian walk, driveway & cross-walk
    this._box('ExteriorFinishes', [-5.86, 0.0275, -19.40], [0.12, 0.095, 9.20], m.curb, { lod: 'medium' });
    this._box('ExteriorFinishes', [-2.94, 0.0275, -19.40], [0.12, 0.095, 9.20], m.curb, { lod: 'medium' });
    this._box('ExteriorFinishes', [5.14, 0.0275, -19.40], [0.12, 0.095, 9.20], m.curb, { lod: 'medium' });
    this._box('ExteriorFinishes', [13.06, 0.0275, -18.70], [0.12, 0.095, 10.60], m.curb, { lod: 'medium' });
    this._box('ExteriorFinishes', [1.10, 0.0275, -14.86], [7.96, 0.095, 0.12], m.curb, { lod: 'medium' });

    // G. FULL, GAP-FREE COURTYARD LAWNS (topY = 0.04, bounded tightly against walls, curbs & walkways)
    // Front-left lawn (X: -27.21..-5.92, Z: -23.71..-14.20) + strip along side (X: -27.21..-17.30, Z: -14.20..+15.20)
    this._box('Exterior', [-16.565, 0.01, -18.955], [21.29, 0.06, 9.51], m.grass);
    this._box('Exterior', [-22.255, 0.01, 0.50], [9.91, 0.06, 29.40], m.grass2);
    // Front-center lawn filling 100% between pedestrian walk & vehicle driveway (X: -2.88..+5.08, Z: -23.71..-14.92)
    this._box('Exterior', [1.10, 0.01, -19.315], [7.96, 0.06, 8.79], m.grass2);
    // Front-right & right-side lawns (X: +13.12..+27.21, Z: -23.71..-13.40; X: +17.30..+27.21, Z: -13.40..+15.20)
    this._box('Exterior', [20.165, 0.01, -18.555], [14.09, 0.06, 10.31], m.grass);
    this._box('Exterior', [22.255, 0.01, 0.90], [9.91, 0.06, 28.60], m.grass2);
    // Rear lawns framing the rear terrace & patio cleanly up to rear & side walls
    this._replaceOnInteriorTag = true;
    this._box('Exterior', [-20.005, 0.01, 19.455], [14.41, 0.06, 8.51], m.grass);
    this._box('Exterior', [15.205, 0.01, 19.455], [24.01, 0.06, 8.51], m.grass);
    this._box('Exterior', [-4.80, 0.01, 22.41], [12.00, 0.06, 2.60], m.grass2);
    this._replaceOnInteriorTag = false;

    const rand = createRandom(20261205 + lotNumber * 97);
    const shrubSpots = [
      [-23.0, -18.0], [-14.0, -17.5], [20.5, -17.5], [-21.0, 19.6]
    ];
    for (let i = 0; i < shrubSpots.length; i++) {
      const [sx, sz] = shrubSpots[i];
      const r = 0.65 + rand() * 0.45;
      this._box(
        'Exterior',
        [sx + (rand() - 0.5) * 0.6, 0.04 + r * 0.64, sz + (rand() - 0.5) * 0.6],
        [r * 2.1, r * 1.4, r * 2.1],
        i % 2 === 0 ? m.shrub : m.darkGreen,
        { geometry: this.geometry.sphere(6, 4), lod: 'detail' }
      );
    }

    return this.components;
  }
}
