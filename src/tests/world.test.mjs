import test from 'node:test';
import assert from 'node:assert/strict';

import { TalatonaVilaNobre } from '../world/talatona-vila-nobre/TalatonaVilaNobre.js';
import { WorldTests } from '../world/talatona-vila-nobre/WorldTests.js';
import { PlayerCamera, CAMERA_MODES } from '../systems/camera/PlayerCamera.js';
import { Geometry } from '../core/Geometry.js';
import { MaterialLibrary } from '../core/Material.js';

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

function createHeadlessGl() {
  const base = {
    TEXTURE_2D: 0x0de1,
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
    getExtension: () => null,
    getParameter: () => 1,
    createTexture: () => ({})
  };
  const noop = () => {};
  return new Proxy(base, {
    get(target, prop) {
      if (prop in target) return target[prop];
      return noop;
    }
  });
}

function createHeadlessEngine() {
  const objects = [];
  const dynamicObjects = [];
  const camera = new PlayerCamera({ mode: CAMERA_MODES.THIRD_PERSON });
  return {
    gl: createHeadlessGl(),
    camera,
    objects,
    dynamicObjects,
    renderer: {
      stats: { drawCalls: 0, triangles: 0 },
      invalidateBatches() {},
      setLighting() {}
    },
    geometry: new Geometry(),
    materials: new MaterialLibrary(),
    addObject(obj) {
      objects.push(obj);
      return obj;
    },
    addObjects(list) {
      for (const o of list) objects.push(o);
    },
    removeObject(obj) {
      const idx = objects.indexOf(obj);
      if (idx >= 0) objects.splice(idx, 1);
    },
    addDynamicObject(obj) {
      if (!dynamicObjects.includes(obj)) dynamicObjects.push(obj);
      return obj;
    },
    removeDynamicObject(obj) {
      const idx = dynamicObjects.indexOf(obj);
      if (idx >= 0) dynamicObjects.splice(idx, 1);
    }
  };
}

test('TalatonaVilaNobre initializes with CAIRO 3D player rig, passes WorldTests, and supports live customization', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createHeadlessEngine();
  const scene = new TalatonaVilaNobre(engine).initialize();

  try {
    const result = WorldTests.validateWorld(scene);
    assert.equal(result.ok, true, `WorldTests failures: ${result.failures.join(' | ')}`);

    assert.equal(scene.characterManager.activeRig.variant, 'male');
    assert.equal(engine.camera.eyeHeight1P, 1.66);

    // Switch gender & customize hair/skin in live world
    const femaleState = scene.customization.setGender('female');
    assert.equal(femaleState.gender, 'female');
    assert.equal(femaleState.name, 'Maya');
    assert.equal(scene.playerController.config.capsuleHeight, 1.69);
    assert.equal(engine.camera.eyeHeight1P, 1.584);
    assert.equal(engine.dynamicObjects.length, 14);

    scene.customization.setSkinTone('castanho_quente');
    scene.customization.setHairColor('loiro_dourado');
    scene.customization.setHairStyle('afroVolumosoF');
    const updated = scene.customization.getState();
    assert.equal(updated.skinTone, 'castanho_quente');
    assert.equal(updated.hairColor, 'loiro_dourado');
    assert.equal(updated.hairStyle, 'afroVolumosoF');

    scene.update(1 / 60);
    // Phase G: Daytime lock verification across large simulated time delta
    scene.lighting.update(1200);
    assert.equal(scene.lighting.state.cycleMode, 'DISABLED');
    assert.equal(scene.lighting.state.daylight, 1);
    assert.equal(scene.lighting.state.night, 0);
  } finally {
    scene.dispose();
    cleanupDom();
  }

  assert.equal(TalatonaVilaNobre.current, null);
});
