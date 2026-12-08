import { SpatialTransform } from '../../../core/WorldSpace.js';
import { WORLD_CONFIG } from '../WorldConfig.js';
import { createRandom } from '../../../core/Random.js';
import { DoorBuilder } from '../architecture/DoorBuilder.js';

/**
 * Reusable architectural component builder for institutional, commercial,
 * healthcare, religious, and leisure complexes on the LC ENGINE.
 * Uses SpatialTransform so local coordinates map consistently to world space
 * regardless of parcel rotationY (0, Math.PI, +-Math.PI/2).
 */
export class FacilityBuilder {
  constructor(engine, materials, hierarchy, spec) {
    this.engine = engine;
    this.m = materials;
    this.g = engine.geometry;
    this.hierarchy = hierarchy;
    this.spec = spec;
    this.id = spec.id;
    this.chunk = spec.zone || spec.id;
    this.rotationY = spec.rotationY ?? 0;
    this.transform = new SpatialTransform(
      [spec.position.x, spec.position.y ?? 0, spec.position.z],
      [0, this.rotationY, 0],
      [1, 1, 1]
    );
    this.exclusionBoxes = [];
    this.colliders = [];
    this.propColliders = [];
    this.walkableSurfaces = [];
    this.interactiveStore = false;
    this.dynamicDoorSpecs = [];
    this.npcAttendantSpec = null;
  }

  _addRaw(geometry, localPos, localScale, material, localRot = [0, 0, 0], lod = 'primary') {
    const model = this.transform.composeChild(localPos, localRot, localScale);
    this.engine.addObject({
      geometry,
      model,
      material,
      chunk: this.chunk,
      lod
    });
  }

  box(center, size, material, options = {}) {
    this._addRaw(
      options.geometry ?? this.g.cube(),
      center,
      [size[0] / 2, size[1] / 2, size[2] / 2],
      material,
      options.rotation ?? [0, 0, 0],
      options.lod ?? 'primary'
    );
  }

  cylinder(center, radiusX, height, radiusZ, material, options = {}) {
    const geom = options.tapered
      ? this.g.taperedCylinder(options.segments ?? 10, options.bottomR ?? 1, options.topR ?? 0.7, true)
      : this.g.cappedCylinder(options.segments ?? 10);
    this._addRaw(
      geom,
      center,
      [radiusX, height / 2, radiusZ ?? radiusX],
      material,
      options.rotation ?? [0, 0, 0],
      options.lod ?? 'primary'
    );
  }

  sphere(center, radii, material, options = {}) {
    this._addRaw(
      this.g.sphere(options.segments ?? 8, options.rings ?? 6),
      center,
      radii,
      material,
      options.rotation ?? [0, 0, 0],
      options.lod ?? 'detail'
    );
  }

  // Wall along local X at fixed Z
  wallX(x0, x1, y0, y1, z, thickness, material, lod = 'primary') {
    const w = x1 - x0;
    const h = y1 - y0;
    if (w <= 0.03 || h <= 0.03) return;
    this.box([(x0 + x1) / 2, (y0 + y1) / 2, z], [w, h, thickness], material, { lod });
  }

  // Wall along local Z at fixed X
  wallZ(z0, z1, y0, y1, x, thickness, material, lod = 'primary') {
    const d = z1 - z0;
    const h = y1 - y0;
    if (d <= 0.03 || h <= 0.03) return;
    this.box([x, (y0 + y1) / 2, (z0 + z1) / 2], [thickness, h, d], material, { lod });
  }

  // Segmented wall along X with true geometric openings [{ x0, x1, y0, y1 }]
  segmentedWallX(xStart, xEnd, yBottom, yTop, z, thickness, material, openings = []) {
    const sorted = [...openings].sort((a, b) => a.x0 - b.x0);
    let cursor = xStart;
    for (const op of sorted) {
      if (op.x0 > cursor) {
        this.wallX(cursor, op.x0, yBottom, yTop, z, thickness, material);
      }
      if (op.y0 > yBottom) {
        this.wallX(op.x0, op.x1, yBottom, op.y0, z, thickness, material);
      }
      if (op.y1 < yTop) {
        this.wallX(op.x0, op.x1, op.y1, yTop, z, thickness, material);
      }
      cursor = Math.max(cursor, op.x1);
    }
    if (cursor < xEnd) {
      this.wallX(cursor, xEnd, yBottom, yTop, z, thickness, material);
    }
  }

