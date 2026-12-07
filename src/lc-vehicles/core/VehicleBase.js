import { VehicleNode } from './VehicleNode.js';

/**
 * Base class for all LC-VEHICLES vehicles.
 * Manages VehicleRoot hierarchy, dynamic/vehicle renderable parts, UltraBoost culling group,
 * animated joints/pivots, and clean lifecycle disposal.
 */
export class VehicleBase {
  constructor(id, spec, options = {}) {
    this.id = id;
    this.spec = spec;
    this.root = new VehicleNode(`${id}_root`);
    this.bodyNode = new VehicleNode(`${id}_body`);
    this.root.addChild(this.bodyNode);

    this.chassisNode = new VehicleNode(`${id}_chassis`);
    this.root.addChild(this.chassisNode);

    this.engine = options.engine ?? null;
    this.parts = [];
    this.cullGroup = {
      center: new Float32Array([0, 0, 0]),
      radius: spec?.cullRadius ?? 3.6
    };
    this._attached = false;
    this._disposed = false;
  }

  createPart({ name, parentNode = this.bodyNode, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1], lod = 'primary', maxDistSq = 0, visible = true }) {
    const node = new VehicleNode(name || `part_${this.parts.length}`);
    node.setPosition(position[0], position[1], position[2]);
    node.setRotation(rotation[0], rotation[1], rotation[2]);
    node.setScale(scale[0], scale[1], scale[2]);
    parentNode.addChild(node);

    const renderObj = {
      name: node.name,
      geometry,
      material,
      model: node.worldMatrix,
      visible,
      lod,
      maxDistSq,
      cullGroup: this.cullGroup
    };
    const entry = { name: node.name, node, renderObj };
    this.parts.push(entry);
    if (this._attached && this.engine) {
      if (this.engine.addVehicleObject) {
        this.engine.addVehicleObject(renderObj);
      } else {
        this.engine.vehicleObjects ??= [];
        if (!this.engine.vehicleObjects.includes(renderObj)) this.engine.vehicleObjects.push(renderObj);
      }
    }
    return entry;
  }

  attachToEngine(engine = this.engine) {
    if (!engine) return;
    this.engine = engine;
    if (this._attached) return;
    for (let i = 0; i < this.parts.length; i++) {
      const obj = this.parts[i].renderObj;
      if (engine.addVehicleObject) {
        engine.addVehicleObject(obj);
      } else {
        engine.vehicleObjects ??= [];
        if (!engine.vehicleObjects.includes(obj)) engine.vehicleObjects.push(obj);
      }
    }
    this._attached = true;
  }

  detachFromEngine() {
    if (!this.engine || !this._attached) return;
    for (let i = 0; i < this.parts.length; i++) {
      const obj = this.parts[i].renderObj;
      if (this.engine.removeVehicleObject) {
        this.engine.removeVehicleObject(obj);
      } else if (this.engine.vehicleObjects) {
        const idx = this.engine.vehicleObjects.indexOf(obj);
        if (idx >= 0) this.engine.vehicleObjects.splice(idx, 1);
      }
    }
    this._attached = false;
  }

  syncWorldTransforms() {
    this.root.updateWorldMatrix(null, false);
    this.cullGroup.center[0] = this.root.worldMatrix[12];
    this.cullGroup.center[1] = this.root.worldMatrix[13] + (this.spec?.dimensions?.height ?? 1.88) * 0.5;
    this.cullGroup.center[2] = this.root.worldMatrix[14];
  }

  getTriangleCount() {
    let tris = 0;
    for (let i = 0; i < this.parts.length; i++) {
      const g = this.parts[i].renderObj.geometry;
      if (g) tris += g.length / 24;
    }
    return Math.round(tris);
  }

  dispose() {
    if (this._disposed) return;
    this.detachFromEngine();
    this.parts.length = 0;
    this._disposed = true;
  }
}
