import { LC200_SPEC } from '../vehicles/land-cruiser-200/spec/LC200Spec.js';

/**
 * Central registry of supported LC-VEHICLES blueprints.
 */
export class VehicleRegistry {
  constructor() {
    this._definitions = new Map();
    this.register('land_cruiser_200_v8', {
      id: 'land_cruiser_200_v8',
      displayName: 'Toyota Land Cruiser 200 VX-R V8',
      spec: LC200_SPEC
    });
  }

  register(id, definition) {
    this._definitions.set(id, definition);
  }

  get(id) {
    return this._definitions.get(id) ?? null;
  }

  create(id, engine, options = {}) {
    const def = this._definitions.get(id);
    if (!def) {
      throw new Error(`Unknown vehicle blueprint: ${id}`);
    }
    if (typeof def === 'function') {
      return def(engine, options);
    }
    if (typeof def.factory === 'function') {
      return def.factory(engine, options);
    }
    throw new Error(`Vehicle blueprint '${id}' has no factory constructor`);
  }

  list() {
    return Array.from(this._definitions.values());
  }
}
