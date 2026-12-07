export class Material {
  constructor(color = [1, 1, 1], options = {}) {
    this.color = new Float32Array(options.baseColor ?? color);
    this.texture = options.texture ?? null;
    this.opacity = options.opacity ?? 1;
    this.roughness = options.roughness ?? 0.8;
    this.metalness = options.metalness ?? 0;
    this.normalScale = options.normalScale ?? (this.texture ? 0.35 : 0);
    this.reflectivity = options.reflectivity ?? (this.opacity < 0.99 ? 0.65 : this.metalness * 0.55 + (1 - this.roughness) * 0.22);
    this.aoStrength = options.aoStrength ?? 0.36;
    this.variation = options.variation ?? 0.04;
    this.emission = new Float32Array(options.emission ?? [0, 0, 0]);
    this.emissiveIntensity = options.emissiveIntensity ?? 0;
    this.emissionMask = options.emissionMask ?? 0;
    const uv = options.uvScale ?? 1;
    this.uvScale = Array.isArray(uv) ? new Float32Array(uv) : new Float32Array([uv, uv]);
    this.transparent = this.opacity < 0.999;
    this.name = options.name ?? '';
  }
}

export class MaterialLibrary {
  constructor() {
    this.cache = new Map();
  }

  get(name, color, options = {}) {
    if (!this.cache.has(name)) {
      this.cache.set(name, new Material(color, { ...options, name }));
    }
    return this.cache.get(name);
  }
}
