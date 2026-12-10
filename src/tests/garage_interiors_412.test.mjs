import test from 'node:test';
import assert from 'node:assert/strict';
import { Renderer } from '../core/Renderer.js';
import { Math3D } from '../core/Math3D.js';
import { Geometry } from '../core/Geometry.js';
import { MaterialLibrary } from '../core/Material.js';
import { SpatialTransform } from '../core/WorldSpace.js';
import { TalatonaVilaNobre } from '../world/talatona-vila-nobre/TalatonaVilaNobre.js';
import { WorldTests } from '../world/talatona-vila-nobre/WorldTests.js';

function createCountingMockGL() {
  const counts = { createBuffer: 0, deleteBuffer: 0, drawArrays: 0 };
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
    createBuffer: () => {
      counts.createBuffer++;
      return { id: counts.createBuffer };
    },
    bindBuffer: noop,
    bufferData: noop,
    deleteBuffer: () => {
      counts.deleteBuffer++;
    },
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
    uniform1f: noop,
    uniform1i: noop,
    uniform2f: noop,
    uniform2fv: noop,
    uniform3fv: noop,
    drawArrays: () => {
      counts.drawArrays++;
    },
    __counts: counts
  };
  return gl;
}

function makeHeadlessDom(extraIds = []) {
  const prevDoc = globalThis.document;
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

  const elementsById = new Map();
  function makeEl(tagName = 'div', id = null) {
    const classes = new Set();
    const el = {
      tagName: tagName.toUpperCase(),
      id,
      hidden: false,
      children: [],
      style: {},
      attributes: {},
      classList: {
        add: (...cs) => cs.forEach(c => classes.add(c)),
        remove: (...cs) => cs.forEach(c => classes.delete(c)),
        contains: c => classes.has(c)
      },
      setAttribute(k, v) {
        this.attributes[k] = String(v);
      },
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      remove: noop,
      getContext: () => (tagName === 'canvas' ? fakeCtx : null)
    };
    if (id) elementsById.set(id, el);
    return el;
  }

  for (const id of extraIds) makeEl('div', id);

  globalThis.document = {
    createElement: tag => makeEl(tag),
    getElementById: id => elementsById.get(id) ?? null
  };

  return {
    restore: () => {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  };
}

function createFullMockEngine(gl) {
  const renderer = new Renderer(gl);
  return {
    gl,
    objects: [],
    dynamicObjects: [],
    worldDynamicObjects: [],
    vehicleObjects: [],
    geometry: new Geometry(),
    materials: new MaterialLibrary(),
    renderer,
    addObject(o) {
      this.objects.push(o);
      renderer.invalidateBatches();
      return o;
    },
    addObjects(list) {
      for (const o of list) this.objects.push(o);
      renderer.invalidateBatches();
    },
    removeObject(o) {
      const idx = this.objects.indexOf(o);
      if (idx >= 0) this.objects.splice(idx, 1);
      renderer.invalidateBatches();
    },
    addDynamicObject(o) {
      if (!this.dynamicObjects.includes(o)) this.dynamicObjects.push(o);
      return o;
    },
    removeDynamicObject(o) {
      const idx = this.dynamicObjects.indexOf(o);
      if (idx >= 0) this.dynamicObjects.splice(idx, 1);
    },
    addWorldDynamicObject(o) {
      if (!this.worldDynamicObjects.includes(o)) this.worldDynamicObjects.push(o);
      return o;
    },
    removeWorldDynamicObject(o) {
      const idx = this.worldDynamicObjects.indexOf(o);
      if (idx >= 0) this.worldDynamicObjects.splice(idx, 1);
    },
    addVehicleObject(o) {
      if (!this.vehicleObjects.includes(o)) this.vehicleObjects.push(o);
      return o;
    },
    removeVehicleObject(o) {
      const idx = this.vehicleObjects.indexOf(o);
      if (idx >= 0) this.vehicleObjects.splice(idx, 1);
    },
    setInteriorStaticObjects(objs) {
      renderer.setInteriorStaticBatches(objs);
    },
    clearInteriorStaticObjects() {
      renderer.clearInteriorStaticBatches();
    },
    setInteriorOcclusion(cfg) {
      renderer.setInteriorOcclusion(cfg);
    },
    setHiddenVillaForInterior(villaId) {
      renderer.setHiddenVillaForInterior(villaId, this.objects);
    }
  };
}

function lotLocalToWorld(prop, localPt) {
  const tf = new SpatialTransform(
    prop.exteriorRef.lotCenter,
    [0, prop.exteriorRef.rotationY ?? 0, 0]
  );
  return tf.localToWorld(localPt);
}

test('All 412 villas expose Y=0 interiors, distinct archetypes, static VBO batching, animated doors & valid WorldTests', () => {
  const dom = makeHeadlessDom(['game-container']);
  const gl = createCountingMockGL();
  const engine = createFullMockEngine(gl);
  TalatonaVilaNobre.current = null;
  let scene = null;

  try {
    scene = new TalatonaVilaNobre(engine).initialize();

    const worldRes = WorldTests.validateWorld(scene);
    assert.equal(worldRes.ok, true, `WorldTests failures: ${worldRes.failures.join(' | ')}`);

    const props = scene.interiorRegistry.getAllProperties();
    assert.equal(props.length, 412);

    const archetypes = new Set();
    for (const p of props) {
      assert.equal(p.hasInterior, true, `${p.propertyId} missing hasInterior`);
      assert.equal(p.hasGarage, true, `${p.propertyId} missing hasGarage`);
      assert.equal(p.dimensions.stageYOffset, 0.0, `${p.propertyId} must be anchored at Y=0`);
      assert.ok(p.garage?.parkSpot?.length === 3);
      archetypes.add(p.archetypeId);
    }
    assert.ok(archetypes.size >= 5, `Expected 5 distinct archetypes across 412 villas, got ${archetypes.size}`);

    const sampleIds = ['TVN-001', 'TVN-051', 'TVN-120', 'TVN-405', 'TVN-412'];
    for (const pid of sampleIds) {
      const res = scene.interiorLoader.mountInterior(pid, { skipOcclusion: true });
      assert.equal(res.ok, true, `Failed mounting ${pid}: ${res.reason}`);
      assert.equal(res.interior.usesStaticBatches, true);

      const boostStats = engine.renderer.getBoostStats();
      assert.ok(boostStats.interiorStaticBatches >= 1, `${pid} expected static VBO interior batches`);

      const doorIds = new Set(res.interior.doors.map(d => d.id));
      assert.ok(doorIds.has('garage_main_door'));
      assert.ok(doorIds.has('door_garagem_casa'));
      assert.ok(doorIds.has('sliding_patio_jantar'));
      assert.ok(doorIds.has('sliding_patio_cozinha'));
      assert.ok(doorIds.has('sliding_varanda_superior'));

      const sliding = res.interior.doors.find(d => d.id === 'sliding_patio_jantar');
      assert.equal(sliding.kind, 'sliding_glass');
      sliding.setOpen(true);
      for (let f = 0; f < 45; f++) scene.interiorLoader.update(1 / 60);
      assert.ok(sliding.angle > 0.7, `Sliding door should animate smoothly, got angle=${sliding.angle}`);

      const garageDoor = res.interior.garageDoor;
      assert.equal(garageDoor.kind, 'sectional_garage');
      assert.equal(garageDoor.collider.disabled, false);

      scene.interiorLoader.unmountInterior();
      assert.equal(engine.renderer.getBoostStats().interiorStaticBatches, 0);
    }
  } finally {
    scene?.dispose();
    engine.renderer.dispose();
    TalatonaVilaNobre.current = null;
    dom.restore();
  }
});

test('Private garage preserves real LC200 identity, enforces key/single-bay/anti-crush, and isolates GateController', () => {
  const dom = makeHeadlessDom(['game-container']);
  const gl = createCountingMockGL();
  const engine = createFullMockEngine(gl);
  TalatonaVilaNobre.current = null;
  let scene = null;

  try {
    scene = new TalatonaVilaNobre(engine).initialize();
    const pilot = scene.interiorRegistry.getProperty('TVN-051');
    const wrongKey = { category: 'key', propertyId: 'TVN-001', keyCode: scene.interiorRegistry.getProperty('TVN-001').keyCode };
    const rightKey = { category: 'key', propertyId: 'TVN-051', keyCode: pilot.keyCode };

    const gateSnapshotBefore = Array.from(scene.gateController.gates.values())
      .slice(0, 6)
      .map(g => ({ id: g.id, state: g.state, locked: g.locked }));

    // Wrong key cannot open locked TVN-051 sectional garage door
    const denied = scene.garageManager.toggleGarageDoor('TVN-051', {
      userId: 'player_kairo_01',
      keyItems: [wrongKey]
    });
    assert.equal(denied.ok, false);
    assert.equal(denied.reason, 'wrong_property_key');

    // Correct unified key opens TVN-051 sectional garage door and disables static building + garage door colliders
    const opened = scene.garageManager.toggleGarageDoor('TVN-051', {
      userId: 'player_kairo_01',
      keyItems: [rightKey],
      forceOpen: true
    });
    assert.equal(opened.ok, true);
    assert.equal(opened.doorOpen, true);
    assert.equal(opened.garageDoor.collider.disabled, true);
    const v051Col = scene.collisionSystem.staticColliders.find(c => c.id === 'V051_building');
    assert.equal(v051Col.disabled, true);

    // GateController perimeter gates remain completely untouched
    const gateSnapshotAfter = Array.from(scene.gateController.gates.values())
      .slice(0, 6)
      .map(g => ({ id: g.id, state: g.state, locked: g.locked }));
    assert.deepEqual(gateSnapshotAfter, gateSnapshotBefore);

    // Park the real LC200 controller and assert strict object identity + state preservation
    const vc = scene.vehicleManager.getActiveController();
    assert.ok(vc && vc.vehicle);
    const originalVehicleRef = vc.vehicle;
    const originalId = vc.vehicle.id;
    vc.vehicle.powertrain.engine.fuelPct = 47.25;
    vc.vehicle.powertrain.engine.mechanicalHealthPct = 83;

    const parkRes = scene.garageManager.parkVehicleInGarage('TVN-051', vc, {
      userId: 'player_kairo_01',
      keyItems: [rightKey],
      alignToBay: true
    });
    assert.equal(parkRes.ok, true);
    assert.equal(parkRes.vehicle, originalVehicleRef, 'Vehicle instance must NEVER be cloned or duplicated');
    assert.equal(vc.vehicle.id, originalId);
    assert.equal(vc.vehicle.powertrain.engine.fuelPct, 47.25);
    assert.equal(vc.vehicle.powertrain.engine.mechanicalHealthPct, 83);
    assert.equal(vc.vehicle.parkedInGarageId, 'TVN-051');
    assert.deepEqual(pilot.garageState.occupantVehicleIds, [originalId]);

    // Second distinct vehicle is rejected by 1-bay cap
    const secondCar = scene.garageManager.parkVehicleInGarage('TVN-051', { vehicle: { id: 'other_suv_02' } });
    assert.equal(secondCar.ok, false);
    assert.equal(secondCar.reason, 'garage_bay_occupied');

    // Anti-crush guard prevents closing sectional door when player stands in threshold
    const thresholdWorld = lotLocalToWorld(pilot, [9.1, 0.24, -10.9]);
    scene.playerController.teleport(thresholdWorld, 0);
    const blockedClose = scene.garageManager.toggleGarageDoor('TVN-051', {
      forceOpen: false,
      playerController: scene.playerController,
      vehicleController: vc
    });
    assert.equal(blockedClose.ok, false);
    assert.equal(blockedClose.reason, 'garage_door_obstructed');

    // Exiting vehicle from bay clears occupancy while keeping exact same vehicle object & state
    const exitRes = scene.garageManager.exitVehicleFromGarage('TVN-051', vc);
    assert.equal(exitRes.ok, true);
    assert.deepEqual(pilot.garageState.occupantVehicleIds, []);
    assert.equal(vc.vehicle, originalVehicleRef);
    assert.equal(vc.vehicle.parkedInGarageId, null);
    assert.equal(vc.vehicle.powertrain.engine.fuelPct, 47.25);
  } finally {
    scene?.dispose();
    engine.renderer.dispose();
    TalatonaVilaNobre.current = null;
    dom.restore();
  }
});

test('Unified property key unlocks house-garage communicating door, occlusion hides StoreNPC, and exit restores world cleanly', () => {
  const dom = makeHeadlessDom(['game-container']);
  const gl = createCountingMockGL();
  const engine = createFullMockEngine(gl);
  TalatonaVilaNobre.current = null;
  let scene = null;

  try {
    scene = new TalatonaVilaNobre(engine).initialize();
    const pilot = scene.interiorRegistry.getProperty('TVN-051');
    const wrongKey = { category: 'key', propertyId: 'TVN-001', keyCode: scene.interiorRegistry.getProperty('TVN-001').keyCode };
    const rightKey = { category: 'key', propertyId: 'TVN-051', keyCode: pilot.keyCode };

    const mounted = scene.interiorLoader.mountInterior('TVN-051', { skipOcclusion: true });
    assert.equal(mounted.ok, true);
    assert.equal(pilot.locked, true);

    // Communicating door between house & garage requires unified property key when locked
    const commDoorWorld = lotLocalToWorld(pilot, [5.2, 0.24, -5.0]);
    const deniedDoor = scene.interiorLoader.tryToggleNearestDoor(commDoorWorld, 2.5, {
      userId: 'player_kairo_01',
      keyItems: [wrongKey]
    });
    assert.equal(deniedDoor.ok, false);
    assert.equal(deniedDoor.reason, 'wrong_property_key');

    // Same key unlocks property via communicating door (useKeyOnNearestDoor) and opens it
    scene.playerController.teleport(commDoorWorld, 0);
    const unlockViaDoor = scene.propertyDoorManager.useKeyOnNearestDoor(rightKey, scene.playerController, 'player_kairo_01');
    assert.equal(unlockViaDoor.ok, true);
    assert.equal(unlockViaDoor.locked, false);

    const openedComm = scene.interiorLoader.tryToggleNearestDoor(commDoorWorld, 2.5, {
      userId: 'player_kairo_01',
      keyItems: [rightKey]
    });
    assert.equal(openedComm.ok, true);
    assert.equal(openedComm.door.id, 'door_garagem_casa');
    assert.equal(pilot.garageState.communicatingDoorOpen, true);

    // Move player into living room -> GarageManager activates interior occlusion & pauses StoreNPC
    const insideLiving = lotLocalToWorld(pilot, [-5.0, 0.24, 2.0]);
    scene.playerController.teleport(insideLiving, 0);
    scene.update(1 / 60);

    assert.equal(scene.interiorLoader.isOcclusionActive(), true);
    const proj = Math3D.perspective((44 * Math.PI) / 180, 1280 / 720, 0.18, 4600);
    const view = Math3D.lookAt([insideLiving[0], 2.0, insideLiving[2]], [insideLiving[0], 2.0, insideLiving[2] + 5]);
    engine.renderer.render(engine.objects, Math3D.multiply(proj, view), 0, [insideLiving[0], 2.0, insideLiving[2]]);
    assert.ok(engine.renderer.getBoostStats().occlusionCulledBatches >= 1);

    const npcCount = scene.storeManager.npcs.attendants.length;
    assert.ok(npcCount >= 1);
    for (const att of scene.storeManager.npcs.attendants) {
      for (const { dyn } of att.dynEntries) {
        assert.equal(dyn.visible, false);
      }
      if (att.labelEl) assert.equal(att.labelEl.hidden, true);
    }

    // Exiting property restores StoreNPC visibility, static villa collider, and leaves 0 interior colliders
    const exitRes = scene.propertyDoorManager.exitProperty(scene.playerController);
    assert.equal(exitRes.ok, true);
    scene.update(1 / 60);

    assert.equal(scene.interiorLoader.isOcclusionActive(), false);
    assert.deepEqual(scene.collisionSystem.getInteriorCounts(), { colliders: 0, walkables: 0 });
    const v051Col = scene.collisionSystem.staticColliders.find(c => c.id === 'V051_building');
    assert.equal(v051Col.disabled, false);
    for (const att of scene.storeManager.npcs.attendants) {
      for (const { dyn } of att.dynEntries) {
        assert.equal(dyn.visible, true);
      }
    }
  } finally {
    scene?.dispose();
    engine.renderer.dispose();
    TalatonaVilaNobre.current = null;
    dom.restore();
  }
});
