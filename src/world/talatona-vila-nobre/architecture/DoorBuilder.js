/**
 * Modular Architectural Door Library for LC ENGINE.
 * Emits local-space door components through any host builder that exposes:
 *   _box(group, center, size, material, options) (VillaBuilder)
 *   OR box(center, size, material, options) (FacilityBuilder).
 *
 * Strictly separates residential, commercial, and institutional door profiles
 * so residential restorations never alter facility doors and vice versa.
 */
export const RESIDENTIAL_DOOR_PROFILE = Object.freeze({
  category: 'residential',
  portalWidth: 3.60,
  portalHeight: 3.40,
  leafWidth: 1.135,
  doubleLeafTotal: 2.32,
  pivotLeafWidth: 1.54,
  leafHeight: 2.58,
  thickness: 0.08,
  pivotThickness: 0.09,
  frameThickness: 0.15,
  casingWidth: 0.18,
  thresholdHeight: 0.08,
  transomBarHeight: 0.10,
  transomHeight: 0.49,
  handleLength: 0.96,
  lodMain: 'primary',
  lodDetail: 'medium'
});

export const COMMERCIAL_DOOR_PROFILE = Object.freeze({
  category: 'commercial',
  defaultWidth: 8.0,
  defaultHeight: 3.4,
  frameThickness: 0.12
});

export const INSTITUTIONAL_DOOR_PROFILE = Object.freeze({
  category: 'institutional',
  defaultWidth: 6.2,
  defaultHeight: 3.4,
  frameThickness: 0.18
});

export const DOOR_PROFILES = Object.freeze({
  residential: RESIDENTIAL_DOOR_PROFILE,
  commercial: COMMERCIAL_DOOR_PROFILE,
  institutional: INSTITUTIONAL_DOOR_PROFILE
});

export const RESIDENTIAL_VISUAL_CONFIG = Object.freeze({
  category: 'residential',
  doorProfile: 'luxury_residential',
  windowMaterial: 'residential_dark_tint_glass',
  preserveFacilities: true
});

export class DoorBuilder {
  static _emit(host, group, center, size, material, options = {}) {
    if (typeof host._box === 'function') {
      host._box(group, center, size, material, options);
    } else {
      host.box(center, size, material, options);
    }
  }

  // Preserved helper for non-residential doors (hospital, clinic, commercial, institutional, churches)
  static _emitRotated(host, group, center, size, material, rotationY, options = {}) {
    const { _offset, ...rest } = options;
    const [dx, dy, dz] = _offset ?? [0, 0, 0];
    if (Math.abs(rotationY) < 1e-4) {
      this._emit(host, group, [center[0] + dx, center[1] + dy, center[2] + dz], size, material, rest);
      return;
    }
    const c = Math.cos(rotationY), s = Math.sin(rotationY);
    const wx = center[0] + dx * c + dz * s;
    const wz = center[2] - dx * s + dz * c;
    this._emit(host, group, [wx, center[1] + dy, wz], size, material, {
      ...rest,
      rotation: [0, rotationY, 0]
    });
  }

  // Dedicated residential emitter: ALWAYS applies local [dx, dy, dz] offset around origin [cx, y0, z]
  // even when rotationY === 0, ensuring doors and sliding panels never collapse onto y0.
  static _emitResidential(host, group, origin, size, material, rotationY, offset, options = {}) {
    const c = Math.cos(rotationY), s = Math.sin(rotationY);
    const [dx, dy, dz] = offset;
    const wx = origin[0] + dx * c + dz * s;
    const wy = origin[1] + dy;
    const wz = origin[2] - dx * s + dz * c;
    this._emit(host, group, [wx, wy, wz], size, material, {
      ...options,
      rotation: Math.abs(rotationY) < 1e-4 ? [0, 0, 0] : [0, rotationY, 0]
    });
  }

