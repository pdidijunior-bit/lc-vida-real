export class Renderer {
  constructor(gl) {
    this.gl = gl;
    this.program = this._createProgram();
    this.lineProgram = this._createLineProgram();
    this.fallbackTexture = this._createFallbackTexture();
    this.buffers = new Map();
    this._bufferLastUsed = new Map();
    this._frameCounter = 0;
    this._evictedBufferCount = 0;
    this._dynamicVbo = gl.createBuffer();
    this._dynamicScratch = new Float32Array(16384);
    this._lineVbo = gl.createBuffer();
    this.batches = null;
    this._lastObjectsRef = null;
    this._interiorBatches = null;
    this._interiorBuffers = new Map();
    this._hiddenVillaId = null;
    this._sectorMaskOverrides = new Map();
    this._sectorOverrideBuffers = new Map();
    this.interiorOcclusion = {
      enabled: false,
      minX: 0,
      maxX: 0,
      minZ: 0,
      maxZ: 0,
      exteriorHorizon: 24,
      maxRadius: 150
    };
    this.boostConfig = {
      enabled: true,
      deviceProfile: 'desktop',
      sectorSize: 320,
      maxWorldSectorDistance: 1380,
      detailDistance: 230,
      mediumDistance: 680,
      normalCutoff: 55.0,
      evictAfterFrames: 180,
      preserveVisualQuality: true
    };
    this._boostStats = {
      totalWorldSectors: 0,
      visibleWorldSectors: 0,
      culledWorldSectors: 0,
      occlusionCulledBatches: 0
    };
    this._frustumPlanes = Array.from({ length: 6 }, () => new Float32Array(4));
    this._transparentScratch = [];
    this._dynGroups = new Map();
    this._dynGroupPool = [];
    this._dynTransparentGroups = [];
    this._dynResult = { drawCalls: 0, triangles: 0 };
    this._lastBoundMaterial = null;
    this.stats = {
      drawCalls: 0,
      triangles: 0,
      visibleBatches: 0,
      frustumCulledBatches: 0,
      lodCulledBatches: 0,
      occlusionCulledBatches: 0,
      totalBatches: 0,
      totalGeometryBytes: 0,
      gpuBufferBytes: 0,
      evictedBuffers: 0,
      renderMs: 0
    };
    this.lighting = {
      ambient: 0.55,
      sun: 1.0,
      sunDirection: [-0.4, 0.8, 0.35],
      sunColor: [1.0, 0.96, 0.88],
      skyColor: [0.52, 0.72, 0.88],
      fogColor: [0.68, 0.78, 0.86],
      fogDensity: 0.00024
    };
    this.vehicleHeadlight = {
      active: false,
      posL: [0, 1, 2],
      posR: [0, 1, 2],
      dir: [0, -0.05, 1],
      color: [1.0, 0.97, 0.90],
      intensity: 0,
      range: 68.0,
      cosInner: 0.93,
      cosOuter: 0.78
    };
  }

  _createFallbackTexture() {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    return tex;
  }

  _shader(type, source) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Compilação do shader WebGL falhou: ${message}`);
    }
    return shader;
  }

  _createProgram() {
    const gl = this.gl;
    const vs = this._shader(
      gl.VERTEX_SHADER,
      `attribute vec3 aPosition;
      attribute vec3 aNormal;
      attribute vec2 aUV;
      attribute vec3 aColor;
      uniform mat4 uVP;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUV;
      varying vec3 vColor;
      void main() {
        gl_Position = uVP * vec4(aPosition, 1.0);
        vWorldPos = aPosition;
        vNormal = aNormal;
        vUV = aUV;
        vColor = aColor;
      }`
    );

    const fs = this._shader(
      gl.FRAGMENT_SHADER,
      `precision mediump float;
      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUV;
      varying vec3 vColor;
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uRoughness;
      uniform float uMetalness;
      uniform float uNormalScale;
      uniform float uReflectivity;
      uniform float uAOStrength;
      uniform float uVariation;
      uniform float uSheen;
      uniform vec3 uSheenColor;
      uniform vec3 uEmission;
      uniform float uEmissionIntensity;
      uniform float uEmissionMask;
      uniform float uAmbient;
      uniform float uSun;
      uniform vec3 uSunDirection;
      uniform vec3 uSunColor;
      uniform vec3 uSkyColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform vec3 uCameraPos;
      uniform sampler2D uTexture;
      uniform float uUseTexture;
      uniform sampler2D uNormalMap;
      uniform float uUseNormalMap;
      uniform vec2 uUVScale;
      uniform float uNormalCutoff;
      uniform float uHeadlightActive;
      uniform vec3 uHeadlightPosL;
      uniform vec3 uHeadlightPosR;
      uniform vec3 uHeadlightDir;
      uniform vec3 uHeadlightColor;
      uniform float uHeadlightIntensity;
      uniform float uHeadlightRange;
      uniform float uHeadlightCosInner;
      uniform float uHeadlightCosOuter;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      vec3 evalHeadlightSpot(vec3 lampPos, vec3 n, vec3 v, float gloss, float specStrength) {
        vec3 toFrag = vWorldPos - lampPos;
        float d = length(toFrag);
        if (d >= uHeadlightRange || d < 0.08) return vec3(0.0);
        vec3 beamVec = toFrag / d;
        float cosTheta = dot(beamVec, uHeadlightDir);
        if (cosTheta <= uHeadlightCosOuter) return vec3(0.0);
        float cone = smoothstep(uHeadlightCosOuter, uHeadlightCosInner, cosTheta);
        float normDist = d / uHeadlightRange;
        float atten = pow(max(0.0001, 1.0 - normDist * normDist), 1.55) / (1.0 + 0.014 * d + 0.0007 * d * d);
        vec3 lDir = -beamVec;
        float ndl = max(dot(n, lDir), 0.0);
        float roadGrazing = clamp(dot(n, normalize(lDir + vec3(0.0, 0.25, 0.0))), 0.0, 1.0);
        float diff = mix(ndl, roadGrazing, 0.30);
        vec3 hSpot = normalize(lDir + v);
        float spec = pow(max(dot(n, hSpot), 0.0), mix(10.0, 72.0, gloss)) * specStrength * 0.42 * step(0.0, ndl);
        return uHeadlightColor * (uHeadlightIntensity * cone * atten * (diff * 0.95 + spec));
      }

      void main() {
        vec2 uv = vUV * uUVScale;
        vec4 tex = mix(vec4(1.0), texture2D(uTexture, uv), uUseTexture);
        vec3 n = normalize(vNormal);
        vec3 camDelta = uCameraPos - vWorldPos;
        float dist = length(camDelta);

        // Tangent-free normal perturbation: dedicated normalMap when present, else near-field albedo height gradient
        if (uUseNormalMap > 0.5 && uNormalScale > 0.005) {
          vec3 mapN = texture2D(uNormalMap, uv).xyz * 2.0 - 1.0;
          vec3 refUp = abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
          vec3 tangent = normalize(cross(refUp, n));
          vec3 bitangent = cross(n, tangent);
          n = normalize(n + (tangent * mapN.x + bitangent * mapN.y) * uNormalScale);
        } else if (uUseTexture > 0.5 && uNormalScale > 0.01 && dist < uNormalCutoff) {
          float eps = 0.0025;
          float hC = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
          float hX = dot(texture2D(uTexture, uv + vec2(eps, 0.0)).rgb, vec3(0.299, 0.587, 0.114));
          float hY = dot(texture2D(uTexture, uv + vec2(0.0, eps)).rgb, vec3(0.299, 0.587, 0.114));
          vec3 refUp = abs(n.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
          vec3 tangent = normalize(cross(refUp, n));
          vec3 bitangent = cross(n, tangent);
          n = normalize(n + (tangent * (hC - hX) + bitangent * (hC - hY)) * (uNormalScale * 6.5));
        }

        vec3 l = normalize(uSunDirection);
        vec3 v = camDelta / max(dist, 0.0001);
        vec3 h = normalize(l + v);

        // Subtle deterministic macro surface tonal variation (prevents tiled flatness on large surfaces)
        float toneNoise = uVariation > 0.001 ? (hash21(floor(vWorldPos.xz * 0.12)) - 0.5) : 0.0;
        vec3 base = uColor * tex.rgb * vColor * (1.0 + toneNoise * uVariation);

        // Ground contact ambient occlusion & recessed vertical shading
        float groundFade = exp(-max(vWorldPos.y, 0.0) * 1.15);
        float verticalFactor = 1.0 - max(n.y, 0.0) * 0.72;
        float ao = 1.0 - clamp(uAOStrength * groundFade * verticalFactor, 0.0, 0.48);

        float hemi = n.y * 0.5 + 0.5;
        vec3 ambientLight = mix(vec3(0.25, 0.23, 0.21), uSkyColor, hemi) * uAmbient * ao;

        float diffuse = max(dot(n, l), 0.0);
        float gloss = 1.0 - clamp(uRoughness, 0.0, 1.0);
        float shininess = mix(8.0, 96.0, gloss);
        float specStrength = mix(0.04, 0.90, max(uMetalness, gloss * 0.6)) * (0.25 + 0.75 * gloss);
        float spec = pow(max(dot(n, h), 0.0), shininess) * specStrength * step(0.0, diffuse);

        float ndotv = max(dot(n, v), 0.0);
        vec3 envTerm = vec3(0.0);
        float sunRefl = 0.0;
        if (uReflectivity > 0.01) {
          // Schlick Fresnel sky/horizon reflection & sun specular glint for glass, marble & metal
          vec3 reflDir = reflect(-v, n);
          float baseF0 = uReflectivity * uReflectivity * 0.14;
          float fresnel = mix(baseF0, uReflectivity, pow(1.0 - ndotv, 3.2));
          float skyMix = smoothstep(-0.15, 0.65, reflDir.y);
          vec3 horizonColor = mix(uFogColor * 0.90, vec3(0.86, 0.90, 0.95), 0.24 * uSun);
          vec3 envRefl = mix(horizonColor, uSkyColor * 1.22, skyMix);
          envTerm = envRefl * fresnel * (0.28 + 0.72 * uSun);
          sunRefl = pow(max(dot(reflDir, l), 0.0), 56.0) * uReflectivity * uSun * 0.42;
        }

        // Grazing velvet/skin subsurface sheen
        vec3 sheenTerm = uSheen > 0.01
          ? uSheenColor * (uSheen * pow(1.0 - ndotv, 2.6) * (0.35 + 0.65 * uSun))
          : vec3(0.0);

        float glowWeight = mix(1.0, mix(0.22, 1.0, tex.r), uEmissionMask);
        vec3 headLightAdd = vec3(0.0);
        if (uHeadlightActive > 0.5) {
          vec3 spotSum = evalHeadlightSpot(uHeadlightPosL, n, v, gloss, specStrength)
                       + evalHeadlightSpot(uHeadlightPosR, n, v, gloss, specStrength);
          headLightAdd = base * spotSum + spotSum * (0.05 + specStrength * 0.07);
        }
        vec3 lit = base * (ambientLight + uSunColor * diffuse * uSun * (1.0 - uMetalness * 0.35))
          + uSunColor * spec * uSun
          + envTerm
          + uSunColor * sunRefl
          + sheenTerm
          + headLightAdd
          + uEmission * (uEmissionIntensity * glowWeight);

        float fogFactor = clamp(1.0 - exp(-pow(dist * uFogDensity, 1.4)), 0.0, 0.80);
        vec3 finalColor = mix(lit, uFogColor, fogFactor);

        gl_FragColor = vec4(finalColor, uOpacity * tex.a);
      }`
    );

    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'aPosition');
    gl.bindAttribLocation(p, 1, 'aNormal');
    gl.bindAttribLocation(p, 2, 'aUV');
    gl.bindAttribLocation(p, 3, 'aColor');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`Ligação dos shaders WebGL falhou: ${gl.getProgramInfoLog(p)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    this.locations = {
      vp: gl.getUniformLocation(p, 'uVP'),
      color: gl.getUniformLocation(p, 'uColor'),
      opacity: gl.getUniformLocation(p, 'uOpacity'),
      roughness: gl.getUniformLocation(p, 'uRoughness'),
      metalness: gl.getUniformLocation(p, 'uMetalness'),
      normalScale: gl.getUniformLocation(p, 'uNormalScale'),
      reflectivity: gl.getUniformLocation(p, 'uReflectivity'),
      aoStrength: gl.getUniformLocation(p, 'uAOStrength'),
      variation: gl.getUniformLocation(p, 'uVariation'),
      sheen: gl.getUniformLocation(p, 'uSheen'),
      sheenColor: gl.getUniformLocation(p, 'uSheenColor'),
      emission: gl.getUniformLocation(p, 'uEmission'),
      emissionIntensity: gl.getUniformLocation(p, 'uEmissionIntensity'),
      emissionMask: gl.getUniformLocation(p, 'uEmissionMask'),
      ambient: gl.getUniformLocation(p, 'uAmbient'),
      sun: gl.getUniformLocation(p, 'uSun'),
      sunDirection: gl.getUniformLocation(p, 'uSunDirection'),
      sunColor: gl.getUniformLocation(p, 'uSunColor'),
      skyColor: gl.getUniformLocation(p, 'uSkyColor'),
      fogColor: gl.getUniformLocation(p, 'uFogColor'),
      fogDensity: gl.getUniformLocation(p, 'uFogDensity'),
      cameraPos: gl.getUniformLocation(p, 'uCameraPos'),
      texture: gl.getUniformLocation(p, 'uTexture'),
      useTexture: gl.getUniformLocation(p, 'uUseTexture'),
      normalMap: gl.getUniformLocation(p, 'uNormalMap'),
      useNormalMap: gl.getUniformLocation(p, 'uUseNormalMap'),
      uvScale: gl.getUniformLocation(p, 'uUVScale'),
      normalCutoff: gl.getUniformLocation(p, 'uNormalCutoff'),
      headlightActive: gl.getUniformLocation(p, 'uHeadlightActive'),
      headlightPosL: gl.getUniformLocation(p, 'uHeadlightPosL'),
      headlightPosR: gl.getUniformLocation(p, 'uHeadlightPosR'),
      headlightDir: gl.getUniformLocation(p, 'uHeadlightDir'),
      headlightColor: gl.getUniformLocation(p, 'uHeadlightColor'),
      headlightIntensity: gl.getUniformLocation(p, 'uHeadlightIntensity'),
      headlightRange: gl.getUniformLocation(p, 'uHeadlightRange'),
      headlightCosInner: gl.getUniformLocation(p, 'uHeadlightCosInner'),
      headlightCosOuter: gl.getUniformLocation(p, 'uHeadlightCosOuter')
    };
    return p;
  }

  _createLineProgram() {
    const gl = this.gl;
    const vs = this._shader(
      gl.VERTEX_SHADER,
      `attribute vec3 aPosition;
      attribute vec3 aColor;
      uniform mat4 uVP;
      varying vec3 vColor;
      void main() {
        gl_Position = uVP * vec4(aPosition, 1.0);
        vColor = aColor;
      }`
    );
    const fs = this._shader(
      gl.FRAGMENT_SHADER,
      `precision mediump float;
      varying vec3 vColor;
      void main() {
        gl_FragColor = vec4(vColor, 1.0);
      }`
    );
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.bindAttribLocation(p, 0, 'aPosition');
    gl.bindAttribLocation(p, 1, 'aColor');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      throw new Error(`Ligação do shader de depuração falhou: ${gl.getProgramInfoLog(p)}`);
    }
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    this.lineLocations = {
      vp: gl.getUniformLocation(p, 'uVP')
    };
    return p;
  }

  setLighting(values) {
    Object.assign(this.lighting, values);
  }

  setVehicleHeadlight(params = null) {
    const h = this.vehicleHeadlight;
    if (!params || !params.active) {
      h.active = false;
      h.intensity = 0;
      return;
    }
    h.active = true;
    h.posL[0] = params.posL[0]; h.posL[1] = params.posL[1]; h.posL[2] = params.posL[2];
    h.posR[0] = params.posR[0]; h.posR[1] = params.posR[1]; h.posR[2] = params.posR[2];
    h.dir[0] = params.dir[0]; h.dir[1] = params.dir[1]; h.dir[2] = params.dir[2];
    h.color[0] = params.color[0]; h.color[1] = params.color[1]; h.color[2] = params.color[2];
    h.intensity = params.intensity;
    h.range = params.range;
    h.cosInner = params.cosInner;
    h.cosOuter = params.cosOuter;
  }

  configureBoost(options = {}) {
    const prevEnabled = this.boostConfig.enabled;
    const prevSector = this.boostConfig.sectorSize;
    if (typeof options.enabled === 'boolean') this.boostConfig.enabled = options.enabled;
    if (typeof options.deviceProfile === 'string') this.boostConfig.deviceProfile = options.deviceProfile;
    if (Number.isFinite(options.sectorSize) && options.sectorSize >= 64) {
      this.boostConfig.sectorSize = options.sectorSize;
    }
    if (Number.isFinite(options.maxWorldSectorDistance) && options.maxWorldSectorDistance >= 120) {
      this.boostConfig.maxWorldSectorDistance = options.maxWorldSectorDistance;
    }
    if (Number.isFinite(options.detailDistance) && options.detailDistance >= 60) {
      this.boostConfig.detailDistance = options.detailDistance;
    }
    if (Number.isFinite(options.mediumDistance) && options.mediumDistance >= 120) {
      this.boostConfig.mediumDistance = options.mediumDistance;
    }
    if (Number.isFinite(options.normalCutoff) && options.normalCutoff >= 15) {
      this.boostConfig.normalCutoff = options.normalCutoff;
    }
    if (Number.isFinite(options.evictAfterFrames) && options.evictAfterFrames >= 2) {
      this.boostConfig.evictAfterFrames = Math.floor(options.evictAfterFrames);
    }
    this.boostConfig.preserveVisualQuality = true;
    if (this.batches && (prevEnabled !== this.boostConfig.enabled || prevSector !== this.boostConfig.sectorSize)) {
      this.invalidateBatches();
    }
  }

  setInteriorOcclusion(config = null) {
    if (!config || !config.enabled) {
      this.interiorOcclusion.enabled = false;
      return;
    }
    this.interiorOcclusion.enabled = true;
    this.interiorOcclusion.minX = Number.isFinite(config.minX) ? config.minX : -32;
    this.interiorOcclusion.maxX = Number.isFinite(config.maxX) ? config.maxX : 32;
    this.interiorOcclusion.minZ = Number.isFinite(config.minZ) ? config.minZ : -32;
    this.interiorOcclusion.maxZ = Number.isFinite(config.maxZ) ? config.maxZ : 32;
    this.interiorOcclusion.exteriorHorizon = Number.isFinite(config.exteriorHorizon) ? config.exteriorHorizon : 24;
    this.interiorOcclusion.maxRadius = Number.isFinite(config.maxRadius) ? config.maxRadius : 150;
  }

  setInteriorStaticBatches(objects) {
    this.clearInteriorStaticBatches();
    if (!objects || !objects.length) return;
    const built = this._compileStaticBatches(objects, { groupByWorldSector: false, defaultChunk: 'interior_static' });
    this._interiorBatches = built.batches;
    for (let i = 0; i < this._interiorBatches.length; i++) {
      const b = this._interiorBatches[i];
      b.isInteriorStatic = true;
      const buf = this.gl.createBuffer();
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buf);
      this.gl.bufferData(this.gl.ARRAY_BUFFER, b.data, this.gl.STATIC_DRAW);
      this._interiorBuffers.set(b.data, buf);
    }
  }

  clearInteriorStaticBatches() {
    for (const buf of this._interiorBuffers.values()) {
      this.gl.deleteBuffer(buf);
    }
    this._interiorBuffers.clear();
    this._interiorBatches = null;
  }

  _clearSectorOverrides() {
    for (const buf of this._sectorOverrideBuffers.values()) {
      this.gl.deleteBuffer(buf);
    }
    this._sectorOverrideBuffers.clear();
    this._sectorMaskOverrides.clear();
  }

  setHiddenVillaForInterior(villaId = null, objects = null) {
    const normalized = villaId || null;
    if (normalized === this._hiddenVillaId && (normalized === null || this._sectorMaskOverrides.size > 0)) {
      return;
    }
    this._clearSectorOverrides();
    this._hiddenVillaId = normalized;
    const source = objects ?? this._lastObjectsRef;
    if (!normalized || !source || !source.length) return;
    this._rebuildSectorOverridesForVilla(normalized, source);
  }

  _isInteriorChunk(chunk) {
    return chunk === 'interior_static' || (typeof chunk === 'string' && chunk.startsWith('interior_'));
  }

  _rebuildSectorOverridesForVilla(villaId, objects) {
    this._clearSectorOverrides();
    if (!villaId || !objects || !objects.length) return;
    const boostEnabled = this.boostConfig.enabled;
    const sectorSize = this.boostConfig.sectorSize;
    const affectedChunks = new Set();

    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i];
      if (!obj.replaceOnInterior || obj.villaId !== villaId) continue;
      let chunk = obj.chunk ?? 'world';
      if (boostEnabled && !this._isInteriorChunk(chunk)) {
        const m = obj.model;
        chunk = `world_${Math.floor((m ? m[12] : 0) / sectorSize)}_${Math.floor((m ? m[14] : 0) / sectorSize)}`;
      }
      affectedChunks.add(chunk);
    }
    if (!affectedChunks.size) return;

    const filteredByChunk = new Map();
    for (const ch of affectedChunks) filteredByChunk.set(ch, []);

    for (let i = 0; i < objects.length; i++) {
      const obj = objects[i];
      let chunk = obj.chunk ?? 'world';
      let isWorldSector = false;
      if (boostEnabled && !this._isInteriorChunk(chunk)) {
        const m = obj.model;
        chunk = `world_${Math.floor((m ? m[12] : 0) / sectorSize)}_${Math.floor((m ? m[14] : 0) / sectorSize)}`;
        isWorldSector = true;
      }
      if (!affectedChunks.has(chunk)) continue;
      if (obj.replaceOnInterior && obj.villaId === villaId) continue;
      filteredByChunk.get(chunk).push({ obj, isWorldSector });
    }

    for (const [chunk, list] of filteredByChunk) {
      const chunkObjs = list.map(entry => entry.obj);
      const compiled = this._compileStaticBatches(chunkObjs, {
        groupByWorldSector: false,
        defaultChunk: chunk,
        forceWorldSector: list[0]?.isWorldSector ?? false
      });
      for (let i = 0; i < compiled.batches.length; i++) {
        const b = compiled.batches[i];
        const buf = this.gl.createBuffer();
        this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buf);
        this.gl.bufferData(this.gl.ARRAY_BUFFER, b.data, this.gl.STATIC_DRAW);
        this._sectorOverrideBuffers.set(b.data, buf);
      }
      this._sectorMaskOverrides.set(chunk, compiled.batches);
    }
  }

  getBoostStats() {
    return {
      enabled: this.boostConfig.enabled,
      deviceProfile: this.boostConfig.deviceProfile,
      preserveVisualQuality: this.boostConfig.preserveVisualQuality,
      sectorSize: this.boostConfig.sectorSize,
      maxWorldSectorDistance: this.boostConfig.maxWorldSectorDistance,
      totalWorldSectors: this._boostStats.totalWorldSectors,
      visibleWorldSectors: this._boostStats.visibleWorldSectors,
      culledWorldSectors: this._boostStats.culledWorldSectors,
      occlusionCulledBatches: this._boostStats.occlusionCulledBatches,
      interiorOcclusionEnabled: this.interiorOcclusion.enabled,
      interiorStaticBatches: this._interiorBatches?.length ?? 0,
      activeGpuBuffers: this.buffers.size + this._interiorBuffers.size,
      evictedBuffers: this._evictedBufferCount
    };
  }

  invalidateBatches() {
    if (
      !this.batches &&
      this.buffers.size === 0 &&
      this._bufferLastUsed.size === 0 &&
      this._sectorMaskOverrides.size === 0 &&
      this._sectorOverrideBuffers.size === 0
    ) {
      this._lastBoundMaterial = null;
      return;
    }
    for (const buffer of this.buffers.values()) {
      this.gl.deleteBuffer(buffer);
    }
    this.buffers.clear();
    this._bufferLastUsed.clear();
    this._clearSectorOverrides();
    this.batches = null;
    this._lastBoundMaterial = null;
    this.stats.gpuBufferBytes = 0;
  }

  _prepareStaticGroups(objects, { groupByWorldSector = true, defaultChunk = 'world', forceWorldSector = false } = {}) {
    const groups = new Map();
    const matIds = new Map();
    const worldSectors = new Set();
    let nextMatId = 1;
    const boostEnabled = groupByWorldSector && this.boostConfig.enabled;
    const sectorSize = this.boostConfig.sectorSize;

    for (let o = 0; o < objects.length; o++) {
      const object = objects[o];
      const mat = object.material;
      let matId = matIds.get(mat);
      if (!matId) {
        matId = nextMatId++;
        matIds.set(mat, matId);
      }
      let chunk = object.chunk ?? defaultChunk;
      let isWorldSector = forceWorldSector;
      if (boostEnabled && !this._isInteriorChunk(chunk)) {
        const m = object.model;
        const sx = Math.floor((m ? m[12] : 0) / sectorSize);
        const sz = Math.floor((m ? m[14] : 0) / sectorSize);
        chunk = `world_${sx}_${sz}`;
        isWorldSector = true;
        worldSectors.add(chunk);
      }
      const lod = object.lod ?? 'primary';
      const key = `${chunk}|${lod}|${matId}`;

      let group = groups.get(key);
      if (!group) {
        group = {
          material: mat,
          materialId: matId,
          chunk,
          isWorldSector,
          lod,
          objects: [],
          totalFloats: 0
        };
        groups.set(key, group);
      }
      group.objects.push(object);
      group.totalFloats += object.geometry.length;
    }

    return { groups, worldSectors };
  }

  _bakeGroupBatch(group) {
    const data = new Float32Array(group.totalFloats);
    let offset = 0;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

    for (let o = 0; o < group.objects.length; o++) {
      const object = group.objects[o];
      const src = object.geometry;
      const m = object.model;

      const m0 = m[0], m1 = m[1], m2 = m[2];
      const m4 = m[4], m5 = m[5], m6 = m[6];
      const m8 = m[8], m9 = m[9], m10 = m[10];
      const m12 = m[12], m13 = m[13], m14 = m[14];

      const isPureTranslation =
        m0 === 1 && m5 === 1 && m10 === 1 &&
        m1 === 0 && m2 === 0 && m4 === 0 && m6 === 0 && m8 === 0 && m9 === 0;

      if (isPureTranslation) {
        for (let i = 0; i < src.length; i += 8) {
          const tx = src[i] + m12;
          const ty = src[i + 1] + m13;
          const tz = src[i + 2] + m14;

          if (tx < minX) minX = tx;
          if (ty < minY) minY = ty;
          if (tz < minZ) minZ = tz;
          if (tx > maxX) maxX = tx;
          if (ty > maxY) maxY = ty;
          if (tz > maxZ) maxZ = tz;

          data[offset++] = tx;
          data[offset++] = ty;
          data[offset++] = tz;
          data[offset++] = src[i + 3];
          data[offset++] = src[i + 4];
          data[offset++] = src[i + 5];
          data[offset++] = src[i + 6];
          data[offset++] = src[i + 7];
        }
        continue;
      }

      const sx2 = (m0 * m0 + m1 * m1 + m2 * m2) || 1;
      const sy2 = (m4 * m4 + m5 * m5 + m6 * m6) || 1;
      const sz2 = (m8 * m8 + m9 * m9 + m10 * m10) || 1;
      const unitScale = Math.abs(sx2 - 1) < 1e-4 && Math.abs(sy2 - 1) < 1e-4 && Math.abs(sz2 - 1) < 1e-4;

      const n0 = m0 / sx2, n1 = m1 / sx2, n2 = m2 / sx2;
      const n4 = m4 / sy2, n5 = m5 / sy2, n6 = m6 / sy2;
      const n8 = m8 / sz2, n9 = m9 / sz2, n10 = m10 / sz2;

      for (let i = 0; i < src.length; i += 8) {
        const x = src[i], y = src[i + 1], z = src[i + 2];
        const nx = src[i + 3], ny = src[i + 4], nz = src[i + 5];

        const tx = m0 * x + m4 * y + m8 * z + m12;
        const ty = m1 * x + m5 * y + m9 * z + m13;
        const tz = m2 * x + m6 * y + m10 * z + m14;

        if (tx < minX) minX = tx;
        if (ty < minY) minY = ty;
        if (tz < minZ) minZ = tz;
        if (tx > maxX) maxX = tx;
        if (ty > maxY) maxY = ty;
        if (tz > maxZ) maxZ = tz;

        const vx = n0 * nx + n4 * ny + n8 * nz;
        const vy = n1 * nx + n5 * ny + n9 * nz;
        const vz = n2 * nx + n6 * ny + n10 * nz;

        data[offset++] = tx;
        data[offset++] = ty;
        data[offset++] = tz;
        if (unitScale) {
          data[offset++] = vx;
          data[offset++] = vy;
          data[offset++] = vz;
        } else {
          const len = Math.hypot(vx, vy, vz) || 1;
          data[offset++] = vx / len;
          data[offset++] = vy / len;
          data[offset++] = vz / len;
        }
        data[offset++] = src[i + 6];
        data[offset++] = src[i + 7];
      }
    }

    return {
      material: group.material,
      materialId: group.materialId,
      chunk: group.chunk,
      isWorldSector: group.isWorldSector,
      lod: group.lod,
      data,
      count: offset / 8,
      bounds: { minX, minY, minZ, maxX, maxY, maxZ }
    };
  }

  _finalizeBatches(batches) {
    batches.sort((a, b) => {
      const ta = a.material.transparent ? 1 : 0;
      const tb = b.material.transparent ? 1 : 0;
      if (ta !== tb) return ta - tb;
      return a.materialId - b.materialId;
    });
    return batches;
  }

  _compileStaticBatches(objects, options = {}) {
    const { groups, worldSectors } = this._prepareStaticGroups(objects, options);
    const batches = [];
    let totalBytes = 0;
    for (const group of groups.values()) {
      const batch = this._bakeGroupBatch(group);
      totalBytes += batch.data.byteLength;
      batches.push(batch);
    }
    this._finalizeBatches(batches);
    return { batches, totalBytes, worldSectors };
  }

  _buildBatches(objects) {
    this._lastObjectsRef = objects;
    const compiled = this._compileStaticBatches(objects, { groupByWorldSector: true, defaultChunk: 'world' });
    this.batches = compiled.batches;
    this._boostStats.totalWorldSectors = compiled.worldSectors.size;
    this.stats.totalBatches = this.batches.length;
    this.stats.totalGeometryBytes = compiled.totalBytes;
    if (this._hiddenVillaId) {
      this._rebuildSectorOverridesForVilla(this._hiddenVillaId, objects);
    }
  }

  async buildBatchesAsync(objects, yieldFn = null) {
    this._lastObjectsRef = objects;
    const { groups, worldSectors } = this._prepareStaticGroups(objects, { groupByWorldSector: true, defaultChunk: 'world' });
    if (yieldFn) await yieldFn();

    const batches = [];
    let totalBytes = 0;
    let sliceStart = performance.now();
    for (const group of groups.values()) {
      const batch = this._bakeGroupBatch(group);
      totalBytes += batch.data.byteLength;
      batches.push(batch);
      if (yieldFn && performance.now() - sliceStart >= 12) {
        await yieldFn();
        sliceStart = performance.now();
      }
    }
    this._finalizeBatches(batches);
    this.batches = batches;
    this._boostStats.totalWorldSectors = worldSectors.size;
    this.stats.totalBatches = this.batches.length;
    this.stats.totalGeometryBytes = totalBytes;
    if (this._hiddenVillaId) {
      this._rebuildSectorOverridesForVilla(this._hiddenVillaId, objects);
    }
  }

  _extractFrustum(vp) {
    const planes = this._frustumPlanes;
    const p0 = planes[0], p1 = planes[1], p2 = planes[2], p3 = planes[3], p4 = planes[4], p5 = planes[5];
    p0[0] = vp[3] + vp[0]; p0[1] = vp[7] + vp[4]; p0[2] = vp[11] + vp[8];  p0[3] = vp[15] + vp[12];
    p1[0] = vp[3] - vp[0]; p1[1] = vp[7] - vp[4]; p1[2] = vp[11] - vp[8];  p1[3] = vp[15] - vp[12];
    p2[0] = vp[3] + vp[1]; p2[1] = vp[7] + vp[5]; p2[2] = vp[11] + vp[9];  p2[3] = vp[15] + vp[13];
    p3[0] = vp[3] - vp[1]; p3[1] = vp[7] - vp[5]; p3[2] = vp[11] - vp[9];  p3[3] = vp[15] - vp[13];
    p4[0] = vp[3] + vp[2]; p4[1] = vp[7] + vp[6]; p4[2] = vp[11] + vp[10]; p4[3] = vp[15] + vp[14];
    p5[0] = vp[3] - vp[2]; p5[1] = vp[7] - vp[6]; p5[2] = vp[11] - vp[10]; p5[3] = vp[15] - vp[14];
    for (let i = 0; i < 6; i++) {
      const p = planes[i];
      const len = Math.hypot(p[0], p[1], p[2]) || 1;
      p[0] /= len; p[1] /= len; p[2] /= len; p[3] /= len;
    }
    return planes;
  }

  _isBoxInFrustum(bounds, planes) {
    for (let i = 0; i < 6; i++) {
      const p = planes[i];
      const px = p[0] >= 0 ? bounds.maxX : bounds.minX;
      const py = p[1] >= 0 ? bounds.maxY : bounds.minY;
      const pz = p[2] >= 0 ? bounds.maxZ : bounds.minZ;
      if (p[0] * px + p[1] * py + p[2] * pz + p[3] < 0) return false;
    }
    return true;
  }

  _distanceSqToBox(bounds, cam) {
    const cx = Math.max(bounds.minX, Math.min(cam[0], bounds.maxX));
    const cy = Math.max(bounds.minY, Math.min(cam[1], bounds.maxY));
    const cz = Math.max(bounds.minZ, Math.min(cam[2], bounds.maxZ));
    const dx = cam[0] - cx, dy = cam[1] - cy, dz = cam[2] - cz;
    return dx * dx + dy * dy + dz * dz;
  }

  _buffer(data) {
    if (!this.buffers.has(data)) {
      const b = this.gl.createBuffer();
      this.gl.bindBuffer(this.gl.ARRAY_BUFFER, b);
      this.gl.bufferData(this.gl.ARRAY_BUFFER, data, this.gl.STATIC_DRAW);
      this.buffers.set(data, b);
      this.stats.gpuBufferBytes += data.byteLength;
    }
    this._bufferLastUsed.set(data, this._frameCounter);
    return this.buffers.get(data);
  }

  _evictStaleBuffers(maxFrames = this.boostConfig.evictAfterFrames) {
    if (!this.buffers.size) return 0;
    let evicted = 0;
    const cutoff = this._frameCounter - Math.max(2, maxFrames);
    for (const [data, buffer] of this.buffers) {
      const lastFrame = this._bufferLastUsed.get(data) ?? 0;
      if (lastFrame < cutoff) {
        this.gl.deleteBuffer(buffer);
        this.buffers.delete(data);
        this._bufferLastUsed.delete(data);
        this.stats.gpuBufferBytes = Math.max(0, this.stats.gpuBufferBytes - data.byteLength);
        this._evictedBufferCount++;
        evicted++;
      }
    }
    this.stats.evictedBuffers = this._evictedBufferCount;
    return evicted;
  }

  _isSphereInFrustum(cx, cy, cz, r, planes) {
    for (let i = 0; i < 6; i++) {
      const p = planes[i];
      if (p[0] * cx + p[1] * cy + p[2] * cz + p[3] < -r) return false;
    }
    return true;
  }

  _drawDynamicGroup(group) {
    const gl = this.gl;
    const objs = group.objects;
    let hasVertexColors = false;
    for (let i = 0; i < objs.length; i++) {
      if (objs[i].colors) {
        hasVertexColors = true;
        break;
      }
    }
    const strideFloats = hasVertexColors ? 11 : 8;
    const strideBytes = strideFloats * 4;
    let neededFloats = group.floats;
    if (hasVertexColors) {
      neededFloats = 0;
      for (let i = 0; i < objs.length; i++) {
        neededFloats += (objs[i].geometry.length / 8) * 11;
      }
    }

    if (this._dynamicScratch.length < neededFloats) {
      this._dynamicScratch = new Float32Array(Math.max(neededFloats, this._dynamicScratch.length * 2));
    }
    const data = this._dynamicScratch;
    let offset = 0;
    for (let o = 0; o < objs.length; o++) {
      const object = objs[o];
      const src = object.geometry;
      const cols = object.colors;
      const m = object.model;
      const m0 = m[0], m1 = m[1], m2 = m[2];
      const m4 = m[4], m5 = m[5], m6 = m[6];
      const m8 = m[8], m9 = m[9], m10 = m[10];
      const m12 = m[12], m13 = m[13], m14 = m[14];

      const sx2 = (m0 * m0 + m1 * m1 + m2 * m2) || 1;
      const sy2 = (m4 * m4 + m5 * m5 + m6 * m6) || 1;
      const sz2 = (m8 * m8 + m9 * m9 + m10 * m10) || 1;
      const n0 = m0 / sx2, n1 = m1 / sx2, n2 = m2 / sx2;
      const n4 = m4 / sy2, n5 = m5 / sy2, n6 = m6 / sy2;
      const n8 = m8 / sz2, n9 = m9 / sz2, n10 = m10 / sz2;

      for (let i = 0, vi = 0; i < src.length; i += 8, vi += 3) {
        const x = src[i], y = src[i + 1], z = src[i + 2];
        const nx = src[i + 3], ny = src[i + 4], nz = src[i + 5];
        data[offset++] = m0 * x + m4 * y + m8 * z + m12;
        data[offset++] = m1 * x + m5 * y + m9 * z + m13;
        data[offset++] = m2 * x + m6 * y + m10 * z + m14;
        const vx = n0 * nx + n4 * ny + n8 * nz;
        const vy = n1 * nx + n5 * ny + n9 * nz;
        const vz = n2 * nx + n6 * ny + n10 * nz;
        const len = Math.hypot(vx, vy, vz) || 1;
        data[offset++] = vx / len;
        data[offset++] = vy / len;
        data[offset++] = vz / len;
        data[offset++] = src[i + 6];
        data[offset++] = src[i + 7];
        if (hasVertexColors) {
          if (cols) {
            data[offset++] = cols[vi];
            data[offset++] = cols[vi + 1];
            data[offset++] = cols[vi + 2];
          } else {
            data[offset++] = 1;
            data[offset++] = 1;
            data[offset++] = 1;
          }
        }
      }
    }

    const count = offset / strideFloats;
    if (!count) return 0;
    gl.bindBuffer(gl.ARRAY_BUFFER, this._dynamicVbo);
    gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, offset), gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, strideBytes, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, strideBytes, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, strideBytes, 24);
    if (hasVertexColors) {
      gl.enableVertexAttribArray(3);
      gl.vertexAttribPointer(3, 3, gl.FLOAT, false, strideBytes, 32);
    } else {
      gl.disableVertexAttribArray(3);
      gl.vertexAttrib3f(3, 1.0, 1.0, 1.0);
    }
    this._bindMaterialUniforms(group.material);
    gl.drawArrays(gl.TRIANGLES, 0, count);
    return count / 3;
  }

  _drawDynamicObjects(dynamicObjects, transparentOut = null, planes = null, cameraPos = null) {
    this._dynResult.drawCalls = 0;
    this._dynResult.triangles = 0;
    if (!dynamicObjects || !dynamicObjects.length) return this._dynResult;
    const groups = this._dynGroups;
    groups.clear();
    let poolIdx = 0;
    for (let i = 0; i < dynamicObjects.length; i++) {
      const obj = dynamicObjects[i];
      if (!obj || obj.visible === false || !obj.geometry || !obj.material) continue;
      if (planes && obj.cullGroup) {
        const cg = obj.cullGroup;
        if (!this._isSphereInFrustum(cg.center[0], cg.center[1], cg.center[2], cg.radius, planes)) {
          continue;
        }
        if (cameraPos && obj.maxDistSq) {
          const dx = cameraPos[0] - cg.center[0];
          const dy = cameraPos[1] - cg.center[1];
          const dz = cameraPos[2] - cg.center[2];
          if (dx * dx + dy * dy + dz * dz > obj.maxDistSq) continue;
        }
      }
      let g = groups.get(obj.material);
      if (!g) {
        g = this._dynGroupPool[poolIdx];
        if (!g) {
          g = { material: null, objects: [], floats: 0 };
          this._dynGroupPool[poolIdx] = g;
        }
        poolIdx++;
        g.material = obj.material;
        g.objects.length = 0;
        g.floats = 0;
        groups.set(obj.material, g);
      }
      g.objects.push(obj);
      g.floats += obj.geometry.length;
    }

    let drawCalls = 0;
    let triangles = 0;
    for (const group of groups.values()) {
      if (transparentOut && group.material.transparent) {
        // Defer transparent dynamic/vehicle objects to the alpha-blended pass.
        // Clone references only into a pooled slot so zero heap growth occurs after warmup.
        let tSlot = transparentOut._pool?.[transparentOut.length];
        if (!transparentOut._pool) transparentOut._pool = [];
        if (!tSlot) {
          tSlot = { material: null, objects: [], floats: 0 };
          transparentOut._pool[transparentOut.length] = tSlot;
        }
        tSlot.material = group.material;
        tSlot.objects.length = 0;
        for (let k = 0; k < group.objects.length; k++) {
          tSlot.objects.push(group.objects[k]);
        }
        tSlot.floats = group.floats;
        transparentOut.push(tSlot);
        continue;
      }
      const tris = this._drawDynamicGroup(group);
      if (tris > 0) {
        drawCalls++;
        triangles += tris;
      }
    }
    this._dynResult.drawCalls = drawCalls;
    this._dynResult.triangles = triangles;
    return this._dynResult;
  }

  _drawDebugLines(vp, debugLines) {
    if (!debugLines || !debugLines.length) return;
    const gl = this.gl;
    gl.useProgram(this.lineProgram);
    gl.uniformMatrix4fv(this.lineLocations.vp, false, vp);
    gl.bindBuffer(gl.ARRAY_BUFFER, this._lineVbo);
    gl.bufferData(gl.ARRAY_BUFFER, debugLines, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.disableVertexAttribArray(2);
    gl.disableVertexAttribArray(3);
    gl.drawArrays(gl.LINES, 0, debugLines.length / 6);
  }

  render(objects, vp, _time = 0, cameraPos = [0, 200, 600], dynamicObjects = null, debugLines = null, vehicleObjects = null, worldDynamicObjects = null) {
    const startMs = performance.now();
    this._lastObjectsRef = objects;
    if (!this.batches) this._buildBatches(objects);

    const gl = this.gl;
    const sky = this.lighting.skyColor;
    gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
    gl.clearColor(sky[0], sky[1], sky[2], 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);

    gl.useProgram(this.program);
    this._lastBoundMaterial = null;
    gl.uniformMatrix4fv(this.locations.vp, false, vp);
    gl.uniform1f(this.locations.ambient, this.lighting.ambient);
    gl.uniform1f(this.locations.sun, this.lighting.sun);
    gl.uniform3fv(this.locations.sunDirection, this.lighting.sunDirection);
    gl.uniform3fv(this.locations.sunColor, this.lighting.sunColor);
    gl.uniform3fv(this.locations.skyColor, this.lighting.skyColor);
    gl.uniform3fv(this.locations.fogColor, this.lighting.fogColor);
    gl.uniform1f(this.locations.fogDensity, this.lighting.fogDensity);
    gl.uniform3fv(this.locations.cameraPos, cameraPos);
    if (this.locations.normalCutoff) {
      gl.uniform1f(this.locations.normalCutoff, this.boostConfig.normalCutoff ?? 55.0);
    }
    const hl = this.vehicleHeadlight;
    gl.uniform1f(this.locations.headlightActive, hl.active ? 1.0 : 0.0);
    if (hl.active) {
      gl.uniform3fv(this.locations.headlightPosL, hl.posL);
      gl.uniform3fv(this.locations.headlightPosR, hl.posR);
      gl.uniform3fv(this.locations.headlightDir, hl.dir);
      gl.uniform3fv(this.locations.headlightColor, hl.color);
      gl.uniform1f(this.locations.headlightIntensity, hl.intensity);
      gl.uniform1f(this.locations.headlightRange, hl.range);
      gl.uniform1f(this.locations.headlightCosInner, hl.cosInner);
      gl.uniform1f(this.locations.headlightCosOuter, hl.cosOuter);
    }

    this._frameCounter++;
    const planes = this._extractFrustum(vp);
    const occ = this.interiorOcclusion;
    const occActive = Boolean(occ.enabled);
    const occMinX = occ.minX - occ.exteriorHorizon;
    const occMaxX = occ.maxX + occ.exteriorHorizon;
    const occMinZ = occ.minZ - occ.exteriorHorizon;
    const occMaxZ = occ.maxZ + occ.exteriorHorizon;
    const effectiveMaxDist = occActive
      ? Math.min(this.boostConfig.maxWorldSectorDistance, occ.maxRadius)
      : this.boostConfig.maxWorldSectorDistance;
    const maxSectorDistSq = this.boostConfig.enabled ? effectiveMaxDist * effectiveMaxDist : Infinity;
    const medDist = this.boostConfig.mediumDistance ?? 680;
    const detDist = this.boostConfig.detailDistance ?? 230;
    const mediumDistSq = medDist * medDist;
    const detailDistSq = detDist * detDist;
    const transparent = this._transparentScratch;
    transparent.length = 0;
    const dynTransparent = this._dynTransparentGroups;
    dynTransparent.length = 0;

    let drawCalls = 0;
    let triangles = 0;
    let frustumCulled = 0;
    let lodCulled = 0;
    let occlusionCulled = 0;
    let visibleBatches = 0;
    let visibleWorldBatches = 0;
    let culledWorldBatches = 0;

    const processStaticBatch = (batch, vboOverride = null) => {
      if (!this._isBoxInFrustum(batch.bounds, planes)) {
        frustumCulled++;
        if (batch.isWorldSector) culledWorldBatches++;
        return;
      }
      if (occActive && !batch.isInteriorStatic) {
        const b = batch.bounds;
        const outsideEnvelope = b.maxX < occMinX || b.minX > occMaxX || b.maxZ < occMinZ || b.minZ > occMaxZ;
        if (outsideEnvelope) {
          occlusionCulled++;
          if (batch.isWorldSector) culledWorldBatches++;
          return;
        }
      }
      if (batch.isWorldSector && maxSectorDistSq < Infinity) {
        if (this._distanceSqToBox(batch.bounds, cameraPos) > maxSectorDistSq) {
          lodCulled++;
          culledWorldBatches++;
          return;
        }
      }
      if (!batch.isInteriorStatic) {
        if (batch.lod === 'detail' && this._distanceSqToBox(batch.bounds, cameraPos) > detailDistSq) {
          lodCulled++;
          return;
        }
        if (batch.lod === 'medium' && this._distanceSqToBox(batch.bounds, cameraPos) > mediumDistSq) {
          lodCulled++;
          return;
        }
      }
      visibleBatches++;
      if (batch.isWorldSector) visibleWorldBatches++;
      if (batch.material.transparent) {
        batch._vboOverride = vboOverride;
        transparent.push(batch);
      } else {
        this._draw(batch, vboOverride);
        drawCalls++;
        triangles += batch.count / 3;
      }
    };

    const hasOverrides = this._sectorMaskOverrides.size > 0;
    for (let i = 0; i < this.batches.length; i++) {
      const batch = this.batches[i];
      if (hasOverrides && this._sectorMaskOverrides.has(batch.chunk)) continue;
      processStaticBatch(batch);
    }

    if (hasOverrides) {
      for (const overrideBatches of this._sectorMaskOverrides.values()) {
        for (let i = 0; i < overrideBatches.length; i++) {
          const b = overrideBatches[i];
          processStaticBatch(b, this._sectorOverrideBuffers.get(b.data) ?? null);
        }
      }
    }

    if (this._interiorBatches && this._interiorBatches.length) {
      for (let i = 0; i < this._interiorBatches.length; i++) {
        const b = this._interiorBatches[i];
        processStaticBatch(b, this._interiorBuffers.get(b.data) ?? null);
      }
    }

    if (dynamicObjects && dynamicObjects.length) {
      const dynStats = this._drawDynamicObjects(dynamicObjects, dynTransparent, planes, cameraPos);
      drawCalls += dynStats.drawCalls;
      triangles += dynStats.triangles;
    }

    if (vehicleObjects && vehicleObjects.length) {
      const vehStats = this._drawDynamicObjects(vehicleObjects, dynTransparent, planes, cameraPos);
      drawCalls += vehStats.drawCalls;
      triangles += vehStats.triangles;
    }

    if (worldDynamicObjects && worldDynamicObjects.length) {
      const wDynStats = this._drawDynamicObjects(worldDynamicObjects, dynTransparent, planes, cameraPos);
      drawCalls += wDynStats.drawCalls;
      triangles += wDynStats.triangles;
    }

    if (transparent.length || dynTransparent.length) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      for (let i = 0; i < transparent.length; i++) {
        const tb = transparent[i];
        this._draw(tb, tb._vboOverride ?? null);
        drawCalls++;
        triangles += tb.count / 3;
      }
      for (let i = 0; i < dynTransparent.length; i++) {
        const tris = this._drawDynamicGroup(dynTransparent[i]);
        if (tris > 0) {
          drawCalls++;
          triangles += tris;
        }
      }
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    if (debugLines && debugLines.length) {
      this._drawDebugLines(vp, debugLines);
      this._lastBoundMaterial = null;
    }

    this._evictStaleBuffers(this.boostConfig.evictAfterFrames);

    this._boostStats.visibleWorldSectors = visibleWorldBatches;
    this._boostStats.culledWorldSectors = culledWorldBatches;
    this._boostStats.occlusionCulledBatches = occlusionCulled;
    this.stats.drawCalls = drawCalls;
    this.stats.triangles = Math.round(triangles);
    this.stats.visibleBatches = visibleBatches;
    this.stats.frustumCulledBatches = frustumCulled;
    this.stats.lodCulledBatches = lodCulled;
    this.stats.occlusionCulledBatches = occlusionCulled;
    this.stats.renderMs = Number((performance.now() - startMs).toFixed(2));
  }

  _bindMaterialUniforms(m) {
    if (this._lastBoundMaterial === m) return;
    this._lastBoundMaterial = m;
    const gl = this.gl;
    const l = this.locations;
    gl.uniform3fv(l.color, m.color);
    gl.uniform1f(l.opacity, m.opacity);
    gl.uniform1f(l.roughness, m.roughness);
    gl.uniform1f(l.metalness, m.metalness);
    gl.uniform1f(l.normalScale, m.normalScale ?? 0);
    gl.uniform1f(l.reflectivity, m.reflectivity ?? 0.15);
    gl.uniform1f(l.aoStrength, m.aoStrength ?? 0.35);
    gl.uniform1f(l.variation, m.variation ?? 0.04);
    gl.uniform1f(l.sheen, m.sheen ?? 0);
    gl.uniform3fv(l.sheenColor, m.sheenColor ?? [0, 0, 0]);
    gl.uniform3fv(l.emission, m.emission);
    gl.uniform1f(l.emissionIntensity, m.emissiveIntensity);
    gl.uniform1f(l.emissionMask, m.emissionMask ?? 0);
    gl.uniform1f(l.useTexture, m.texture ? 1 : 0);
    gl.uniform1f(l.useNormalMap, m.normalMap ? 1 : 0);
    if (Array.isArray(m.uvScale) || m.uvScale instanceof Float32Array) {
      gl.uniform2fv(l.uvScale, m.uvScale);
    } else {
      gl.uniform2f(l.uvScale, m.uvScale ?? 1, m.uvScale ?? 1);
    }
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, m.texture ?? this.fallbackTexture);
    gl.uniform1i(l.texture, 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, m.normalMap ?? this.fallbackTexture);
    gl.uniform1i(l.normalMap, 1);
    gl.activeTexture(gl.TEXTURE0);
  }

  _draw(batch, vboOverride = null) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, vboOverride ?? this._buffer(batch.data));
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
    gl.disableVertexAttribArray(3);
    gl.vertexAttrib3f(3, 1.0, 1.0, 1.0);
    this._bindMaterialUniforms(batch.material);
    gl.drawArrays(gl.TRIANGLES, 0, batch.count);
  }

  dispose() {
    this.clearInteriorStaticBatches();
    this._clearSectorOverrides();
    for (const buffer of this.buffers.values()) {
      this.gl.deleteBuffer(buffer);
    }
    if (this._dynamicVbo) this.gl.deleteBuffer(this._dynamicVbo);
    if (this._lineVbo) this.gl.deleteBuffer(this._lineVbo);
    if (this.fallbackTexture) this.gl.deleteTexture(this.fallbackTexture);
    if (this.lineProgram) this.gl.deleteProgram(this.lineProgram);
    this.gl.deleteProgram(this.program);
    this.buffers.clear();
    this._bufferLastUsed.clear();
    this.batches = null;
    this.stats.gpuBufferBytes = 0;
  }
}
