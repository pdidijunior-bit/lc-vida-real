import test from 'node:test';
import assert from 'node:assert/strict';
import { Renderer } from '../core/Renderer.js';
import { Math3D } from '../core/Math3D.js';
import { Geometry } from '../core/Geometry.js';
import { MaterialLibrary } from '../core/Material.js';
import { UltraBoost, ULTRA_BOOST_CONFIG } from '../systems/boost/UltraBoost.js';
import { TalatonaVilaNobre } from '../world/talatona-vila-nobre/TalatonaVilaNobre.js';

function installHeadlessDomStub() {
  if (typeof globalThis.document !== 'undefined') return () => {};
  const noop = () => {};
  const grad = { addColorStop: noop };
  const fakeCtx = new Proxy(
    {
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      font: '12px sans-serif',
      textAlign: 'left',
      textBaseline: 'top',
      globalAlpha: 1,
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      measureText: text => ({ width: (text?.length ?? 0) * 8 })
    },
    {
      get(target, prop) {
        if (prop in target) return target[prop];
        return noop;
      }
    }
  );
  globalThis.document = {
    createElement: tag => (tag === 'canvas' ? { width: 512, height: 512, getContext: () => fakeCtx } : {})
  };
  return () => {
    delete globalThis.document;
  };
}

function createCountingMockGL() {
  const counts = {
    drawArrays: 0,
    uniform3fv: 0,
    uniform1f: 0
  };
  const noop = () => {};
  const gl = {
    VERTEX_SHADER: 0x8b31,
    FRAGMENT_SHADER: 0x8b30,
    COMPILE_STATUS: 0x8b81,
    LINK_STATUS: 0x8b82,
    TEXTURE_2D: 0x0de1,
    TEXTURE0: 0x84c0,
    TEXTURE1: 0x84c1,
    RGBA: 0x1908,
    UNSIGNED_BYTE: 0x1401,
    UNPACK_FLIP_Y_WEBGL: 0x9240,
    TEXTURE_MIN_FILTER: 0x2801,
    TEXTURE_MAG_FILTER: 0x2800,
    TEXTURE_WRAP_S: 0x2802,
    TEXTURE_WRAP_T: 0x2803,
    LINEAR: 0x2601,
    LINEAR_MIPMAP_LINEAR: 0x2703,
    REPEAT: 0x2901,
    NEAREST: 0x2600,
    ARRAY_BUFFER: 0x8892,
    STATIC_DRAW: 0x88e4,
    DYNAMIC_DRAW: 0x88e8,
    COLOR_BUFFER_BIT: 0x4000,
    DEPTH_BUFFER_BIT: 0x0100,
    DEPTH_TEST: 0x0b71,
    CULL_FACE: 0x0b44,
    BACK: 0x0405,
    BLEND: 0x0be2,
    SRC_ALPHA: 0x0302,
    ONE_MINUS_SRC_ALPHA: 0x0303,
    FLOAT: 0x1406,
    TRIANGLES: 0x0004,
    LINES: 0x0001,
    canvas: { width: 1280, height: 720 },
    getExtension: () => null,
    getParameter: () => 1,
    pixelStorei: noop,
    generateMipmap: noop,
    createShader: () => ({}),
    shaderSource: noop,
    compileShader: noop,
    getShaderParameter: () => true,
    getShaderInfoLog: () => '',
    deleteShader: noop,
    createProgram: () => ({}),
    attachShader: noop,
    bindAttribLocation: noop,
    linkProgram: noop,
    getProgramParameter: () => true,
    getProgramInfoLog: () => '',
    deleteProgram: noop,
    getUniformLocation: (_p, name) => name,
    useProgram: noop,
    createTexture: () => ({}),
    bindTexture: noop,
    texImage2D: noop,
    texParameteri: noop,
    activeTexture: noop,
    deleteTexture: noop,
    createBuffer: () => ({}),
    bindBuffer: noop,
    bufferData: noop,
    deleteBuffer: noop,
    viewport: noop,
    clearColor: noop,
    clear: noop,
    enable: noop,
    disable: noop,
    cullFace: noop,
    blendFunc: noop,
    depthMask: noop,
    enableVertexAttribArray: noop,
    disableVertexAttribArray: noop,
    vertexAttribPointer: noop,
    vertexAttrib3f: noop,
    uniformMatrix4fv: noop,
    uniform1f: () => { counts.uniform1f++; },
    uniform1i: noop,
    uniform2f: noop,
    uniform2fv: noop,
    uniform3fv: () => { counts.uniform3fv++; },
    drawArrays: () => { counts.drawArrays++; },
    __counts: counts
  };
  return gl;
}

function makeMaterial(color = [0.7, 0.7, 0.7]) {
  return {
    color,
    opacity: 1,
    roughness: 0.6,
    metalness: 0.1,
    normalScale: 0,
    reflectivity: 0.1,
    aoStrength: 0.3,
    variation: 0.04,
    sheen: 0,
    sheenColor: [0, 0, 0],
    emission: [0, 0, 0],
    emissiveIntensity: 0,
    emissionMask: 0,
    transparent: false,
    uvScale: 1
  };
}