  /**
   * Builds a monumental, proportional luxury residential entrance door inside a villa portal.
   * All structural elements fill the 3.60m x 3.40m portal cleanly from threshold y0 up to lintel y1.
   */
  static buildResidentialDoor(host, config) {
    const profile = RESIDENTIAL_DOOR_PROFILE;
    const {
      group = 'Doors',
      type = 'double_door',
      cx = -4.4,
      y0 = 0.45,
      y1 = 3.85,
      z = -10.82,
      width = profile.portalWidth,
      thickness = 0.36,
      rotationY = 0,
      materials: m,
      geometry: g,
      glassMaterial = m.residentialDarkTintGlass ?? m.smokedGlass
    } = config;

    const h = y1 - y0;
    const frameDepth = thickness + 0.08;
    const frameW = profile.frameThickness;
    const origin = [cx, y0, z];

    const place = (dx, dy, dz, sx, sy, sz, mat, lod = profile.lodMain, extra = {}) => {
      this._emitResidential(host, group, origin, [sx, sy, sz], mat, rotationY, [dx, dy, dz], {
        ...extra,
        lod
      });
    };

    const isClassic = type === 'residential_classic';
    const isPivot = type === 'pivot_luxury';

    const outerFrameMat = isClassic ? m.stone : (m.residentialWindowFrame ?? m.darkGrey);
    const casingMat = isClassic ? m.stone : m.aluminum;
    const leafMat = isClassic ? (m.residentialDoorClassic ?? m.treatedWood) : (m.residentialDoorTimber ?? m.wood);
    const panelAccentMat = isClassic ? (m.residentialDoorTimber ?? m.wood) : (m.residentialWindowFrame ?? m.darkGrey);
    const hwMat = isClassic ? m.gold : m.stainlessSteel;

    // 1. Grounded Marble Threshold (Soleira) bridging portal & top entrance step (y0 .. y0 + 0.08)
    place(0, profile.thresholdHeight / 2, -0.07, width + 0.24, profile.thresholdHeight, frameDepth + 0.14, m.marble, profile.lodMain);

    // 2. Outer Structural Frame (Ombreiras & Padieira) + Exterior Casing (Guarnição) & Lintel Crown
    place(-width / 2 + frameW / 2, h / 2, 0, frameW, h, frameDepth, outerFrameMat, profile.lodMain);
    place(width / 2 - frameW / 2, h / 2, 0, frameW, h, frameDepth, outerFrameMat, profile.lodMain);
    place(0, h - frameW / 2, 0, width, frameW, frameDepth, outerFrameMat, profile.lodMain);
    // Exterior proud molding trim + stepped cornice crown at front wall plane
    place(-width / 2 - 0.02, h / 2, -frameDepth / 2 + 0.01, profile.casingWidth, h + 0.06, 0.06, casingMat, profile.lodMain);
    place(width / 2 + 0.02, h / 2, -frameDepth / 2 + 0.01, profile.casingWidth, h + 0.06, 0.06, casingMat, profile.lodMain);
    place(0, h + 0.03, -frameDepth / 2 + 0.01, width + 0.34, 0.14, 0.08, casingMat, profile.lodMain);

    const innerW = width - frameW * 2;
    const innerH = h - frameW - profile.thresholdHeight;
    const transomBarH = profile.transomBarHeight;
    const transomH = Math.max(0.32, Math.min(profile.transomHeight, innerH * 0.18));
    const doorH = innerH - transomH - transomBarH;
    const doorBaseY = profile.thresholdHeight;
    const doorCenterY = doorBaseY + doorH / 2;
    const transomBarY = doorBaseY + doorH + transomBarH / 2;
    const transomCenterY = doorBaseY + doorH + transomBarH + transomH / 2;
    const leafZ = -0.05; // Properly seated inside jambs with crisp architectural reveal

    // 3. Horizontal Transom Bar & Glazed Architectural Transom (Bandeira em Vidro Fumê Integral)
    place(0, transomBarY, -0.02, innerW, transomBarH, frameDepth * 0.72, outerFrameMat, profile.lodMain);
    place(0, transomCenterY, -0.02, innerW - 0.02, transomH, 0.08, m.residentialWindowFrame ?? m.darkGrey, profile.lodMain, {
      geometry: g.windowFrame(true)
    });
    // Full-aperture glassPane (note: host._box already divides size by 2 for [-1..1] unit quad)
    place(0, transomCenterY, -0.02, innerW - 0.10, transomH - 0.08, 1, glassMaterial, profile.lodMain, {
      geometry: g.glassPane()
    });

    // 4. Flanking Architectural Sidelights (Vidro Fumê Integral) + Centered Monumental Door Leaf/Leaves
    const mullionW = 0.09;
    const leafGroupW = isPivot ? profile.pivotLeafWidth : profile.doubleLeafTotal;
    const sidelightW = Math.max(0.28, (innerW - leafGroupW - mullionW * 2) / 2);

    for (const side of [-1, 1]) {
      const mullionX = side * (leafGroupW / 2 + mullionW / 2);
      const sideX = side * (leafGroupW / 2 + mullionW + sidelightW / 2);
      // Vertical divider mullion separating door leaves from sidelights
      place(mullionX, doorCenterY, -0.02, mullionW, doorH, frameDepth * 0.72, outerFrameMat, profile.lodMain);
      // Full-height sidelight frame + mid-transom divider + full-coverage dark smoked glass
      place(sideX, doorCenterY, -0.02, sidelightW, doorH, 0.08, m.residentialWindowFrame ?? m.darkGrey, profile.lodMain, {
        geometry: g.windowFrame(false)
      });
      place(sideX, doorCenterY, -0.02, sidelightW - 0.04, 0.05, 0.09, m.residentialWindowFrame ?? m.darkGrey, profile.lodDetail);
      place(sideX, doorCenterY, -0.02, sidelightW - 0.08, doorH - 0.08, 1, glassMaterial, profile.lodMain, {
        geometry: g.glassPane()
      });
    }

    if (isPivot) {
      // Single Monumental Architectural Pivot Leaf (1.54m x 2.58m x 0.09m)
      const leafThick = profile.pivotThickness;
      place(0, doorCenterY, leafZ, leafGroupW, doorH, leafThick, leafMat, profile.lodMain);
      // Subtle top/side shadow gap molding + horizontal brushed-metal architectural inlays
      for (const iy of [0.58, 1.18, 1.78, 2.34]) {
        if (iy < doorH - 0.14) {
          place(0, doorBaseY + iy, leafZ - leafThick / 2 - 0.01, leafGroupW * 0.88, 0.04, 0.02, hwMat, profile.lodDetail);
        }
      }
      // Full-height brushed steel pull bar + standoff brackets + lock cylinder & escutcheon
      place(leafGroupW * 0.33, doorCenterY, leafZ - leafThick / 2 - 0.07, 0.06, doorH * 0.74, 0.06, hwMat, profile.lodDetail);
      place(leafGroupW * 0.33, doorCenterY + doorH * 0.33, leafZ - leafThick / 2 - 0.035, 0.045, 0.045, 0.07, hwMat, profile.lodDetail);
      place(leafGroupW * 0.33, doorCenterY - doorH * 0.33, leafZ - leafThick / 2 - 0.035, 0.045, 0.045, 0.07, hwMat, profile.lodDetail);
      place(leafGroupW * 0.40, doorBaseY + 1.02, leafZ - leafThick / 2 - 0.02, 0.055, 0.16, 0.03, hwMat, profile.lodDetail);
      // Top & bottom stainless pivot shoes
      place(-leafGroupW * 0.36, doorBaseY + 0.045, leafZ - 0.02, 0.15, 0.07, 0.14, hwMat, profile.lodDetail);
      place(-leafGroupW * 0.36, doorBaseY + doorH - 0.045, leafZ - 0.02, 0.15, 0.07, 0.14, hwMat, profile.lodDetail);
    } else {
      // Balanced Luxury Double Doors (2 x 1.135m x 2.58m x 0.08m)
      const leafW = leafGroupW / 2 - 0.025;
      const leafThick = profile.thickness;
      for (const side of [-1, 1]) {
        const lx = side * (leafW / 2 + 0.015);
        place(lx, doorCenterY, leafZ, leafW, doorH, leafThick, leafMat, profile.lodMain);
        // Sculpted coffered upper & lower architectural reliefs + perimeter shadow line
        place(lx, doorCenterY + 0.54, leafZ - leafThick / 2 - 0.014, leafW * 0.68, doorH * 0.35, 0.03, panelAccentMat, profile.lodDetail);
        place(lx, doorCenterY - 0.58, leafZ - leafThick / 2 - 0.014, leafW * 0.68, doorH * 0.29, 0.03, panelAccentMat, profile.lodDetail);
        // Bottom architectural kickplate
        place(lx, doorBaseY + 0.10, leafZ - leafThick / 2 - 0.012, leafW * 0.90, 0.18, 0.025, hwMat, profile.lodDetail);

        // 3 Barrel Hinges on outer stiles
        const hingeX = side * (leafGroupW / 2 - 0.025);
        for (const hy of [0.30, doorH * 0.5, doorH - 0.28]) {
          place(hingeX, doorBaseY + hy, leafZ - leafThick / 2 - 0.015, 0.045, 0.15, 0.045, hwMat, profile.lodDetail);
        }

        // Bold Architectural Pull Bars (0.96m tall) + standoffs
        const pullX = side * 0.15;
        place(pullX, doorBaseY + 1.32, leafZ - leafThick / 2 - 0.07, 0.05, profile.handleLength, 0.055, hwMat, profile.lodDetail);
        place(pullX, doorBaseY + 1.32 + profile.handleLength * 0.42, leafZ - leafThick / 2 - 0.035, 0.04, 0.04, 0.07, hwMat, profile.lodDetail);
        place(pullX, doorBaseY + 1.32 - profile.handleLength * 0.42, leafZ - leafThick / 2 - 0.035, 0.04, 0.04, 0.07, hwMat, profile.lodDetail);
      }
      // Central astragal + lock cylinder & escutcheon
      place(0, doorCenterY, leafZ - 0.02, 0.055, doorH, leafThick + 0.02, panelAccentMat, profile.lodDetail);
      place(0.08, doorBaseY + 1.00, leafZ - leafThick / 2 - 0.02, 0.065, 0.17, 0.03, hwMat, profile.lodDetail);
    }
  }

