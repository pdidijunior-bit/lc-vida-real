import { Renderer } from './Renderer.js';
import { Geometry } from './Geometry.js';
import { MaterialLibrary } from './Material.js';
import { Math3D } from './Math3D.js';

export class LCEngine {
  constructor(canvas, { maxPixelRatio = 1.5 } = {}) {
    if (!canvas) throw new Error('Canvas #lc-canvas não encontrado.');
    this.canvas = canvas;
    this.gl = canvas.getContext('webgl', {
      antialias: true,
      alpha: false,
      depth: true,
      premultipliedAlpha: false,
      powerPreference: 'high-performance'
    });
    if (!this.gl) throw new Error('WebGL não está disponível neste navegador.');

    this._isSoftwareRenderer = false;
    try {
      const dbg = this.gl.getExtension('WEBGL_debug_renderer_info');
      const rStr = String(
        (dbg ? this.gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : this.gl.getParameter(this.gl.RENDERER)) || ''
      ).toLowerCase();
      if (rStr.includes('swiftshader') || rStr.includes('llvmpipe') || rStr.includes('software') || rStr.includes('basic render')) {
        this._isSoftwareRenderer = true;
      }
    } catch {
      // Ignore extension errors in restricted WebGL contexts
    }

    this.renderer = new Renderer(this.gl);
    this.geometry = new Geometry();
    this.materials = new MaterialLibrary();
    this.objects = [];
    this.dynamicObjects = [];
    this.worldDynamicObjects = [];
    this.vehicleObjects = [];
    this.debugLines = null;
    this.systems = [];
    this.camera = null;
    this.running = false;
    this.state = 'ready';
    this.maxPixelRatio = this._isSoftwareRenderer ? Math.min(maxPixelRatio, 0.85) : maxPixelRatio;
    this.lastTime = 0;
    this._raf = 0;
    this._vpMatrix = new Float32Array(16);
    this._resize = () => this.resize();
    this._contextLost = e => {
      e.preventDefault();
      this.stop();
      this.state = 'context-lost';
    };
    this._contextRestored = () => {
      this.renderer.invalidateBatches();
      this.state = 'ready';
      this.start();
    };
    window.addEventListener('resize', this._resize);
    canvas.addEventListener('webglcontextlost', this._contextLost);
    canvas.addEventListener('webglcontextrestored', this._contextRestored);
    this.resize();
  }

  addObject(object) {
    if (!object?.geometry || !object?.material) {
      throw new TypeError('Objeto exige geometria e material.');
    }
    this.objects.push(object);
    this.renderer.invalidateBatches();
    return object;
  }

  addObjects(objects) {
    for (const object of objects) this.addObject(object);
  }

  removeObject(object) {
    const i = this.objects.indexOf(object);
    if (i < 0) return false;
    this.objects.splice(i, 1);
    this.renderer.invalidateBatches();
    return true;
  }

  addDynamicObject(object) {
    if (!object?.geometry || !object?.material) {
      throw new TypeError('Objeto dinâmico exige geometria e material.');
    }
    if (!this.dynamicObjects.includes(object)) {
      this.dynamicObjects.push(object);
    }
    return object;
  }

  removeDynamicObject(object) {
    const i = this.dynamicObjects.indexOf(object);
    if (i < 0) return false;
    this.dynamicObjects.splice(i, 1);
    return true;
  }

  addVehicleObject(object) {
    if (!object?.geometry || !object?.material) {
      throw new TypeError('Objeto de veículo exige geometria e material.');
    }
    if (!this.vehicleObjects.includes(object)) {
      this.vehicleObjects.push(object);
    }
    return object;
  }

  removeVehicleObject(object) {
    const i = this.vehicleObjects.indexOf(object);
    if (i < 0) return false;
    this.vehicleObjects.splice(i, 1);
    return true;
  }

  addWorldDynamicObject(object) {
    if (!object?.geometry || !object?.material) {
      throw new TypeError('Objeto dinâmico de mundo exige geometria e material.');
    }
    if (!this.worldDynamicObjects.includes(object)) {
      this.worldDynamicObjects.push(object);
    }
    return object;
  }

  removeWorldDynamicObject(object) {
    const i = this.worldDynamicObjects.indexOf(object);
    if (i < 0) return false;
    this.worldDynamicObjects.splice(i, 1);
    return true;
  }

  setDebugLines(lines) {
    this.debugLines = lines && lines.length ? lines : null;
  }