  // Segmented wall along Z with true geometric openings [{ z0, z1, y0, y1 }]
  segmentedWallZ(zStart, zEnd, yBottom, yTop, x, thickness, material, openings = []) {
    const sorted = [...openings].sort((a, b) => a.z0 - b.z0);
    let cursor = zStart;
    for (const op of sorted) {
      if (op.z0 > cursor) {
        this.wallZ(cursor, op.z0, yBottom, yTop, x, thickness, material);
      }
      if (op.y0 > yBottom) {
        this.wallZ(op.z0, op.z1, yBottom, op.y0, x, thickness, material);
      }
      if (op.y1 < yTop) {
        this.wallZ(op.z0, op.z1, op.y1, yTop, x, thickness, material);
      }
      cursor = Math.max(cursor, op.z1);
    }
    if (cursor < zEnd) {
      this.wallZ(cursor, zEnd, yBottom, yTop, x, thickness, material);
    }
  }

  // Recessed glazed window assembly with frame, stone sill (pingadeira), header trim, and glass pane
  windowX(cx, y0, y1, z, width, options = {}) {
    const h = y1 - y0;
    const cy = (y0 + y1) / 2;
    const frameMat = options.frameMaterial ?? this.m.aluminum;
    const glassMat = options.glassMaterial ?? this.m.glass;
    const withMullion = options.withMullion !== false;

    this.box([cx, cy, z], [width, h, 0.28], frameMat, {
      geometry: this.g.windowFrame(withMullion),
      lod: 'medium'
    });
    this.box([cx, y0 - 0.05, z - 0.08], [width + 0.28, 0.11, 0.42], this.m.stone, { lod: 'detail' });
    this.box([cx, y1 + 0.04, z - 0.05], [width + 0.22, 0.09, 0.30], this.m.stone, { lod: 'detail' });
    this.box([cx, cy, z + 0.04], [width * 0.94, h * 0.94, 1], glassMat, {
      geometry: this.g.glassPane(),
      lod: 'medium'
    });
  }

  windowZ(x, y0, y1, cz, depth, options = {}) {
    const h = y1 - y0;
    const cy = (y0 + y1) / 2;
    const frameMat = options.frameMaterial ?? this.m.aluminum;
    const glassMat = options.glassMaterial ?? this.m.glass;
    const withMullion = options.withMullion !== false;

    this.box([x, cy, cz], [depth, h, 0.28], frameMat, {
      geometry: this.g.windowFrame(withMullion),
      rotation: [0, Math.PI / 2, 0],
      lod: 'medium'
    });
    this.box([x - 0.08, y0 - 0.05, cz], [0.42, 0.11, depth + 0.28], this.m.stone, { lod: 'detail' });
    this.box([x - 0.05, y1 + 0.04, cz], [0.30, 0.09, depth + 0.22], this.m.stone, { lod: 'detail' });
    this.box([x + 0.04, cy, cz], [depth * 0.94, h * 0.94, 1], glassMat, {
      geometry: this.g.glassPane(),
      rotation: [0, Math.PI / 2, 0],
      lod: 'medium'
    });
  }