  /**
   * Builds a residential sliding glass patio/balcony door with full-aperture dark smoked glass.
   */
  static buildResidentialSlidingDoor(host, config) {
    const profile = RESIDENTIAL_DOOR_PROFILE;
    const {
      group = 'Doors',
      cx = 0,
      y0 = 0.45,
      y1 = 3.65,
      z = 0,
      width = 4.6,
      thickness = 0.36,
      rotationY = 0,
      materials: m,
      geometry: g,
      glassMaterial = m.residentialDarkTintGlass ?? m.smokedGlass
    } = config;

    const h = y1 - y0;
    const frameDepth = thickness + 0.06;
    const frameW = 0.12;
    const frameMat = m.residentialWindowFrame ?? m.darkGrey;
    const origin = [cx, y0, z];

    const place = (dx, dy, dz, sx, sy, sz, mat, lod = profile.lodMain, extra = {}) => {
      this._emitResidential(host, group, origin, [sx, sy, sz], mat, rotationY, [dx, dy, dz], {
        ...extra,
        lod
      });
    };

    // Marble sill threshold + outer perimeter frame
    place(0, 0.04, 0, width + 0.16, 0.08, frameDepth + 0.10, m.marble, profile.lodMain);
    place(-width / 2 + frameW / 2, h / 2, 0, frameW, h, frameDepth, frameMat, profile.lodMain);
    place(width / 2 - frameW / 2, h / 2, 0, frameW, h, frameDepth, frameMat, profile.lodMain);
    place(0, h - frameW / 2, 0, width, frameW, frameDepth, frameMat, profile.lodMain);

    const innerW = width - frameW * 2;
    const innerH = h - frameW - 0.08;
    const leafCenterY = 0.08 + innerH / 2;
    const leafW = innerW * 0.52;

    for (const [sx, lz] of [[-innerW * 0.24, -0.04], [innerW * 0.24, 0.05]]) {
      place(sx, leafCenterY, lz, leafW, innerH, 0.06, frameMat, profile.lodMain, {
        geometry: g.windowFrame(false)
      });
      place(sx, leafCenterY, lz, leafW - 0.08, innerH - 0.10, 1, glassMaterial, profile.lodMain, {
        geometry: g.glassPane()
      });
    }
    place(-0.18, 1.24, -0.09, 0.05, 0.62, 0.05, m.stainlessSteel, profile.lodDetail);
    place(0.18, 1.24, 0.00, 0.05, 0.62, 0.05, m.stainlessSteel, profile.lodDetail);
  }