  setInteriorStaticObjects(objects) {
    this.renderer?.setInteriorStaticBatches?.(objects);
  }

  clearInteriorStaticObjects() {
    this.renderer?.clearInteriorStaticBatches?.();
  }

  setInteriorOcclusion(config) {
    this.renderer?.setInteriorOcclusion?.(config);
  }

  setHiddenVillaForInterior(villaId) {
    this.renderer?.setHiddenVillaForInterior?.(villaId, this.objects);
  }

  addSystem(system) {
    if (system && !this.systems.includes(system)) this.systems.push(system);
    return system;
  }

  setCamera(camera) {
    this.camera = camera;
  }

  resize() {
    const cap = this._isSoftwareRenderer ? Math.min(0.85, this.maxPixelRatio) : this.maxPixelRatio;
    const ratio = Math.min(window.devicePixelRatio || 1, cap);
    const w = Math.max(1, Math.floor(this.canvas.clientWidth * ratio));
    const h = Math.max(1, Math.floor(this.canvas.clientHeight * ratio));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
  }

  update(dt, time) {
    for (const system of this.systems) system.update?.(dt, time);
    for (const object of this.objects) object.update?.(dt, time);
  }

  render(time = 0) {
    this.resize();
    const projection = Math3D.perspective(
      (44 * Math.PI) / 180,
      this.canvas.width / Math.max(1, this.canvas.height),
      0.18,
      4600
    );
    const view = this.camera?.viewMatrix() ?? Math3D.lookAt([0, 260, 420], [0, 0, 0]);
    const camPos = this.camera?.position ?? [0, 260, 420];
    this.renderer.render(
      this.objects,
      Math3D.multiplyInto(projection, view, this._vpMatrix),
      time,
      camPos,
      this.dynamicObjects,
      this.debugLines,
      this.vehicleObjects,
      this.worldDynamicObjects
    );
  }

  renderFirstFrame(timeoutMs = 10000) {
    return new Promise((resolve, reject) => {
      if (this.state === 'disposed') {
        reject(new Error('LC Engine já foi encerrado antes do primeiro frame.'));
        return;
      }
      if (this.state === 'context-lost' || this.gl?.isContextLost?.()) {
        reject(new Error('Contexto WebGL perdido antes do primeiro frame.'));
        return;
      }
      let settled = false;
      let rafId = 0;
      let fallbackTimer = 0;
      let timeoutTimer = 0;
      const cleanup = () => {
        if (rafId) cancelAnimationFrame(rafId);
        if (fallbackTimer) clearTimeout(fallbackTimer);
        if (timeoutTimer) clearTimeout(timeoutTimer);
      };
      const attemptRender = () => {
        if (settled) return;
        settled = true;
        cleanup();
        try {
          this.render(0);
          this.gl.flush?.();
          resolve();
        } catch (error) {
          reject(error);
        }
      };
      rafId = requestAnimationFrame(attemptRender);
      // Fallback if rAF is throttled in a background iframe/tab
      fallbackTimer = setTimeout(attemptRender, 16);
      timeoutTimer = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error('Tempo limite excedido ao renderizar o primeiro frame WebGL.'));
      }, timeoutMs);
    });
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.state = 'running';
    this._raf = requestAnimationFrame(t => this._frame(t));
  }

  stop() {
    this.running = false;
    this.state = 'stopped';
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  _frame(timestamp) {
    if (!this.running) return;
    const dt = this.lastTime ? Math.min((timestamp - this.lastTime) / 1000, 0.05) : 0;
    this.lastTime = timestamp;
    try {
      this.update(dt, timestamp / 1000);
      this.render(timestamp / 1000);
    } catch (error) {
      this.stop();
      this.state = 'error';
      console.error('[LC Engine] Falha durante atualização/renderização.', error);
      throw error;
    }
    this._raf = requestAnimationFrame(t => this._frame(t));
  }

  dispose() {
    this.stop();
    window.removeEventListener('resize', this._resize);
    this.canvas.removeEventListener('webglcontextlost', this._contextLost);
    this.canvas.removeEventListener('webglcontextrestored', this._contextRestored);
    this.renderer.clearInteriorStaticBatches?.();
    this.renderer.dispose();
    this.objects.length = 0;
    this.dynamicObjects.length = 0;
    this.worldDynamicObjects.length = 0;
    this.vehicleObjects.length = 0;
    this.debugLines = null;
    this.systems.length = 0;
    this.state = 'disposed';
  }
}