  // Modular architectural automatic/double entrance doors + interior visible reception lighting
  automaticDoorsX(cx, y0, y1, z, width, materialFrame = this.m.aluminum) {
    const h = y1 - y0;
    const isHospital = this.spec?.type === 'hospital' || this.spec?.category === 'medical_clinic';
    const isAdminOrPolice = this.spec?.type === 'government_facility' || this.spec?.type === 'law_enforcement_facility';
    const doorType = isHospital ? 'hospital_door' : isAdminOrPolice ? 'institutional_door' : 'commercial_door';

    const doorMetrics = DoorBuilder.buildDoor(this, {
      type: doorType,
      cx,
      y0,
      y1,
      z,
      width,
      thickness: 0.40,
      materials: this.m,
      geometry: this.g,
      frameMaterial: materialFrame,
      doubleLeaf: true,
      omitLeaves: Boolean(this.interactiveStore)
    });

    if (this.interactiveStore && doorMetrics) {
      this.dynamicDoorSpecs.push({
        cx,
        y0,
        y1,
        z,
        width,
        frameMaterial: materialFrame,
        ...doorMetrics
      });
      // Piso cerâmico de entrada e iluminação de teto sem bloquear a passagem interior
      this.box([cx, y0 + 0.02, z + 3.8], [width * 1.6, 0.04, 7.2], this.m.porcelain, { lod: 'detail' });
      this.box([cx, y0 + h * 0.85, z + 3.8], [width * 1.15, 0.18, 0.24], this.m.ledWarm, { lod: 'detail' });
      return doorMetrics;
    }

    // Interior reception backdrop, porcelain floor & warm reception light visible behind entrance
    this.box([cx, y0 + 0.04, z + 3.8], [width * 1.6, 0.08, 7.2], this.m.porcelain, { lod: 'detail' });
    this.box([cx, y0 + 0.65, z + 3.2], [width * 0.8, 1.15, 0.9], this.m.wood, { lod: 'detail' });
    this.box([cx, y0 + h * 0.72, z + 4.4], [width * 1.15, 0.26, 0.24], this.m.ledWarm, { lod: 'detail' });
    return doorMetrics;
  }

