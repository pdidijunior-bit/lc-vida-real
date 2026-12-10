import { SpatialTransform } from '../../../core/WorldSpace.js';
import { PHYSICS_MATERIALS } from '../../../systems/physics/PhysicsMaterials.js';

/**
 * Architectural Interior Builder for LC ENGINE.
 * Transforms villa-local coordinates directly onto the real lot world transform (Y = 0)
 * and emits separated static geometry (for STATIC_DRAW VBO batching), animated door/garage leaves,
 * sealed wall/ceiling colliders, walkable floor/ramp surfaces, and sliding glass doors.
 */
export class InteriorArchitectureBuilder {
  constructor({ engine, collisionSystem, materials, propertyRecord }) {
    this.engine = engine;
    this.collisionSystem = collisionSystem;
    this.m = materials;
    this.g = engine.geometry;
    this.prop = propertyRecord;
    this.stageY = propertyRecord.dimensions?.stageYOffset ?? 0.0;
    const [cx, , cz] = propertyRecord.exteriorRef.lotCenter;
    this.rotationY = propertyRecord.exteriorRef.rotationY ?? 0;
    this.transform = new SpatialTransform([cx, 0, cz], [0, this.rotationY, 0], [1, 1, 1]);

    this.objects = [];
    this.staticObjects = [];
    this.dynamicObjects = [];
    this.colliders = [];
    this.walkables = [];
    this.doors = [];
    this.garageDoor = null;
    this.furnitureAnchors = [];
    this.rooms = [];
    this._seq = 0;
  }

  localToWorldPoint(pt) {
    return this.transform.localToWorld(pt);
  }