  /**
   * Builds a complete architectural door assembly inside an open wall aperture.
   * Residential doors route exclusively through dedicated residential builders;
   * non-residential calls (hospitals, clinics, stores, supermarkets, churches, admin, police)
   * keep their exact preserved geometry and materials.
   */
  static buildDoor(host, config) {
    if (config?.category === 'residential') {
      if (config.type === 'sliding_glass') {
        return this.buildResidentialSlidingDoor(host, config);
      }
      return this.buildResidentialDoor(host, config);
    }

    const {
      group = 'Doors',
      type = 'residential_contemporary',
      cx = 0,
      y0 = 0,
      y1 = 3.2,
      z = 0,
      width = 2.4,
      thickness = 0.36,
      rotationY = 0,
      materials: m,
      geometry: g,
      frameMaterial,
      leafMaterial,
      hardwareMaterial,
      omitLeaves = false,
      doubleLeaf = type === 'double_door' || type === 'commercial_door' || type === 'hospital_door' || type === 'institutional_door' || width >= 2.2
    } = config;

    const h = y1 - y0;
    const frameDepth = thickness + 0.08;
    const frameW = type === 'institutional_door' ? 0.18 : 0.12;

    const fMat = frameMaterial ?? (
      type === 'institutional_door' ? m.stone
        : type === 'residential_classic' ? m.treatedWood
          : type === 'glass_door' || type === 'sliding_glass' || type === 'commercial_door' || type === 'hospital_door' ? m.aluminum
            : m.darkGrey
    );
    const lMat = leafMaterial ?? (
      type === 'glass_door' || type === 'sliding_glass' || type === 'commercial_door' ? m.glass
        : type === 'hospital_door' ? m.white
          : type === 'technical_door' || type === 'service_door' ? m.graphite
            : type === 'residential_classic' ? m.treatedWood
              : m.wood
    );
    const hwMat = hardwareMaterial ?? (
      type === 'institutional_door' || type === 'residential_classic' ? m.gold : m.stainlessSteel
    );

    const origin = [cx, y0, z];
    const place = (dx, dy, dz, sx, sy, sz, mat, lod = 'medium', extra = {}) => {
      this._emitRotated(host, group, origin, [sx, sy, sz], mat, rotationY, {
        ...extra,
        lod,
        _offset: [dx, dy, dz]
      });
    };

    // 1. Stone / Stainless Threshold (Soleira)
    place(0, 0.04, -0.02, width + 0.16, 0.08, frameDepth + 0.10, type === 'hospital_door' ? m.stainlessSteel : m.marble, 'medium');

    // 2. Outer Frame, Casing (Guarnição) & Header Lintel
    place(-width / 2 + frameW / 2, h / 2, 0, frameW, h, frameDepth, fMat, 'medium');
    place(width / 2 - frameW / 2, h / 2, 0, frameW, h, frameDepth, fMat, 'medium');
    place(0, h - frameW / 2, 0, width, frameW, frameDepth, fMat, 'medium');
    // Exterior decorative casing trim (guarnição)
    place(-width / 2 - 0.03, h / 2, -frameDepth / 2 + 0.02, 0.08, h + 0.06, 0.05, fMat, 'detail');
    place(width / 2 + 0.03, h / 2, -frameDepth / 2 + 0.02, 0.08, h + 0.06, 0.05, fMat, 'detail');
    place(0, h + 0.03, -frameDepth / 2 + 0.02, width + 0.20, 0.10, 0.05, fMat, 'detail');

    const innerW = width - frameW * 2;
    const innerH = h - frameW - 0.06;
    const leafCenterY = 0.07 + innerH / 2;
    const leafZ = 0.02;

    if (type === 'sliding_glass') {
      const leafW = innerW * 0.52;
      for (const [sx, lz] of [[-innerW * 0.24, -0.03], [innerW * 0.24, 0.05]]) {
        place(sx, leafCenterY, lz, leafW, innerH, 0.05, m.aluminum, 'medium', {
          geometry: g.windowFrame(false)
        });
        place(sx, leafCenterY, lz, leafW * 0.90, innerH * 0.92, 0.03, m.glass, 'medium');
      }
      place(-0.18, 1.15, -0.08, 0.05, 0.55, 0.06, m.stainlessSteel, 'detail');
      place(0.18, 1.15, 0.00, 0.05, 0.55, 0.06, m.stainlessSteel, 'detail');
      return;
    }

    if (doubleLeaf) {
      const isGlazed = type === 'glass_door' || type === 'commercial_door' || type === 'hospital_door';
      const doorGroupW = innerW > 4.2 ? Math.min(3.4, innerW * 0.44) : innerW;
      const doorH = innerH > 3.7 ? 3.35 : innerH;
      const activeLeafCenterY = 0.07 + doorH / 2;
      const mullionW = 0.10;
      const sidelightTotal = Math.max(0, (innerW - doorGroupW - mullionW * 2) / 2);

      // Frame wide monumental portals with glazed sidelight bays and transom bar instead of oversized leaves
      if (sidelightTotal > 0.18) {
        for (const side of [-1, 1]) {
          const mx = side * (doorGroupW / 2 + mullionW / 2);
          const sx = side * (doorGroupW / 2 + mullionW + sidelightTotal / 2);
          place(mx, leafCenterY, 0, mullionW, innerH, frameDepth * 0.78, fMat, 'medium');
          place(sx, leafCenterY, 0, sidelightTotal, innerH, 0.08, fMat, 'medium', { geometry: g.windowFrame(sidelightTotal > 2.2) });
          place(sx, leafCenterY, 0.02, Math.max(0.1, sidelightTotal - 0.10), innerH - 0.12, 0.04, m.glass, 'medium');
        }
      }
      if (innerH - doorH > 0.28) {
        const transomBarY = 0.07 + doorH + 0.05;
        const transomH = innerH - doorH - 0.10;
        const transomY = 0.07 + doorH + 0.10 + transomH / 2;
        place(0, transomBarY, 0, doorGroupW, 0.10, frameDepth * 0.78, fMat, 'medium');
        place(0, transomY, 0, doorGroupW, transomH, 0.08, fMat, 'medium', { geometry: g.windowFrame(true) });
        place(0, transomY, 0.02, doorGroupW - 0.10, transomH - 0.10, 0.04, m.glass, 'medium');
      }

      const leafW = doorGroupW / 2 - 0.02;
      if (!omitLeaves) {
        for (const side of [-1, 1]) {
          const lx = side * (leafW / 2 + 0.01);
          if (isGlazed) {
            place(lx, activeLeafCenterY, leafZ, leafW, doorH, 0.07, fMat, 'medium', { geometry: g.windowFrame(false) });
            place(lx, activeLeafCenterY + 0.14, leafZ, leafW * 0.84, Math.max(0.4, doorH - 0.52), 0.04, m.glass, 'medium');
            place(lx, 0.24, leafZ, leafW * 0.92, 0.34, 0.08, m.stainlessSteel, 'detail');
          } else {
            place(lx, activeLeafCenterY, leafZ, leafW, doorH, 0.09, lMat, 'medium');
            place(lx, activeLeafCenterY + 0.35, leafZ - 0.045, leafW * 0.68, doorH * 0.34, 0.03, fMat, 'detail');
            place(lx, activeLeafCenterY - 0.55, leafZ - 0.045, leafW * 0.68, doorH * 0.28, 0.03, fMat, 'detail');
          }

          const hingeX = side * (doorGroupW / 2 - 0.03);
          for (const hy of [0.35, doorH * 0.5, doorH - 0.28]) {
            place(hingeX, hy, leafZ - 0.04, 0.05, 0.14, 0.05, hwMat, 'detail');
          }

          const pullX = side * 0.18;
          place(pullX, 1.32, leafZ - 0.08, 0.05, 0.68, 0.07, hwMat, 'detail');
          place(pullX, 1.62, leafZ - 0.05, 0.04, 0.04, 0.07, hwMat, 'detail');
          place(pullX, 1.02, leafZ - 0.05, 0.04, 0.04, 0.07, hwMat, 'detail');
        }
        place(0, activeLeafCenterY, leafZ - 0.02, 0.06, doorH, 0.10, fMat, 'detail');
        place(0.08, 0.96, leafZ - 0.055, 0.07, 0.16, 0.03, hwMat, 'detail');
      }
      return {
        doorGroupW,
        doorH,
        activeLeafCenterY,
        leafW,
        leafZ
      };
    } else {
      place(0, leafCenterY, leafZ, innerW, innerH, 0.09, lMat, 'medium');
      if (type === 'pivot_luxury') {
        for (const iy of [0.7, 1.4, 2.1, 2.7]) {
          if (iy < innerH) place(0, iy, leafZ - 0.05, innerW * 0.86, 0.04, 0.02, hwMat, 'detail');
        }
        place(innerW * 0.34, leafCenterY, leafZ - 0.09, 0.06, innerH * 0.72, 0.08, hwMat, 'detail');
      } else if (type === 'technical_door' || type === 'service_door') {
        place(0, 0.55, leafZ - 0.05, innerW * 0.65, 0.45, 0.03, m.darkGrey, 'detail');
        place(0, 1.12, leafZ - 0.08, innerW * 0.78, 0.08, 0.07, m.stainlessSteel, 'detail');
      } else {
        place(0, leafCenterY + 0.42, leafZ - 0.05, innerW * 0.66, innerH * 0.32, 0.03, fMat, 'detail');
        place(0, leafCenterY - 0.50, leafZ - 0.05, innerW * 0.66, innerH * 0.28, 0.03, fMat, 'detail');
        place(innerW * 0.36, 1.06, leafZ - 0.07, 0.16, 0.04, 0.08, hwMat, 'detail');
        place(innerW * 0.40, 0.96, leafZ - 0.055, 0.06, 0.16, 0.03, hwMat, 'detail');
      }
      for (const hy of [0.35, innerH * 0.5, innerH - 0.28]) {
        place(-innerW / 2 + 0.03, hy, leafZ - 0.04, 0.05, 0.14, 0.05, hwMat, 'detail');
      }
    }
  }