  /**
   * Constrói interior caminhável para lojas, supermercados, bar e snack-bars:
   * - Colisores segmentados nas paredes exteriores deixando a(s) abertura(s) de porta livres
   * - Piso interior polido, prateleiras coloridas e balcão de atendimento
   * - Especificação de posicionamento do NPC Atendente atrás do balcão
   */
  buildWalkableInterior({
    xL,
    xR,
    zF,
    zB,
    yFloor,
    wallTopY,
    wt = 0.36,
    doorOpenings = [], // [{ cx, width }]
    counter = { cx: 0, cz: 6, width: 8, depth: 1.4, height: 1.12 },
    aisles = [], // [{ cx, cz, width, depth, height, colorMat }]
    npcSpec = null
  }) {
    const m = this.m;
    const h = Math.max(3.2, wallTopY - yFloor);
    const cy = yFloor + h * 0.5;
    const wSpan = xR - xL;
    const dSpan = zB - zF;

    // 1. Piso interior e faixas luminosas de teto
    this.box([(xL + xR) * 0.5, yFloor + 0.02, (zF + zB) * 0.5], [wSpan - wt * 2, 0.04, dSpan - wt * 2], m.porcelain, { lod: 'medium' });
    this.box([(xL + xR) * 0.5, wallTopY - 0.35, (zF + zB) * 0.5], [wSpan * 0.55, 0.14, 0.36], m.ledWarm, { lod: 'detail' });

    // 2. Paredes exteriores segmentadas (frente com aberturas exatas para passagem, trás, esquerda e direita)
    const sortedDoors = [...doorOpenings]
      .map(d => {
        const innerW = d.width - 0.24;
        const passW = innerW > 4.2 ? Math.min(3.4, innerW * 0.44) : innerW;
        return { x0: d.cx - passW * 0.5, x1: d.cx + passW * 0.5 };
      })
      .sort((a, b) => a.x0 - b.x0);

    let cursor = xL;
    let segIdx = 0;
    for (const op of sortedDoors) {
      if (op.x0 > cursor + 0.2) {
        const segW = op.x0 - cursor;
        this.registerLocalCollider(`wall_f_${segIdx++}`, [cursor + segW * 0.5, cy, zF + wt * 0.5], [segW * 0.5, h * 0.5, wt * 0.5], 'building', ['solid', 'facility']);
      }
      cursor = Math.max(cursor, op.x1);
    }
    if (cursor < xR - 0.2) {
      const segW = xR - cursor;
      this.registerLocalCollider(`wall_f_${segIdx++}`, [cursor + segW * 0.5, cy, zF + wt * 0.5], [segW * 0.5, h * 0.5, wt * 0.5], 'building', ['solid', 'facility']);
    }

    this.registerLocalCollider('wall_b', [(xL + xR) * 0.5, cy, zB - wt * 0.5], [wSpan * 0.5, h * 0.5, wt * 0.5], 'building', ['solid', 'facility']);
    this.registerLocalCollider('wall_l', [xL + wt * 0.5, cy, (zF + zB) * 0.5], [wt * 0.5, h * 0.5, dSpan * 0.5], 'building', ['solid', 'facility']);
    this.registerLocalCollider('wall_r', [xR - wt * 0.5, cy, (zF + zB) * 0.5], [wt * 0.5, h * 0.5, dSpan * 0.5], 'building', ['solid', 'facility']);

    // 3. Balcão de atendimento + faixa frontal iluminada
    if (counter) {
      const ch = counter.height ?? 1.12;
      this.box([counter.cx, yFloor + ch * 0.5, counter.cz], [counter.width, ch, counter.depth], counter.material ?? m.marble, { lod: 'medium' });
      this.box([counter.cx, yFloor + ch + 0.03, counter.cz], [counter.width + 0.14, 0.06, counter.depth + 0.16], m.wood, { lod: 'detail' });
      this.box([counter.cx, yFloor + ch * 0.72, counter.cz - counter.depth * 0.5 - 0.03], [counter.width * 0.88, 0.12, 0.05], m.ledWarm, { lod: 'detail' });
      this.registerLocalCollider('counter', [counter.cx, yFloor + ch * 0.5, counter.cz], [counter.width * 0.5, ch * 0.5, counter.depth * 0.5], 'furniture', ['solid', 'facility']);
    }

    // 4. Prateleiras / expositores coloridos com colisores próprios
    const productPalette = [m.warningOrange, m.medicalGreen, m.hospitalBlue, m.gold, m.ledBlue, m.terracottaRoof];
    for (let i = 0; i < aisles.length; i++) {
      const a = aisles[i];
      const ah = a.height ?? 2.1;
      const shelfMat = a.material ?? m.graphite;
      this.box([a.cx, yFloor + ah * 0.5, a.cz], [a.width, ah, a.depth], shelfMat, { lod: 'medium' });
      // Fileiras coloridas de mercadorias visíveis nos dois lados da gôndola
      for (let tier = 0; tier < 3; tier++) {
        const ty = yFloor + 0.48 + tier * 0.55;
        const pMat = productPalette[(i + tier) % productPalette.length];
        this.box([a.cx, ty, a.cz], [a.width + 0.06, 0.24, a.depth + 0.06], pMat, { lod: 'detail' });
      }
      this.registerLocalCollider(`aisle_${i}`, [a.cx, yFloor + ah * 0.5, a.cz], [a.width * 0.5, ah * 0.5, a.depth * 0.5], 'furniture', ['solid', 'facility']);
    }

    // 5. NPC Atendente atrás do balcão voltado para a entrada (-Z)
    if (npcSpec) {
      this.npcAttendantSpec = {
        localX: npcSpec.localX ?? (counter?.cx ?? 0),
        floorY: yFloor,
        localZ: npcSpec.localZ ?? ((counter?.cz ?? 6) + (counter?.depth ?? 1.4) * 0.5 + 0.75),
        localYaw: npcSpec.localYaw ?? Math.PI,
        variant: npcSpec.variant ?? 'male',
        skinTone: npcSpec.skinTone ?? 'castanho_medio'
      };
    }
  }

