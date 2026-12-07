/**
 * Shared GPU/CPU resource registry for LC-VEHICLES (LC ULTRA BOOST compliant).
 * Deduplicates procedural geometries, WebGL textures, and materials across vehicles
 * and guarantees complete cleanup on dispose().
 */
export class VehicleResourceCache {
  constructor(gl = null) {
    this.gl = gl;
    this.geometries = new Map();
    this.textures = new Map();
    this.materials = new Map();
  }

  getGeometry(key, buildFn) {
    if (!this.geometries.has(key)) {
      this.geometries.set(key, buildFn());
    }
    return this.geometries.get(key);
  }

  getTexture(key, buildFn) {
    if (!this.textures.has(key)) {
      this.textures.set(key, buildFn());
    }
    return this.textures.get(key);
  }

  getMaterial(key, buildFn) {
    if (!this.materials.has(key)) {
      this.materials.set(key, buildFn());
    }
    return this.materials.get(key);
  }

  getStats() {
    let geometryBytes = 0;
    for (const g of this.geometries.values()) {
      if (g?.byteLength) geometryBytes += g.byteLength;
    }
    return {
      geometryCount: this.geometries.size,
      geometryBytes,
      textureCount: this.textures.size,
      materialCount: this.materials.size
    };
  }

  dispose() {
    if (this.gl?.deleteTexture) {
      for (const tex of this.textures.values()) {
        if (tex) this.gl.deleteTexture(tex);
      }
    }
    this.textures.clear();
    this.geometries.clear();
    this.materials.clear();
  }
}