  /**
   * Motorized Sectional Garage Door with side guides, lintel header, vision lites & handle.
   */
  static buildGarageDoor(host, config) {
    const {
      group = 'Garage',
      category = 'residential',
      cx = 9.1,
      y0 = 0.45,
      y1 = 3.55,
      z = -11.0,
      width = 7.4,
      materials: m,
      glassMaterial
    } = config;

    const h = y1 - y0;
    const cy = (y0 + y1) / 2;
    const panelW = width - 0.32;
    const panelH = h - 0.16;
    const isRes = category === 'residential';
    const mainLod = isRes ? 'primary' : 'medium';
    const ribLod = isRes ? 'medium' : 'detail';
    const visionGlass = glassMaterial ?? (isRes ? (m.residentialDarkTintGlass ?? m.smokedGlass) : m.smokedGlass);

    // 1. Exterior Aluminum Surround & Top Torsion Header Box
    this._emit(host, group, [cx, y1 - 0.09, z + 0.16], [width, 0.18, 0.34], m.aluminum, { lod: mainLod });
    this._emit(host, group, [cx - width / 2 + 0.09, cy, z + 0.16], [0.18, h, 0.34], m.aluminum, { lod: mainLod });
    this._emit(host, group, [cx + width / 2 - 0.09, cy, z + 0.16], [0.18, h, 0.34], m.aluminum, { lod: mainLod });
    // Vertical steel side guide tracks inside jambs
    this._emit(host, group, [cx - width / 2 + 0.22, cy, z + 0.34], [0.08, panelH, 0.12], m.stainlessSteel, { lod: ribLod });
    this._emit(host, group, [cx + width / 2 - 0.22, cy, z + 0.34], [0.08, panelH, 0.12], m.stainlessSteel, { lod: ribLod });

    // 2. Main Sectional Door Leaf & Horizontal Segment Ribs + Bottom Rubber Seal
    this._emit(host, group, [cx, cy - 0.04, z + 0.26], [panelW, panelH, 0.12], m.darkGrey, { lod: mainLod });
    this._emit(host, group, [cx, y0 + 0.04, z + 0.25], [panelW, 0.08, 0.14], m.black, { lod: ribLod });
    for (let i = 1; i <= 3; i++) {
      const ry = y0 + (panelH * i) / 4;
      this._emit(host, group, [cx, ry, z + 0.19], [panelW - 0.06, 0.065, 0.04], m.graphite, { lod: ribLod });
    }
    // Top row of 4 dark obsidian glass vision lites for modern residential garage contrast
    if (isRes && visionGlass) {
      const liteW = 1.25;
      const liteY = y1 - 0.52;
      for (const ox of [-2.4, -0.8, 0.8, 2.4]) {
        this._emit(host, group, [cx + ox, liteY, z + 0.19], [liteW, 0.36, 0.04], m.black, { lod: ribLod });
        this._emit(host, group, [cx + ox, liteY, z + 0.172], [liteW - 0.08, 0.28, 0.02], visionGlass, { lod: ribLod });
      }
    }
    // Recessed central lock / manual override handle
    this._emit(host, group, [cx, y0 + 0.85, z + 0.18], [0.28, 0.10, 0.045], m.stainlessSteel, { lod: ribLod });
  }
}