  serviceDoorX(cx, y0, y1, z, width = 1.6, options = {}) {
    DoorBuilder.buildDoor(this, {
      type: options.type ?? 'service_door',
      cx,
      y0,
      y1,
      z,
      width,
      thickness: options.thickness ?? 0.36,
      rotationY: options.rotationY ?? 0,
      materials: this.m,
      geometry: this.g,
      frameMaterial: options.frameMaterial,
      leafMaterial: options.leafMaterial,
      hardwareMaterial: options.hardwareMaterial,
      doubleLeaf: options.doubleLeaf ?? width >= 2.0
    });
  }

  _localRectToWorldBounds(cx, cz, halfW, halfD) {
    const corners = [
      this.transform.localToWorld([cx - halfW, 0, cz - halfD]),
      this.transform.localToWorld([cx + halfW, 0, cz - halfD]),
      this.transform.localToWorld([cx + halfW, 0, cz + halfD]),
      this.transform.localToWorld([cx - halfW, 0, cz + halfD])
    ];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const c of corners) {
      if (c[0] < minX) minX = c[0];
      if (c[0] > maxX) maxX = c[0];
      if (c[2] < minZ) minZ = c[2];
      if (c[2] > maxZ) maxZ = c[2];
    }
    return { minX, maxX, minZ, maxZ };
  }

  walkableBox(cx, cz, width, depth, topY, surfaceType = 'plinth') {
    const b = this._localRectToWorldBounds(cx, cz, width * 0.5, depth * 0.5);
    this.walkableSurfaces.push({
      id: `${this.id}_walk_${this.walkableSurfaces.length}`,
      minX: b.minX,
      maxX: b.maxX,
      minZ: b.minZ,
      maxZ: b.maxZ,
      topY,
      surfaceType
    });
  }

  // Accessibility ramp from yStart to platformY
  accessibilityRamp(cx, cz, width, length, topY, dirZ = -1, yStart = 0) {
    // In Math3D.rotationX(a): y' = y*c - z*s, so dirZ < 0 (low at -Z, high at +Z) needs negative angle
    const rise = Math.max(0.01, topY - yStart);
    const slope = Math.atan2(rise, length) * (dirZ < 0 ? -1 : 1);
    const midY = (yStart + topY) / 2;
    this.box([cx, midY - 0.06, cz], [width, 0.16, length], this.m.concrete, { rotation: [slope, 0, 0] });
    for (const sx of [-1, 1]) {
      this.box([cx + sx * (width / 2 - 0.08), midY + 0.50, cz], [0.08, 0.08, length], this.m.aluminum, {
        rotation: [slope, 0, 0],
        lod: 'detail'
      });
    }
    // Transform local ramp start/end into world ramp axis for CollisionSystem
    const lowLocalZ = dirZ < 0 ? cz - length / 2 : cz + length / 2;
    const highLocalZ = dirZ < 0 ? cz + length / 2 : cz - length / 2;
    const wLow = this.transform.localToWorld([cx, 0, lowLocalZ]);
    const wHigh = this.transform.localToWorld([cx, 0, highLocalZ]);
    const bounds = this._localRectToWorldBounds(cx, cz, width * 0.5, length * 0.5);
    const alongX = Math.abs(wHigh[0] - wLow[0]) >= Math.abs(wHigh[2] - wLow[2]);
    this.walkableSurfaces.push({
      id: `${this.id}_ramp_${this.walkableSurfaces.length}`,
      minX: bounds.minX,
      maxX: bounds.maxX,
      minZ: bounds.minZ,
      maxZ: bounds.maxZ,
      topY,
      surfaceType: 'ramp',
      ramp: {
        axis: alongX ? 'x' : 'z',
        start: alongX ? wLow[0] : wLow[2],
        end: alongX ? wHigh[0] : wHigh[2],
        yStart,
        yEnd: topY
      }
    });
  }

  // Stepped pedestrian entrance staircase
  stepsX(cx, zStart, zEnd, width, bottomY, topY, count = 4) {
    const stepH = (topY - bottomY) / count;
    const stepD = Math.abs(zEnd - zStart) / count;
    const dir = zEnd > zStart ? 1 : -1;
    for (let i = 0; i < count; i++) {
      const h = bottomY + stepH * (i + 1);
      const cz = zStart + dir * (stepD * (i + 0.5));
      this.box([cx, (bottomY + h) / 2, cz], [width, h - bottomY, stepD], i % 2 === 0 ? this.m.stone : this.m.paving);
      this.walkableBox(cx, cz, width, stepD + 0.04, h, 'stairs');
    }
  }

  // Multi-bay paved parking lot with asphalt, lane markings, blue accessible stalls, and light poles
  parkingLot(cx, cz, width, depth, options = {}) {
    const cols = options.cols ?? Math.max(4, Math.floor(width / 3.4));
    const rows = options.rows ?? 2;
    const accessibleCount = options.accessibleCount ?? 2;
    const matAsphalt = options.asphaltMaterial ?? this.m.asphalt;

    const padTopY = 0.088; // Above plaza paving (0.06..0.08) so asphalt & lines never get buried or Z-fight
    const markY = 0.095;

    // 4 clean perimeter curb strips (top = 0.115) framing raised asphalt pad without Z-fighting
    const curbW = 0.42;
    this.box([cx, 0.058, cz - depth / 2 - curbW / 2], [width + curbW * 2, 0.115, curbW], this.m.curb);
    this.box([cx, 0.058, cz + depth / 2 + curbW / 2], [width + curbW * 2, 0.115, curbW], this.m.curb);
    this.box([cx - width / 2 - curbW / 2, 0.058, cz], [curbW, 0.115, depth], this.m.curb);
    this.box([cx + width / 2 + curbW / 2, 0.058, cz], [curbW, 0.115, depth], this.m.curb);
    this.box([cx, padTopY / 2, cz], [width, padTopY, depth], matAsphalt);
    this.walkableBox(cx, cz, width, depth, padTopY, 'asphalt');

    // Register local exclusion box transformed to world coordinates
    this.registerLocalExclusion(cx, cz, width / 2 + 1.5, depth / 2 + 1.5, 'paving');

    const stallW = Math.min(3.4, (width - 6) / cols);
    const stallD = 5.4;
    const rowOffsets = rows === 1
      ? [0]
      : rows === 2
        ? [-depth / 2 + stallD / 2 + 1.4, depth / 2 - stallD / 2 - 1.4]
        : [-depth / 2 + stallD / 2 + 1.4, 0, depth / 2 - stallD / 2 - 1.4];

    for (let r = 0; r < rowOffsets.length; r++) {
      const rz = cz + rowOffsets[r];
      const startX = cx - (cols * stallW) / 2;
      for (let c = 0; c <= cols; c++) {
        this.box([startX + c * stallW, markY, rz], [0.12, 0.012, stallD], this.m.roadWhite, { lod: 'detail' });
      }
      // Highlight accessible stalls near front left
      if (r === rowOffsets.length - 1 && accessibleCount > 0) {
        for (let a = 0; a < Math.min(accessibleCount, cols); a++) {
          const sx = startX + (a + 0.5) * stallW;
          this.box([sx, markY - 0.003, rz], [stallW - 0.35, 0.010, stallD - 0.4], this.m.blue, { lod: 'detail' });
        }
      }
    }

    // Parking lot street lamps
    if (options.withLights !== false) {
      for (const sx of [-1, 1]) {
        const lx = cx + sx * (width * 0.34);
        this.cylinder([lx, 3.6, cz], 0.14, 7.2, 0.14, this.m.metal, { tapered: true, bottomR: 1, topR: 0.6 });
        this.box([lx, 7.35, cz], [1.4, 0.14, 0.36], this.m.metal, { lod: 'detail' });
        this.box([lx, 7.24, cz], [0.85, 0.08, 0.28], this.m.lamp, { lod: 'detail' });
        this.registerPropCollider({
          kind: 'capsule',
          x: lx,
          z: cz,
          radius: 0.18,
          yMin: 0,
          yMax: 7.4,
          category: 'streetlight',
          cameraBlocks: false
        });
      }
    }
  }

  // Rooftop HVAC / mechanical equipment & solar panels
  rooftopPlant(cx, y, cz, width, depth, withSolar = true) {
    this.box([cx - width * 0.18, y + 0.85, cz], [width * 0.22, 1.7, depth * 0.28], this.m.aluminum, { lod: 'detail' });
    this.box([cx + width * 0.20, y + 0.65, cz - depth * 0.1], [width * 0.16, 1.3, depth * 0.22], this.m.graphite, { lod: 'detail' });
    if (withSolar) {
      this._addRaw(this.g.solarArray(4), [cx, y + 0.35, cz + depth * 0.18], [1.8, 1.8, 1.8], this.m.solar, [0, 0, 0], 'detail');
    }
  }

  // Exterior bollard lights & benches along plaza walkways
  plazaLampBollard(x, z, mat = this.m.ledWarm) {
    this.cylinder([x, 0.52, z], 0.11, 1.04, 0.11, this.m.darkGrey, { segments: 8, lod: 'detail' });
    this.cylinder([x, 1.08, z], 0.10, 0.18, 0.10, mat, { segments: 8, lod: 'detail' });
    this.registerPropCollider({
      kind: 'capsule',
      x,
      z,
      radius: 0.15,
      yMin: 0,
      yMax: 1.18,
      category: 'bollard',
      cameraBlocks: false
    });
  }

  bench(x, z, rotY = 0) {
    this._addRaw(this.g.cube(), [x, 0.48, z], [1.1, 0.06, 0.28], this.m.wood, [0, rotY, 0], 'detail');
    this._addRaw(this.g.cube(), [x, 0.78, z], [1.1, 0.18, 0.06], this.m.wood, [0, rotY, 0], 'detail');
    this.registerPropCollider({
      kind: 'obb',
      center: [x, 0.48, z],
      halfExtents: [1.12, 0.48, 0.30],
      rotationY: rotY,
      category: 'bench',
      cameraBlocks: false
    });
  }

  // Landscaped palm/shrub planter bed (stays strictly inside facility bounds)
  planter(cx, cz, width, depth, withPalms = false, seedOffset = 1) {
    this.box([cx, 0.18, cz], [width, 0.36, depth], this.m.curb);
    this.box([cx, 0.30, cz], [width - 0.5, 0.20, depth - 0.5], this.m.grass);
    this.registerPropCollider({
      kind: 'obb',
      center: [cx, 0.45, cz],
      halfExtents: [width / 2, 0.45, depth / 2],
      rotationY: 0,
      category: 'planter',
      cameraBlocks: false
    });
    const rand = createRandom(WORLD_CONFIG.seed + seedOffset * 131);
    const shrubCount = Math.max(2, Math.floor(width / 7));
    for (let i = 0; i < shrubCount; i++) {
      const sx = cx - width * 0.35 + (i / Math.max(1, shrubCount - 1)) * width * 0.7;
      const r = 0.65 + rand() * 0.4;
      this.sphere([sx, 0.4 + r * 0.5, cz], [r * 1.3, r * 0.8, r * 1.3], i % 2 === 0 ? this.m.shrub : this.m.darkGreen);
    }
    if (withPalms && width >= 10) {
      for (const px of [cx - width * 0.28, cx + width * 0.28]) {
        this.cylinder([px, 3.8, cz], 0.28, 7.6, 0.28, this.m.trunk, { tapered: true, bottomR: 1.2, topR: 0.7, segments: 8 });
        this.registerPropCollider({
          kind: 'capsule',
          x: px,
          z: cz,
          radius: 0.32,
          yMin: 0,
          yMax: 7.6,
          category: 'tree',
          cameraBlocks: false
        });
        for (let k = 0; k < 7; k++) {
          const yaw = (k * Math.PI * 2) / 7;
          this._addRaw(this.g.palmFrond(7), [px, 7.5, cz], [1.6, 1.8, 3.2], k % 2 === 0 ? this.m.green : this.m.darkGreen, [0.05, yaw, 0], 'detail');
        }
      }
    }
  }

  registerPropCollider(spec) {
    const id = `${this.id}_prop_${this.propColliders.length}`;
    if (spec.kind === 'capsule') {
      const wp = this.transform.localToWorld([spec.x, 0, spec.z]);
      this.propColliders.push({
        id,
        kind: 'capsule',
        x: wp[0],
        z: wp[2],
        radius: spec.radius,
        yMin: spec.yMin ?? 0,
        yMax: spec.yMax ?? 3,
        category: spec.category ?? 'prop',
        cameraBlocks: spec.cameraBlocks ?? false
      });
      return;
    }
    const wp = this.transform.localToWorld(spec.center);
    this.propColliders.push({
      id,
      kind: 'obb',
      center: wp,
      halfExtents: [...spec.halfExtents],
      rotationY: this.rotationY + (spec.rotationY ?? 0),
      category: spec.category ?? 'prop',
      cameraBlocks: spec.cameraBlocks ?? false
    });
  }

  // Registers an axis-aligned world exclusion box from local center & half-extents
  registerLocalExclusion(localCx, localCz, halfW, halfD, type = 'facility') {
    const corners = [
      this.transform.localToWorld([localCx - halfW, 0, localCz - halfD]),
      this.transform.localToWorld([localCx + halfW, 0, localCz - halfD]),
      this.transform.localToWorld([localCx + halfW, 0, localCz + halfD]),
      this.transform.localToWorld([localCx - halfW, 0, localCz + halfD])
    ];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const c of corners) {
      if (c[0] < minX) minX = c[0];
      if (c[0] > maxX) maxX = c[0];
      if (c[2] < minZ) minZ = c[2];
      if (c[2] > maxZ) maxZ = c[2];
    }
    this.exclusionBoxes.push({ type, minX, maxX, minZ, maxZ });
  }

  // Registers a simplified static AABB collider in WorldSpace from local center & half-sizes
  registerLocalCollider(suffix, localCenter, halfSize, type = 'building', tags = ['solid', 'facility']) {
    if (!this.hierarchy) return;
    const wc = this.transform.localToWorld(localCenter);
    // Rotate horizontal half-extents around Y
    const c = Math.abs(Math.cos(this.rotationY));
    const s = Math.abs(Math.sin(this.rotationY));
    const wx = halfSize[0] * c + halfSize[2] * s;
    const wz = halfSize[0] * s + halfSize[2] * c;
    const collider = this.hierarchy.registerCollider(
      `${this.id}_${suffix}`,
      { x: wc[0], y: wc[1], z: wc[2] },
      { x: wx, y: halfSize[1], z: wz },
      type,
      tags
    );
    this.colliders.push(collider);
  }

  // Registers the full parcel exclusion & hierarchy node metadata
  finalizeParcel() {
    const p = this.spec.parcelBounds;
    // Paved plaza & entire facility parcel excludes wild vegetation so roads/lots never sprout grass
    this.exclusionBoxes.push({
      type: 'facility',
      minX: p.minX,
      maxX: p.maxX,
      minZ: p.minZ,
      maxZ: p.maxZ
    });
    if (this.hierarchy) {
      const village = this.hierarchy.village();
      const zoneNode = this.hierarchy.getOrCreate(village, this.spec.zone, 'urban_zone');
      this.hierarchy.getOrCreate(zoneNode, this.id, this.spec.type, {
        name: this.spec.name,
        category: this.spec.category,
        position: this.spec.position,
        dimensions: this.spec.dimensions,
        access: this.spec.access,
        parking: this.spec.parking,
        futureCapabilities: this.spec.futureCapabilities
      });
    }
    return {
      ...this.spec,
      exclusionBoxes: this.exclusionBoxes,
      colliders: this.colliders,
      propColliders: this.propColliders,
      walkableSurfaces: this.walkableSurfaces,
      interactiveStore: this.interactiveStore,
      dynamicDoorSpecs: this.dynamicDoorSpecs,
      npcAttendantSpec: this.npcAttendantSpec
    };
  }
}