  localBoxToWorldBounds(localMin, localMax) {
    const p0 = this.transform.localToWorld(localMin);
    const p1 = this.transform.localToWorld(localMax);
    return {
      min: [Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.min(p0[2], p1[2])],
      max: [Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1]), Math.max(p0[2], p1[2])]
    };
  }

  _addRenderBox(center, size, material, options = {}) {
    const rot = options.rotation ?? [0, 0, 0];
    const scale = [size[0] * 0.5, size[1] * 0.5, size[2] * 0.5];
    const model = this.transform.composeChild(center, rot, scale);
    const radius = Math.hypot(scale[0], scale[1], scale[2]) + 0.25;
    const obj = {
      id: `${this.prop.propertyId}_obj_${this._seq++}`,
      geometry: options.geometry ?? this.g.cube(),
      material,
      model,
      cullGroup: {
        center: [model[12], model[13], model[14]],
        radius
      },
      lod: options.lod ?? 'primary',
      visible: options.visible !== false
    };
    this.objects.push(obj);
    if (options.dynamic) {
      this.dynamicObjects.push(obj);
    } else {
      this.staticObjects.push(obj);
    }
    return obj;
  }

  addColliderBox(id, localCenter, localSize, options = {}) {
    if (!this.collisionSystem?.addInteriorStaticAABB) return null;
    const hx = localSize[0] * 0.5;
    const hy = localSize[1] * 0.5;
    const hz = localSize[2] * 0.5;
    const bounds = this.localBoxToWorldBounds(
      [localCenter[0] - hx, localCenter[1] - hy, localCenter[2] - hz],
      [localCenter[0] + hx, localCenter[1] + hy, localCenter[2] + hz]
    );
    const col = this.collisionSystem.addInteriorStaticAABB(
      `${this.prop.propertyId}_${id}_${this._seq++}`,
      bounds.min,
      bounds.max,
      {
        category: options.category ?? 'interior_wall',
        material: options.physicsMaterial ?? PHYSICS_MATERIALS.WALL,
        tags: options.tags ?? ['solid', 'interior'],
        cameraBlocks: options.cameraBlocks ?? true,
        noStepUp: options.noStepUp ?? true,
        disabled: Boolean(options.disabled)
      }
    );
    if (col) this.colliders.push(col);
    return col;
  }

  addWalkableRect(id, x0, x1, z0, z1, topY, options = {}) {
    if (!this.collisionSystem?.addInteriorWalkableSurface) return null;
    const bounds = this.localBoxToWorldBounds([x0, topY, z0], [x1, topY, z1]);
    let ramp = null;
    if (options.ramp) {
      const r = options.ramp;
      const pStart = this.transform.localToWorld(
        r.axis === 'x' ? [r.start, 0, (z0 + z1) * 0.5] : [(x0 + x1) * 0.5, 0, r.start]
      );
      const pEnd = this.transform.localToWorld(
        r.axis === 'x' ? [r.end, 0, (z0 + z1) * 0.5] : [(x0 + x1) * 0.5, 0, r.end]
      );
      const dx = Math.abs(pEnd[0] - pStart[0]);
      const dz = Math.abs(pEnd[2] - pStart[2]);
      const worldAxis = dx >= dz ? 'x' : 'z';
      ramp = {
        axis: worldAxis,
        start: worldAxis === 'x' ? pStart[0] : pStart[2],
        end: worldAxis === 'x' ? pEnd[0] : pEnd[2],
        yStart: r.yStart,
        yEnd: r.yEnd
      };
    }
    const surface = this.collisionSystem.addInteriorWalkableSurface(
      `${this.prop.propertyId}_${id}_${this._seq++}`,
      bounds.min[0],
      bounds.max[0],
      bounds.min[2],
      bounds.max[2],
      topY,
      {
        ramp,
        material: options.physicsMaterial ?? PHYSICS_MATERIALS.SIDEWALK,
        surfaceType: options.surfaceType ?? 'interior_floor'
      }
    );
    if (surface) this.walkables.push(surface);
    return surface;
  }

  box(id, center, size, material, options = {}) {
    const obj = this._addRenderBox(center, size, material, options);
    if (options.collide) {
      this.addColliderBox(id, center, size, options);
    }
    return obj;
  }

  slab(id, x0, x1, z0, z1, yBottom, yTop, material, options = {}) {
    const w = x1 - x0;
    const d = z1 - z0;
    const h = yTop - yBottom;
    if (w <= 0.02 || d <= 0.02 || h <= 0.005) return null;
    const cx = (x0 + x1) * 0.5;
    const cy = (yBottom + yTop) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const obj = this._addRenderBox([cx, cy, cz], [w, h, d], material, options);

    if (options.walkable) {
      this.addWalkableRect(`${id}_walk`, x0, x1, z0, z1, options.walkableTopY ?? yTop, {
        surfaceType: options.surfaceType ?? 'interior_floor',
        physicsMaterial: options.physicsMaterial ?? PHYSICS_MATERIALS.SIDEWALK
      });
    }
    if (options.solid) {
      this.addColliderBox(`${id}_col`, [cx, cy, cz], [w, h, d], {
        category: options.category ?? 'interior_slab',
        cameraBlocks: options.cameraBlocks ?? true,
        noStepUp: options.noStepUp ?? true
      });
    }
    return obj;
  }

  wallX(id, x0, x1, y0, y1, z, thickness, material, options = {}) {
    const w = x1 - x0;
    const h = y1 - y0;
    if (w <= 0.02 || h <= 0.02) return null;
    const seal = options.exactSpan ? 0 : (options.sealMargin ?? 0.015);
    const center = [(x0 + x1) * 0.5, (y0 + y1) * 0.5, z];
    const renderSize = [w + seal * 2, h + seal * 0.5, thickness];
    const colSize = [w, h, thickness];
    const obj = this._addRenderBox(center, renderSize, material, options);
    if (options.collide !== false) {
      this.addColliderBox(id, center, colSize, {
        category: options.category ?? 'interior_wall',
        cameraBlocks: options.cameraBlocks ?? true,
        noStepUp: options.noStepUp ?? true
      });
    }
    return obj;
  }

  wallZ(id, z0, z1, y0, y1, x, thickness, material, options = {}) {
    const d = z1 - z0;
    const h = y1 - y0;
    if (d <= 0.02 || h <= 0.02) return null;
    const seal = options.exactSpan ? 0 : (options.sealMargin ?? 0.015);
    const center = [x, (y0 + y1) * 0.5, (z0 + z1) * 0.5];
    const renderSize = [thickness, h + seal * 0.5, d + seal * 2];
    const colSize = [thickness, h, d];
    const obj = this._addRenderBox(center, renderSize, material, options);
    if (options.collide !== false) {
      this.addColliderBox(id, center, colSize, {
        category: options.category ?? 'interior_wall',
        cameraBlocks: options.cameraBlocks ?? true,
        noStepUp: options.noStepUp ?? true
      });
    }
    return obj;
  }

  segmentedWallX(id, xStart, xEnd, yBottom, yTop, z, thickness, material, openings = [], options = {}) {
    const sorted = [...openings].sort((a, b) => a.x0 - b.x0);
    let cursor = xStart;
    for (let i = 0; i < sorted.length; i++) {
      const op = sorted[i];
      if (op.x0 > cursor + 0.02) {
        this.wallX(`${id}_seg${i}`, cursor, op.x0, yBottom, yTop, z, thickness, material, options);
      }
      if (op.y0 > yBottom + 0.02) {
        this.wallX(`${id}_sill${i}`, op.x0, op.x1, yBottom, op.y0, z, thickness, material, options);
      }
      if (op.y1 < yTop - 0.02) {
        this.wallX(`${id}_head${i}`, op.x0, op.x1, op.y1, yTop, z, thickness, material, options);
      }
      if (op.solidGlaze) {
        this.addColliderBox(`${id}_glaze${i}`, [(op.x0 + op.x1) * 0.5, (op.y0 + op.y1) * 0.5, z], [op.x1 - op.x0, op.y1 - op.y0, thickness], {
          category: 'interior_window',
          cameraBlocks: true,
          noStepUp: true
        });
      }
      cursor = op.x1;
    }
    if (cursor < xEnd - 0.02) {
      this.wallX(`${id}_end`, cursor, xEnd, yBottom, yTop, z, thickness, material, options);
    }
  }

  segmentedWallZ(id, zStart, zEnd, yBottom, yTop, x, thickness, material, openings = [], options = {}) {
    const sorted = [...openings].sort((a, b) => a.z0 - b.z0);
    let cursor = zStart;
    for (let i = 0; i < sorted.length; i++) {
      const op = sorted[i];
      if (op.z0 > cursor + 0.02) {
        this.wallZ(`${id}_seg${i}`, cursor, op.z0, yBottom, yTop, x, thickness, material, options);
      }
      if (op.y0 > yBottom + 0.02) {
        this.wallZ(`${id}_sill${i}`, op.z0, op.z1, yBottom, op.y0, x, thickness, material, options);
      }
      if (op.y1 < yTop - 0.02) {
        this.wallZ(`${id}_head${i}`, op.z0, op.z1, op.y1, yTop, x, thickness, material, options);
      }
      if (op.solidGlaze) {
        this.addColliderBox(`${id}_glaze${i}`, [x, (op.y0 + op.y1) * 0.5, (op.z0 + op.z1) * 0.5], [thickness, op.y1 - op.y0, op.z1 - op.z0], {
          category: 'interior_window',
          cameraBlocks: true,
          noStepUp: true
        });
      }
      cursor = op.z1;
    }
    if (cursor < zEnd - 0.02) {
      this.wallZ(`${id}_end`, cursor, zEnd, yBottom, yTop, x, thickness, material, options);
    }
  }

  baseboardX(x0, x1, yFloor, z, sideOffset = 0, height = 0.12, mat = null) {
    const w = x1 - x0;
    if (w <= 0.05) return;
    this._addRenderBox([(x0 + x1) * 0.5, yFloor + height * 0.5, z + sideOffset], [w + 0.02, height, 0.03], mat ?? this.m.baseboard ?? this.m.trim);
  }

  baseboardZ(z0, z1, yFloor, x, sideOffset = 0, height = 0.12, mat = null) {
    const d = z1 - z0;
    if (d <= 0.05) return;
    this._addRenderBox([x + sideOffset, yFloor + height * 0.5, (z0 + z1) * 0.5], [0.03, height, d + 0.02], mat ?? this.m.baseboard ?? this.m.trim);
  }

  windowPaneX(_id, x0, x1, y0, y1, z, glassMat = null) {
    const w = x1 - x0;
    const h = y1 - y0;
    const cx = (x0 + x1) * 0.5;
    const cy = (y0 + y1) * 0.5;
    this._addRenderBox([cx, y0 + 0.04, z], [w + 0.02, 0.08, 0.16], this.m.trim);
    this._addRenderBox([cx, y1 - 0.04, z], [w + 0.02, 0.08, 0.16], this.m.trim);
    this._addRenderBox([x0 + 0.04, cy, z], [0.08, h + 0.02, 0.16], this.m.trim);
    this._addRenderBox([x1 - 0.04, cy, z], [0.08, h + 0.02, 0.16], this.m.trim);
    if (w > 2.2) {
      this._addRenderBox([cx, cy, z], [0.06, h - 0.06, 0.12], this.m.trim);
    }
    this._addRenderBox([cx, cy, z], [Math.max(0.2, w - 0.06), Math.max(0.2, h - 0.06), 0.04], glassMat ?? this.m.windowGlass);
  }

  windowPaneZ(_id, z0, z1, y0, y1, x, glassMat = null) {
    const d = z1 - z0;
    const h = y1 - y0;
    const cz = (z0 + z1) * 0.5;
    const cy = (y0 + y1) * 0.5;
    this._addRenderBox([x, y0 + 0.04, cz], [0.16, 0.08, d + 0.02], this.m.trim);
    this._addRenderBox([x, y1 - 0.04, cz], [0.16, 0.08, d + 0.02], this.m.trim);
    this._addRenderBox([x, cy, z0 + 0.04], [0.16, h + 0.02, 0.08], this.m.trim);
    this._addRenderBox([x, cy, z1 - 0.04], [0.16, h + 0.02, 0.08], this.m.trim);
    if (d > 2.2) {
      this._addRenderBox([x, cy, cz], [0.12, h - 0.06, 0.06], this.m.trim);
    }
    this._addRenderBox([x, cy, cz], [0.04, Math.max(0.2, h - 0.06), Math.max(0.2, d - 0.06)], glassMat ?? this.m.windowGlass);
  }

  balustradeX(id, x0, x1, yBase, z, height = 1.05) {
    const w = x1 - x0;
    const cx = (x0 + x1) * 0.5;
    // Continuous base shoe channel anchored onto slab + glass + handrail
    this._addRenderBox([cx, yBase + 0.015, z], [w + 0.04, 0.06, 0.10], this.m.trim);
    this._addRenderBox([cx, yBase + height * 0.49, z], [w, height * 0.90, 0.05], this.m.glass);
    this._addRenderBox([cx, yBase + height, z], [w + 0.06, 0.07, 0.10], this.m.trim);
    const step = Math.max(1.2, w / Math.max(2, Math.round(w / 1.8)));
    for (let px = x0 + 0.08; px <= x1 - 0.04; px += step) {
      this._addRenderBox([px, yBase + (height - 0.04) * 0.5, z], [0.055, height + 0.04, 0.065], this.m.trim);
    }
    this._addRenderBox([x1 - 0.05, yBase + (height - 0.04) * 0.5, z], [0.055, height + 0.04, 0.065], this.m.trim);
    this.addColliderBox(`${id}_rail`, [cx, yBase + height * 0.55, z], [w, height + 0.15, 0.16], {
      category: 'interior_balustrade',
      cameraBlocks: false,
      noStepUp: true
    });
  }

  balustradeZ(id, z0, z1, yBase, x, height = 1.05) {
    const d = z1 - z0;
    const cz = (z0 + z1) * 0.5;
    this._addRenderBox([x, yBase + 0.015, cz], [0.10, 0.06, d + 0.04], this.m.trim);
    this._addRenderBox([x, yBase + height * 0.49, cz], [0.05, height * 0.90, d], this.m.glass);
    this._addRenderBox([x, yBase + height, cz], [0.10, 0.07, d + 0.06], this.m.trim);
    const step = Math.max(1.2, d / Math.max(2, Math.round(d / 1.8)));
    for (let pz = z0 + 0.08; pz <= z1 - 0.04; pz += step) {
      this._addRenderBox([x, yBase + (height - 0.04) * 0.5, pz], [0.065, height + 0.04, 0.055], this.m.trim);
    }
    this._addRenderBox([x, yBase + (height - 0.04) * 0.5, z1 - 0.05], [0.065, height + 0.04, 0.055], this.m.trim);
    this.addColliderBox(`${id}_rail`, [x, yBase + height * 0.55, cz], [0.16, height + 0.15, d], {
      category: 'interior_balustrade',
      cameraBlocks: false,
      noStepUp: true
    });
  }

  coveCeilingLightRect(x0, x1, z0, z1, yCeil) {
    const cx = (x0 + x1) * 0.5;
    const cz = (z0 + z1) * 0.5;
    const w = x1 - x0;
    const d = z1 - z0;
    const t = 0.08;
    const y = yCeil - 0.04;
    this._addRenderBox([cx, y, z0 + t * 0.5], [w, 0.05, t], this.m.ledCove);
    this._addRenderBox([cx, y, z1 - t * 0.5], [w, 0.05, t], this.m.ledCove);
    this._addRenderBox([x0 + t * 0.5, y, cz], [t, 0.05, Math.max(0.1, d - t * 2)], this.m.ledCove);
    this._addRenderBox([x1 - t * 0.5, y, cz], [t, 0.05, Math.max(0.1, d - t * 2)], this.m.ledCove);
  }

  /**
   * Hinged architectural interior room door with framed jamb, threshold, hinges & animated leaf.
   */
  interiorDoor({ id, label = 'Porta Interior', axis = 'x', x, z, y0, height = 2.48, width = 1.35, openAngle = Math.PI * 0.48, startOpen = false, doorMat = null, isExteriorPortal = false }) {
    const cx = x;
    const cz = z;
    const trim = 0.075;
    const leafW = width - 0.08;
    const leafH = height - 0.05;
    const leafThick = 0.065;
    const leafMaterial = doorMat ?? this.m.doorLeaf;

    // Frame posts, header, threshold (soleira) and stop (batente)
    if (axis === 'x') {
      this._addRenderBox([cx - width * 0.5 + trim * 0.5, y0 + height * 0.5, cz], [trim, height, 0.28], this.m.trim);
      this._addRenderBox([cx + width * 0.5 - trim * 0.5, y0 + height * 0.5, cz], [trim, height, 0.28], this.m.trim);
      this._addRenderBox([cx, y0 + height - trim * 0.5, cz], [width + 0.04, trim, 0.30], this.m.trim);
      this._addRenderBox([cx, y0 + 0.015, cz], [width, 0.03, 0.28], this.m.trim);
    } else {
      this._addRenderBox([cx, y0 + height * 0.5, cz - width * 0.5 + trim * 0.5], [0.28, height, trim], this.m.trim);
      this._addRenderBox([cx, y0 + height * 0.5, cz + width * 0.5 - trim * 0.5], [0.28, height, trim], this.m.trim);
      this._addRenderBox([cx, y0 + height - trim * 0.5, cz], [0.30, trim, width + 0.04], this.m.trim);
      this._addRenderBox([cx, y0 + 0.015, cz], [0.28, 0.03, width], this.m.trim);
    }

    const hingeLocal = axis === 'x'
      ? [cx - leafW * 0.5, y0 + leafH * 0.5 + 0.02, cz]
      : [cx, y0 + leafH * 0.5 + 0.02, cz - leafW * 0.5];
    const leafSize = axis === 'x' ? [leafW, leafH, leafThick] : [leafThick, leafH, leafW];
    const leafOffset = axis === 'x' ? [leafW * 0.5, 0, 0] : [0, 0, leafW * 0.5];

    const leafObj = this._addRenderBox(
      [hingeLocal[0] + leafOffset[0], hingeLocal[1], hingeLocal[2] + leafOffset[2]],
      leafSize,
      leafMaterial,
      { dynamic: true }
    );

    const handleSize = axis === 'x' ? [0.16, 0.05, 0.14] : [0.14, 0.05, 0.16];
    const handleOffset = axis === 'x' ? [leafW - 0.18, -0.18, 0] : [0, -0.18, leafW - 0.18];
    const handleObj = this._addRenderBox(
      [hingeLocal[0] + handleOffset[0], hingeLocal[1] + handleOffset[1], hingeLocal[2] + handleOffset[2]],
      handleSize,
      this.m.doorHardware,
      { dynamic: true }
    );

    const col = this.addColliderBox(
      `door_${id}`,
      [cx, y0 + leafH * 0.5, cz],
      axis === 'x' ? [width, leafH, 0.18] : [0.18, leafH, width],
      {
        category: 'interior_door',
        cameraBlocks: false,
        noStepUp: true,
        disabled: startOpen
      }
    );

    const doorCenterWorld = this.localToWorldPoint([cx, y0, cz]);

    const doorEntry = {
      id,
      kind: 'hinged',
      isExteriorPortal,
      label,
      axis,
      open: Boolean(startOpen),
      angle: startOpen ? openAngle : 0,
      targetAngle: startOpen ? openAngle : 0,
      openAngle,
      hingeLocal,
      leafSize,
      leafOffset,
      handleSize,
      handleOffset,
      leafObj,
      handleObj,
      collider: col,
      worldPos: doorCenterWorld,
      setOpen: (flag) => {
        doorEntry.open = Boolean(flag);
        doorEntry.targetAngle = doorEntry.open ? doorEntry.openAngle : 0;
        if (doorEntry.collider) doorEntry.collider.disabled = doorEntry.open;
      },
      updateTransform: () => {
        const a = doorEntry.angle;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const rotVec = (ox, oz) => [ox * c + oz * s, -ox * s + oz * c];

        const [lx, lz] = rotVec(doorEntry.leafOffset[0], doorEntry.leafOffset[2]);
        const leafCenter = [hingeLocal[0] + lx, hingeLocal[1], hingeLocal[2] + lz];
        const lModel = this.transform.composeChild(leafCenter, [0, a, 0], [leafSize[0] * 0.5, leafSize[1] * 0.5, leafSize[2] * 0.5]);
        doorEntry.leafObj.model = lModel;
        doorEntry.leafObj.cullGroup.center[0] = lModel[12];
        doorEntry.leafObj.cullGroup.center[1] = lModel[13];
        doorEntry.leafObj.cullGroup.center[2] = lModel[14];

        const [hx, hz] = rotVec(doorEntry.handleOffset[0], doorEntry.handleOffset[2]);
        const handleCenter = [hingeLocal[0] + hx, hingeLocal[1] + doorEntry.handleOffset[1], hingeLocal[2] + hz];
        const hModel = this.transform.composeChild(handleCenter, [0, a, 0], [handleSize[0] * 0.5, handleSize[1] * 0.5, handleSize[2] * 0.5]);
        doorEntry.handleObj.model = hModel;
        doorEntry.handleObj.cullGroup.center[0] = hModel[12];
        doorEntry.handleObj.cullGroup.center[1] = hModel[13];
        doorEntry.handleObj.cullGroup.center[2] = hModel[14];
      }
    };
    if (startOpen) doorEntry.updateTransform();
    this.doors.push(doorEntry);
    return doorEntry;
  }

  /**
   * Animated Multi-Panel Sliding Glass Door with top/bottom aluminum tracks,
   * framed glazing leaf, pull hardware, and toggleable passage collider.
   */
  slidingGlassDoor({
    id,
    label = 'Porta de Vidro de Correr',
    axis = 'x',
    x,
    z,
    y0,
    height = 3.05,
    width = 4.2,
    startOpen = false,
    requiresPropertyKey = false,
    smoked = true
  }) {
    const trackMat = this.m.trim;
    const glassMat = smoked ? (this.m.smokedGlass ?? this.m.windowGlass) : this.m.windowGlass;
    const panelW = width * 0.52;
    const panelH = height - 0.14;
    const slideDist = Math.max(0.6, width * 0.44);

    // Top & bottom aluminum guide tracks + jamb stops
    if (axis === 'x') {
      this._addRenderBox([x, y0 + 0.025, z], [width + 0.06, 0.05, 0.24], trackMat);
      this._addRenderBox([x, y0 + height - 0.04, z], [width + 0.06, 0.08, 0.24], trackMat);
      this._addRenderBox([x - width * 0.5 + 0.04, y0 + height * 0.5, z], [0.08, height, 0.24], trackMat);
      this._addRenderBox([x + width * 0.5 - 0.04, y0 + height * 0.5, z], [0.08, height, 0.24], trackMat);
      // Fixed glass panel on negative side
      const fixedX = x - width * 0.5 + panelW * 0.5 + 0.02;
      const fixedZ = z - 0.035;
      this._addRenderBox([fixedX, y0 + 0.09 + panelH * 0.5, fixedZ], [panelW - 0.08, panelH - 0.08, 0.03], glassMat);
      this._addRenderBox([fixedX, y0 + 0.07, fixedZ], [panelW, 0.06, 0.06], trackMat);
      this._addRenderBox([fixedX, y0 + height - 0.09, fixedZ], [panelW, 0.06, 0.06], trackMat);
      this._addRenderBox([fixedX + panelW * 0.5 - 0.03, y0 + 0.05 + panelH * 0.5, fixedZ], [0.06, panelH, 0.06], trackMat);
    } else {
      this._addRenderBox([x, y0 + 0.025, z], [0.24, 0.05, width + 0.06], trackMat);
      this._addRenderBox([x, y0 + height - 0.04, z], [0.24, 0.08, width + 0.06], trackMat);
      this._addRenderBox([x, y0 + height * 0.5, z - width * 0.5 + 0.04], [0.24, height, 0.08], trackMat);
      this._addRenderBox([x, y0 + height * 0.5, z + width * 0.5 - 0.04], [0.24, height, 0.08], trackMat);
      const fixedZ = z - width * 0.5 + panelW * 0.5 + 0.02;
      const fixedX = x - 0.035;
      this._addRenderBox([fixedX, y0 + 0.09 + panelH * 0.5, fixedZ], [0.03, panelH - 0.08, panelW - 0.08], glassMat);
      this._addRenderBox([fixedX, y0 + 0.07, fixedZ], [0.06, 0.06, panelW], trackMat);
      this._addRenderBox([fixedX, y0 + height - 0.09, fixedZ], [0.06, 0.06, panelW], trackMat);
      this._addRenderBox([fixedX, y0 + 0.05 + panelH * 0.5, fixedZ + panelW * 0.5 - 0.03], [0.06, panelH, 0.06], trackMat);
    }

    // Dynamic sliding glass leaf + stiles + vertical chrome handle
    const closedCenter = axis === 'x'
      ? [x + width * 0.5 - panelW * 0.5 - 0.02, y0 + 0.09 + panelH * 0.5, z + 0.035]
      : [x + 0.035, y0 + 0.09 + panelH * 0.5, z + width * 0.5 - panelW * 0.5 - 0.02];

    const glassLeafSize = axis === 'x' ? [panelW - 0.08, panelH - 0.08, 0.035] : [0.035, panelH - 0.08, panelW - 0.08];
    const stileSize = axis === 'x' ? [0.06, panelH, 0.065] : [0.065, panelH, 0.06];
    const handleSize = axis === 'x' ? [0.05, 0.56, 0.09] : [0.09, 0.56, 0.05];

    const dynParts = [
      {
        obj: this._addRenderBox(closedCenter, glassLeafSize, glassMat, { dynamic: true }),
        baseOffset: [0, 0, 0],
        size: glassLeafSize
      },
      {
        obj: this._addRenderBox(
          [
            closedCenter[0] + (axis === 'x' ? -panelW * 0.5 + 0.03 : 0),
            closedCenter[1],
            closedCenter[2] + (axis === 'z' ? -panelW * 0.5 + 0.03 : 0)
          ],
          stileSize,
          trackMat,
          { dynamic: true }
        ),
        baseOffset: [axis === 'x' ? -panelW * 0.5 + 0.03 : 0, 0, axis === 'z' ? -panelW * 0.5 + 0.03 : 0],
        size: stileSize
      },
      {
        obj: this._addRenderBox(
          [
            closedCenter[0] + (axis === 'x' ? panelW * 0.5 - 0.03 : 0),
            closedCenter[1],
            closedCenter[2] + (axis === 'z' ? panelW * 0.5 - 0.03 : 0)
          ],
          stileSize,
          trackMat,
          { dynamic: true }
        ),
        baseOffset: [axis === 'x' ? panelW * 0.5 - 0.03 : 0, 0, axis === 'z' ? panelW * 0.5 - 0.03 : 0],
        size: stileSize
      },
      {
        obj: this._addRenderBox(
          [
            closedCenter[0] + (axis === 'x' ? -panelW * 0.40 : 0),
            y0 + 1.25,
            closedCenter[2] + (axis === 'z' ? -panelW * 0.40 : 0)
          ],
          handleSize,
          this.m.doorHardware,
          { dynamic: true }
        ),
        baseOffset: [axis === 'x' ? -panelW * 0.40 : 0, (y0 + 1.25) - closedCenter[1], axis === 'z' ? -panelW * 0.40 : 0],
        size: handleSize
      }
    ];

    const col = this.addColliderBox(
      `sliding_${id}`,
      [x, y0 + height * 0.5, z],
      axis === 'x' ? [width, height, 0.20] : [0.20, height, width],
      {
        category: 'interior_door',
        cameraBlocks: false,
        noStepUp: true,
        disabled: startOpen
      }
    );

    const doorCenterWorld = this.localToWorldPoint([x, y0, z]);
    const entry = {
      id,
      kind: 'sliding_glass',
      requiresPropertyKey,
      label,
      axis,
      open: Boolean(startOpen),
      angle: startOpen ? 1 : 0, // normalized [0..1] slide progress
      targetAngle: startOpen ? 1 : 0,
      openAngle: 1,
      slideDist,
      closedCenter,
      dynParts,
      collider: col,
      worldPos: doorCenterWorld,
      setOpen: (flag) => {
        entry.open = Boolean(flag);
        entry.targetAngle = entry.open ? 1 : 0;
        if (entry.collider) entry.collider.disabled = entry.open;
      },
      updateTransform: () => {
        const shift = -entry.angle * entry.slideDist;
        const dx = entry.axis === 'x' ? shift : 0;
        const dz = entry.axis === 'z' ? shift : 0;
        for (let i = 0; i < entry.dynParts.length; i++) {
          const part = entry.dynParts[i];
          const pCenter = [
            entry.closedCenter[0] + part.baseOffset[0] + dx,
            entry.closedCenter[1] + part.baseOffset[1],
            entry.closedCenter[2] + part.baseOffset[2] + dz
          ];
          const m = this.transform.composeChild(pCenter, [0, 0, 0], [part.size[0] * 0.5, part.size[1] * 0.5, part.size[2] * 0.5]);
          part.obj.model = m;
          part.obj.cullGroup.center[0] = m[12];
          part.obj.cullGroup.center[1] = m[13];
          part.obj.cullGroup.center[2] = m[14];
        }
      }
    };
    if (startOpen) entry.updateTransform();
    this.doors.push(entry);
    return entry;
  }

  /**
   * Animated Sectional Overhead Garage Door (7.4m x 3.1m) with vertical & ceiling tracks,
   * 4 articulated panels with upper vision lites, and dynamic vehicle passage collider.
   */
  sectionalGarageDoor({ id = 'garage_main_door', label = 'Portão da Garagem', cx = 9.1, z = -10.95, y0 = 0.24, height = 3.10, width = 7.40, startOpen = false }) {
    const trackMat = this.m.trim;
    const panelMat = this.m.garageShutter ?? this.m.trim;
    const visionMat = this.m.smokedGlass ?? this.m.windowGlass;
    const y1 = y0 + height;

    // Static jamb surround, side vertical rails & ceiling horizontal tracks
    this._addRenderBox([cx - width * 0.5 + 0.08, y0 + height * 0.5, z + 0.16], [0.16, height, 0.24], trackMat);
    this._addRenderBox([cx + width * 0.5 - 0.08, y0 + height * 0.5, z + 0.16], [0.16, height, 0.24], trackMat);
    this._addRenderBox([cx, y1 - 0.08, z + 0.16], [width, 0.16, 0.26], trackMat);
    this._addRenderBox([cx - width * 0.5 + 0.18, y1 + 0.14, z + 1.8], [0.08, 0.08, 3.2], trackMat);
    this._addRenderBox([cx + width * 0.5 - 0.18, y1 + 0.14, z + 1.8], [0.08, 0.08, 3.2], trackMat);

    // 4 dynamic horizontal sectional slats rising vertically then tucking back overhead
    const panelW = width - 0.30;
    const panelCount = 4;
    const panelH = (height - 0.14) / panelCount;
    const sections = [];

    for (let i = 0; i < panelCount; i++) {
      const baseY = y0 + 0.07 + (i + 0.5) * panelH;
      const panelObj = this._addRenderBox([cx, baseY, z + 0.14], [panelW, panelH - 0.03, 0.10], panelMat, { dynamic: true });
      const lites = [];
      if (i === panelCount - 1) {
        for (const ox of [-2.4, -0.8, 0.8, 2.4]) {
          lites.push({
            ox,
            obj: this._addRenderBox([cx + ox, baseY, z + 0.14], [1.18, 0.30, 0.11], visionMat, { dynamic: true })
          });
        }
      }
      sections.push({ index: i, baseY, panelObj, lites });
    }

    const col = this.addColliderBox(
      `garage_${id}`,
      [cx, y0 + height * 0.5, z + 0.14],
      [width - 0.16, height, 0.24],
      {
        category: 'garage_door',
        cameraBlocks: false,
        noStepUp: true,
        disabled: startOpen
      }
    );

    const doorEntry = {
      id,
      kind: 'sectional_garage',
      requiresPropertyKey: true,
      label,
      cx,
      z,
      y0,
      y1,
      open: Boolean(startOpen),
      angle: startOpen ? 1 : 0, // normalized [0..1]
      targetAngle: startOpen ? 1 : 0,
      openAngle: 1,
      sections,
      collider: col,
      worldPos: this.localToWorldPoint([cx, y0, z]),
      setOpen: (flag) => {
        doorEntry.open = Boolean(flag);
        doorEntry.targetAngle = doorEntry.open ? 1 : 0;
        if (doorEntry.collider) doorEntry.collider.disabled = doorEntry.open;
      },
      updateTransform: () => {
        const p = doorEntry.angle;
        const overheadY = y1 + 0.22;
        for (let i = 0; i < sections.length; i++) {
          const sec = sections[i];
          const lift = p * (height + 0.25);
          const rawY = sec.baseY + lift;
          let cy = rawY;
          let cz = z + 0.14;
          let rotX = 0;
          if (rawY > overheadY) {
            const over = rawY - overheadY;
            cy = overheadY;
            cz = z + 0.14 + over;
            rotX = Math.PI * 0.5;
          } else if (rawY > overheadY - 0.55) {
            const blend = (rawY - (overheadY - 0.55)) / 0.55;
            rotX = blend * Math.PI * 0.5;
          }
          const m = this.transform.composeChild([cx, cy, cz], [rotX, 0, 0], [panelW * 0.5, (panelH - 0.03) * 0.5, 0.05]);
          sec.panelObj.model = m;
          sec.panelObj.cullGroup.center[0] = m[12];
          sec.panelObj.cullGroup.center[1] = m[13];
          sec.panelObj.cullGroup.center[2] = m[14];
          for (let l = 0; l < sec.lites.length; l++) {
            const lite = sec.lites[l];
            const lm = this.transform.composeChild([cx + lite.ox, cy, cz], [rotX, 0, 0], [0.59, 0.15, 0.055]);
            lite.obj.model = lm;
            lite.obj.cullGroup.center[0] = lm[12];
            lite.obj.cullGroup.center[1] = lm[13];
            lite.obj.cullGroup.center[2] = lm[14];
          }
        }
      }
    };

    if (startOpen) doorEntry.updateTransform();
    this.garageDoor = doorEntry;
    this.doors.push(doorEntry);
    return doorEntry;
  }

  /**
   * Builds a smooth walkable ramp flight with floating oak treads + anchored glass guards + stringer.
   */
  stairFlightX({ id, xStart, xEnd, z0, z1, yStart, yEnd, steps = 10, withGlassRail = true }) {
    const cz = (z0 + z1) * 0.5;
    const widthZ = z1 - z0;
    const spanX = Math.abs(xEnd - xStart);
    const rise = yEnd - yStart;
    const dir = xEnd >= xStart ? 1 : -1;
    const slopeAngle = Math.atan2(rise, spanX) * dir;
    const diagLen = Math.hypot(spanX, rise);

    this._addRenderBox(
      [(xStart + xEnd) * 0.5, (yStart + yEnd) * 0.5 - 0.14, cz],
      [diagLen + 0.12, 0.18, Math.max(0.28, widthZ * 0.34)],
      this.m.stairStringer,
      { rotation: [0, 0, slopeAngle] }
    );

    if (withGlassRail) {
      const midX = (xStart + xEnd) * 0.5;
      const midY = (yStart + yEnd) * 0.5;
      for (const rz of [z0 + 0.05, z1 - 0.05]) {
        this._addRenderBox([midX, midY + 0.45, rz], [diagLen, 0.90, 0.04], this.m.glass, { rotation: [0, 0, slopeAngle] });
        this._addRenderBox([midX, midY + 0.92, rz], [diagLen + 0.10, 0.06, 0.075], this.m.trim, { rotation: [0, 0, slopeAngle] });
      }
    }

    const treadDepth = spanX / steps;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const tx = xStart + (xEnd - xStart) * t;
      const ty = yStart + (yEnd - yStart) * ((i + 1) / steps);
      this._addRenderBox([tx, ty - 0.03, cz], [Math.max(0.30, treadDepth * 0.96), 0.065, widthZ - 0.08], this.m.stairTread);
    }

    this.addWalkableRect(
      id,
      Math.min(xStart, xEnd),
      Math.max(xStart, xEnd),
      z0,
      z1,
      Math.max(yStart, yEnd),
      {
        ramp: { axis: 'x', start: xStart, end: xEnd, yStart, yEnd },
        surfaceType: 'interior_stairs',
        physicsMaterial: PHYSICS_MATERIALS.SIDEWALK
      }
    );
  }

  stairFlightZ({ id, x0, x1, zStart, zEnd, yStart, yEnd, steps = 10, withGlassRail = true }) {
    const cx = (x0 + x1) * 0.5;
    const widthX = x1 - x0;
    const spanZ = Math.abs(zEnd - zStart);
    const rise = yEnd - yStart;
    const dir = zEnd >= zStart ? 1 : -1;
    const slopeAngle = -Math.atan2(rise, spanZ) * dir;
    const diagLen = Math.hypot(spanZ, rise);

    this._addRenderBox(
      [cx, (yStart + yEnd) * 0.5 - 0.14, (zStart + zEnd) * 0.5],
      [Math.max(0.28, widthX * 0.34), 0.18, diagLen + 0.12],
      this.m.stairStringer,
      { rotation: [slopeAngle, 0, 0] }
    );

    if (withGlassRail) {
      const midZ = (zStart + zEnd) * 0.5;
      const midY = (yStart + yEnd) * 0.5;
      for (const rx of [x0 + 0.05, x1 - 0.05]) {
        this._addRenderBox([rx, midY + 0.45, midZ], [0.04, 0.90, diagLen], this.m.glass, { rotation: [slopeAngle, 0, 0] });
        this._addRenderBox([rx, midY + 0.92, midZ], [0.075, 0.06, diagLen + 0.10], this.m.trim, { rotation: [slopeAngle, 0, 0] });
      }
    }

    const treadDepth = spanZ / steps;
    for (let i = 0; i < steps; i++) {
      const t = (i + 0.5) / steps;
      const tz = zStart + (zEnd - zStart) * t;
      const ty = yStart + (yEnd - yStart) * ((i + 1) / steps);
      this._addRenderBox([cx, ty - 0.03, tz], [widthX - 0.08, 0.065, Math.max(0.30, treadDepth * 0.96)], this.m.stairTread);
    }

    this.addWalkableRect(
      id,
      x0,
      x1,
      Math.min(zStart, zEnd),
      Math.max(zStart, zEnd),
      Math.max(yStart, yEnd),
      {
        ramp: { axis: 'z', start: zStart, end: zEnd, yStart, yEnd },
        surfaceType: 'interior_stairs',
        physicsMaterial: PHYSICS_MATERIALS.SIDEWALK
      }
    );
  }

  registerRoom(room) {
    this.rooms.push(room);
    return room;
  }

  registerFurnitureAnchor(slot) {
    this.furnitureAnchors.push(slot);
    return slot;
  }
}