test('LC Ultra Boost partitions static world objects into sectors, culls out-of-frustum sectors, and preserves vertex fidelity', () => {
  const gl = createCountingMockGL();
  const renderer = new Renderer(gl);
  const geom = new Geometry().cube();
  const matA = makeMaterial([0.8, 0.4, 0.2]);
  const matB = makeMaterial([0.2, 0.5, 0.8]);

  const objects = [];
  for (let gx = -1280; gx <= 1280; gx += 320) {
    objects.push({
      geometry: geom,
      material: gx % 640 === 0 ? matA : matB,
      model: Math3D.compose([gx, 1, 0], [0, 0, 0], [4, 2, 4])
    });
  }

  const proj = Math3D.perspective((44 * Math.PI) / 180, 1280 / 720, 0.18, 4600);
  const view = Math3D.lookAt([0, 4, 40], [0, 1, 0]);
  const vp = Math3D.multiply(proj, view);

  renderer.render(objects, vp, 0, [0, 4, 40]);

  const boost = renderer.getBoostStats();
  assert.equal(boost.enabled, true);
  assert.equal(boost.preserveVisualQuality, true);
  assert.equal(boost.totalWorldSectors, 9);
  assert.ok(boost.culledWorldSectors >= 6, `Expected out-of-frustum sectors to cull (culled=${boost.culledWorldSectors})`);
  assert.ok(boost.visibleWorldSectors >= 1 && boost.visibleWorldSectors <= 3);
  assert.equal(renderer.stats.drawCalls, boost.visibleWorldSectors);

  const totalBatchedFloats = renderer.batches.reduce((s, b) => s + b.data.length, 0);
  assert.equal(totalBatchedFloats, objects.length * geom.length);

  renderer.dispose();
});

test('LC Ultra Boost caches material uniforms and optimizes full TalatonaVilaNobre without visual downgrades', () => {
  const gl = createCountingMockGL();
  const renderer = new Renderer(gl);
  const geom = new Geometry().cube();
  const sharedMat = makeMaterial([0.9, 0.9, 0.9]);

  const objects = [
    { geometry: geom, material: sharedMat, model: Math3D.compose([-10, 1, 0], [0, 0, 0], [2, 2, 2]) },
    { geometry: geom, material: sharedMat, model: Math3D.compose([340, 1, 0], [0, 0, 0], [2, 2, 2]) }
  ];
  const proj = Math3D.perspective((60 * Math.PI) / 180, 1280 / 720, 0.18, 4600);
  const view = Math3D.lookAt([160, 40, 600], [160, 0, 0]);
  const vp = Math3D.multiply(proj, view);

  gl.__counts.uniform3fv = 0;
  renderer.render(objects, vp, 0, [160, 40, 600]);
  assert.equal(renderer.stats.drawCalls, 2);
  // Frame uploads 5 lighting/camera vec3 + 3 material vec3 (only once across both batches) = 8
  assert.equal(gl.__counts.uniform3fv, 8);
  renderer.dispose();

  // Full TalatonaVilaNobre world render culling + 120-frame physics/skinning step benchmark
  const cleanupDom = installHeadlessDomStub();
  const worldGl = createCountingMockGL();
  const worldRenderer = new Renderer(worldGl);
  TalatonaVilaNobre.current = null;
  let scene = null;
  try {
    const mockEngine = {
      gl: worldGl,
      objects: [],
      dynamicObjects: [],
      geometry: new Geometry(),
      materials: new MaterialLibrary(),
      renderer: worldRenderer,
      addObject(o) { this.objects.push(o); return o; },
      addDynamicObject(o) { this.dynamicObjects.push(o); return o; },
      removeDynamicObject(o) {
        const idx = this.dynamicObjects.indexOf(o);
        if (idx >= 0) this.dynamicObjects.splice(idx, 1);
      },
      removeObject(o) {
        const idx = this.objects.indexOf(o);
        if (idx >= 0) this.objects.splice(idx, 1);
      }
    };

    scene = new TalatonaVilaNobre(mockEngine).initialize();
    const camProj = Math3D.perspective((44 * Math.PI) / 180, 1280 / 720, 0.18, 4600);
    const camView = Math3D.lookAt([-281.2, 4.5, -195.0], [-281.2, 1.5, -210.0]);
    worldRenderer.render(mockEngine.objects, Math3D.multiply(camProj, camView), 0, [-281.2, 4.5, -195.0], mockEngine.dynamicObjects);

    const diag = scene.getDiagnostics();
    assert.equal(diag.ultraBoost.preserveVisualQuality, true);
    assert.equal(ULTRA_BOOST_CONFIG.preserveVisualQuality, true);
    assert.ok(diag.ultraBoost.totalWorldSectors >= 10, `Expected spatial world sectors >= 10, got ${diag.ultraBoost.totalWorldSectors}`);
    assert.ok(diag.renderStats.frustumCulledBatches > 0, 'Expected off-screen world sectors to be frustum-culled');

    scene.playerController.setCommand({ moveX: 0.2, moveY: 1, sprint: true, jump: false }, 0, false);
    const t0 = performance.now();
    for (let i = 0; i < 120; i++) {
      scene.update(1 / 60);
      scene.playerController.updateVisualInterpolation(1);
      scene.playerRig.updateSkinning();
    }
    const elapsedMs = performance.now() - t0;
    const avgStepMs = elapsedMs / 120;
    assert.ok(avgStepMs < 20, `Headless step time should stay fast under Ultra Boost (got ${avgStepMs.toFixed(2)}ms/step)`);
    assert.equal(UltraBoost.getMetrics(mockEngine, scene).preserveVisualQuality, true);
  } finally {
    scene?.dispose();
    worldRenderer.dispose();
    cleanupDom();
  }
});
