import test from 'node:test';
import assert from 'node:assert/strict';
import { Renderer } from '../core/Renderer.js';
import { Math3D } from '../core/Math3D.js';
import { Geometry } from '../core/Geometry.js';
import { MaterialLibrary } from '../core/Material.js';
import { TalatonaVilaNobre } from '../world/talatona-vila-nobre/TalatonaVilaNobre.js';
import { InteriorRegistry, PILOT_PROPERTY_ID } from '../world/interiors/InteriorRegistry.js';
import { DEFAULT_INTERIOR_CUSTOMIZATION } from '../world/interiors/shared/CustomizationPresets.js';
import { PropertyDoorManager } from '../systems/security/PropertyDoorManager.js';
import { VehicleSecurityStore } from '../server/VehicleSecurityStore.js';
import { InventoryHUD } from '../systems/ui/InventoryHUD.js';

function createCountingMockGL() {
  const counts = {
    createBuffer: 0,
    deleteBuffer: 0,
    drawArrays: 0
  };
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
    __counts: counts,
    __fakeCtx: fakeCtx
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
    const listeners = new Map();
    const el = {
      tagName: tagName.toUpperCase(),
      id,
      hidden: false,
      disabled: false,
      draggable: false,
      textContent: '',
      title: '',
      value: '',
      type: 'button',
      children: [],
      dataset: {},
      style: {},
      attributes: {},
      get className() {
        return [...classes].join(' ');
      },
      set className(val) {
        classes.clear();
        for (const c of String(val || '').split(/\s+/).filter(Boolean)) classes.add(c);
      },
      classList: {
        add: (...cs) => cs.forEach(c => classes.add(c)),
        remove: (...cs) => cs.forEach(c => classes.delete(c)),
        toggle: (c, force) => {
          const on = typeof force === 'boolean' ? force : !classes.has(c);
          if (on) classes.add(c);
          else classes.delete(c);
          return on;
        },
        contains: c => classes.has(c)
      },
      setAttribute(k, v) {
        this.attributes[k] = String(v);
      },
      getAttribute(k) {
        return this.attributes[k] ?? null;
      },
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      append(...nodes) {
        for (const n of nodes) this.children.push(n);
      },
      replaceChildren(...nodes) {
        this.children.length = 0;
        for (const n of nodes) this.children.push(n);
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        const arr = listeners.get(type);
        if (!arr) return;
        const idx = arr.indexOf(fn);
        if (idx >= 0) arr.splice(idx, 1);
      },
      dispatchEvent(evt) {
        const e = {
          type: evt.type,
          target: evt.target ?? el,
          currentTarget: el,
          stopPropagation: noop,
          preventDefault: noop,
          ...evt
        };
        for (const fn of listeners.get(e.type) ?? []) {
          fn(e);
        }
      },
      click() {
        if (this.disabled) return;
        this.dispatchEvent({ type: 'click', target: this });
      },
      querySelectorAll(sel) {
        const out = [];
        const walk = node => {
          for (const ch of node.children ?? []) {
            if (sel === 'button' && ch.tagName === 'BUTTON') out.push(ch);
            else if (sel.startsWith('.') && ch.classList?.contains(sel.slice(1))) out.push(ch);
            walk(ch);
          }
        };
        walk(el);
        return out;
      },
      getContext: () => (tagName === 'canvas' ? fakeCtx : null)
    };
    if (id) elementsById.set(id, el);
    return el;
  }

  for (const id of extraIds) {
    makeEl(id.startsWith('btn-') ? 'button' : 'div', id);
  }

  globalThis.document = {
    pointerLockElement: null,
    exitPointerLock: noop,
    createElement: tag => makeEl(tag),
    getElementById: id => elementsById.get(id) ?? null
  };

  return {
    elementsById,
    restore: () => {
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  };
}

function createMockWorldEngine(gl) {
  const renderer = new Renderer(gl);
  return {
    gl,
    objects: [],
    dynamicObjects: [],
    worldDynamicObjects: [],
    geometry: new Geometry(),
    materials: new MaterialLibrary(),
    renderer,
    addObject(o) {
      this.objects.push(o);
      return o;
    },
    addDynamicObject(o) {
      this.dynamicObjects.push(o);
      return o;
    },
    addWorldDynamicObject(o) {
      this.worldDynamicObjects.push(o);
      return o;
    },
    removeDynamicObject(o) {
      const idx = this.dynamicObjects.indexOf(o);
      if (idx >= 0) this.dynamicObjects.splice(idx, 1);
    },
    removeWorldDynamicObject(o) {
      const idx = this.worldDynamicObjects.indexOf(o);
      if (idx >= 0) this.worldDynamicObjects.splice(idx, 1);
    },
    removeObject(o) {
      const idx = this.objects.indexOf(o);
      if (idx >= 0) this.objects.splice(idx, 1);
    }
  };
}

test('Pilot TVN-051: 1:1 registry for all 412 villas, sealed 2-story architecture, walkable staircase & clean unload', () => {
  const dom = makeHeadlessDom();
  const gl = createCountingMockGL();
  const engine = createMockWorldEngine(gl);
  TalatonaVilaNobre.current = null;
  let scene = null;

  try {
    scene = new TalatonaVilaNobre(engine).initialize();

    // 1. Registry 1:1 mapping for all 412 exterior residences with full interior + garage support
    const stats = scene.interiorRegistry.getStats();
    assert.equal(stats.totalProperties, 412);
    assert.equal(stats.builtInteriors, 412);
    assert.equal(stats.pilotPropertyId, PILOT_PROPERTY_ID);

    const pilot = scene.interiorRegistry.getProperty('TVN-051');
    assert.ok(pilot);
    assert.equal(pilot.villaId, 'V051');
    assert.equal(pilot.lotId, 'L051');
    assert.equal(pilot.blockId, 'Q03');
    assert.equal(pilot.hasInterior, true);
    assert.equal(pilot.hasGarage, true);
    assert.equal(pilot.dimensions.stageYOffset, 0.0);
    assert.equal(pilot.isPilot, true);

    const v001 = scene.interiorRegistry.getProperty('TVN-001');
    assert.equal(v001.villaId, 'V001');
    assert.equal(v001.hasInterior, true);
    assert.equal(v001.hasGarage, true);

    // 2. Mount TVN-051 directly via PropertyDoorManager with matching key
    const baseWorldDynamicCount = engine.worldDynamicObjects.length;
    const ownerKey = { category: 'key', propertyId: 'TVN-051', keyCode: pilot.keyCode };
    const enterRes = scene.propertyDoorManager.enterProperty('TVN-051', scene.playerController, 'player_kairo_01', [ownerKey]);
    assert.equal(enterRes.ok, true);
    assert.equal(enterRes.action, 'entered');
    assert.equal(scene.interiorLoader.isLoaded('TVN-051'), true);

    const loadStats = scene.interiorLoader.getLoadedStats();
    assert.ok(loadStats.objectCount >= 80, `Expected rich 2-story interior mesh count >= 80, got ${loadStats.objectCount}`);
    assert.ok(loadStats.roomCount >= 18, `Expected >= 18 distinct rooms, got ${loadStats.roomCount}`);
    assert.ok(loadStats.interiorColliders >= 40);
    assert.ok(loadStats.interiorWalkables >= 8);
    assert.equal(engine.worldDynamicObjects.length, baseWorldDynamicCount + loadStats.objectCount);

    // Verify 8 prepared unfurnished furniture anchors exist on FurnitureSlotSystem
    const anchors = enterRes.interior.furnitureSystem.getAll();
    assert.equal(anchors.length, 8);

    // 3. Capsule containment test: ground & upper perimeter walls block escaping out of bounds
    const builderTf = {
      toWorld: ([lx, ly, lz]) => {
        const rotY = pilot.exteriorRef.rotationY ?? 0;
        const c = Math.cos(rotY);
        const s = Math.sin(rotY);
        const [cx, , cz] = pilot.exteriorRef.lotCenter;
        return [cx + lx * c + lz * s, ly, cz - lx * s + lz * c];
      }
    };
    const gY = 0.24;
    const uY = 4.74;
    const capsule = { radius: 0.34, height: 1.78 };

    // Push player against left panoramic wall at local x = -15.2 moving outward at 9.2 m/s over 30 frames (60Hz)
    let curPos = builderTf.toWorld([-15.2, gY + 0.89, 0]);
    const dirOut = builderTf.toWorld([-16.2, gY + 0.89, 0]);
    const dxOut = dirOut[0] - curPos[0];
    const dzOut = dirOut[2] - curPos[2];
    const lenOut = Math.hypot(dxOut, dzOut) || 1;
    const velWall = [(dxOut / lenOut) * 9.2, 0, (dzOut / lenOut) * 9.2];
    for (let step = 0; step < 30; step++) {
      const res = scene.collisionSystem.resolveCapsuleWorld(curPos, [...velWall], capsule, 1 / 60, { wasGrounded: true });
      curPos = res.position;
    }
    // Ensure capsule stays strictly inside perimeter wall boundary even after 0.5s of sprinting into the glass
    const localAfterX = (() => {
      const rotY = pilot.exteriorRef.rotationY ?? 0;
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      const dx = curPos[0] - pilot.exteriorRef.lotCenter[0];
      const dz = curPos[2] - pilot.exteriorRef.lotCenter[2];
      return dx * c - dz * s;
    })();
    assert.ok(localAfterX > -15.7, `Capsule leaked past perimeter wall: localX=${localAfterX.toFixed(3)}`);

    // 4. Continuous L-shaped staircase ascent (0.24 -> 2.49 -> 4.74) & descent + rear terrace & upper balcony walkability
    const stairHeightsAsc = [];
    let curY = gY;
    for (let x = -1.6; x <= 3.6; x += 0.52) {
      const pt = builderTf.toWorld([x, curY, -2.25]);
      const info = scene.collisionSystem.getGroundInfo(pt[0], curY, pt[2], 0.45);
      curY = info.height;
      stairHeightsAsc.push(curY);
    }
    const midPt = builderTf.toWorld([4.6, curY, -1.0]);
    curY = scene.collisionSystem.getGroundInfo(midPt[0], curY, midPt[2], 0.45).height;
    assert.ok(Math.abs(curY - 2.49) < 0.08, `Expected mid landing at 2.49m, got ${curY}`);

    for (let x = 3.6; x >= -1.6; x -= 0.52) {
      const pt = builderTf.toWorld([x, curY, 0.35]);
      const info = scene.collisionSystem.getGroundInfo(pt[0], curY, pt[2], 0.45);
      curY = info.height;
      stairHeightsAsc.push(curY);
    }
    assert.ok(Math.abs(curY - uY) < 0.08, `Expected upper floor arrival at 4.74m, got ${curY}`);

    // Descend back down to ground floor smoothly
    for (let x = -1.6; x <= 3.6; x += 0.52) {
      const pt = builderTf.toWorld([x, curY, 0.35]);
      curY = scene.collisionSystem.getGroundInfo(pt[0], curY, pt[2], 0.45).height;
    }
    curY = scene.collisionSystem.getGroundInfo(midPt[0], curY, midPt[2], 0.45).height;
    for (let x = 3.6; x >= -1.6; x -= 0.52) {
      const pt = builderTf.toWorld([x, curY, -2.25]);
      curY = scene.collisionSystem.getGroundInfo(pt[0], curY, pt[2], 0.45).height;
    }
    assert.ok(Math.abs(curY - gY) < 0.08, `Expected smooth descent back to ground floor 0.24m, got ${curY}`);

    // Rear terrace & upper balcony walkable checks
    const terracePt = builderTf.toWorld([-5.0, gY, 17.0]);
    const terraceInfo = scene.collisionSystem.getGroundInfo(terracePt[0], gY, terracePt[2], 0.36);
    assert.equal(terraceInfo.surfaceType, 'interior_terrace');
    assert.ok(Math.abs(terraceInfo.height - gY) < 0.02);

    const balconyPt = builderTf.toWorld([-4.0, uY, -12.0]);
    const balconyInfo = scene.collisionSystem.getGroundInfo(balconyPt[0], uY, balconyPt[2], 0.36);
    assert.equal(balconyInfo.surfaceType, 'interior_terrace');
    assert.ok(Math.abs(balconyInfo.height - uY) < 0.02);

    // 5. Exit restores 100% of dynamic objects, clears 100% of interior colliders/walkables, and teleports to exitStand
    const exitRes = scene.propertyDoorManager.exitProperty(scene.playerController);
    assert.equal(exitRes.ok, true);
    assert.equal(exitRes.action, 'exited');
    assert.equal(scene.interiorLoader.isLoaded(), false);
    assert.equal(engine.worldDynamicObjects.length, baseWorldDynamicCount);
    assert.deepEqual(scene.collisionSystem.getInteriorCounts(), { colliders: 0, walkables: 0 });

    const footAfterExit = scene.playerController.getFootPosition();
    assert.ok(Math.hypot(footAfterExit[0] - pilot.doorway.exitStand[0], footAfterExit[2] - pilot.doorway.exitStand[2]) < 0.05);
  } finally {
    scene?.dispose();
    engine.renderer.dispose();
    TalatonaVilaNobre.current = null;
    dom.restore();
  }
});

test('Property-scoped keys, server authorization, and owner/guest permissions strictly enforce access control', () => {
  const store = new VehicleSecurityStore();
  const snap0 = store.getSnapshot();
  const k51 = snap0.player.quickPockets.slots[2].item;
  assert.ok(k51 && k51.propertyId === 'TVN-051');

  // 1. Server store enforces property-scoped keys & guest customization limits
  const unlock51 = store.togglePropertyLock({
    playerId: 'player_kairo_01',
    propertyId: 'TVN-051',
    keyInstanceId: k51.instanceId,
    distanceM: 1.5
  });
  assert.equal(unlock51.ok, true);
  assert.equal(unlock51.locked, false);

  // Key for TVN-051 must NEVER unlock TVN-001
  const crossUnlock = store.togglePropertyLock({
    playerId: 'player_kairo_01',
    propertyId: 'TVN-001',
    keyInstanceId: k51.instanceId,
    distanceM: 1.5
  });
  assert.equal(crossUnlock.ok, false);
  assert.equal(crossUnlock.reason, 'wrong_property_key');

  // Register another player holding TVN-001 key -> denied on TVN-051
  store.registerPlayer({
    id: 'player_maya_02',
    name: 'Maya',
    mainInventory: {
      maxWeightKg: 100,
      maxSlots: 20,
      items: [store.createItem('key_villa_tvn_001', 1)]
    },
    quickPockets: {
      slotCount: 5,
      slots: [0, 1, 2, 3, 4].map(index => ({ index, item: null, locked: false }))
    }
  });
  const mayaSnap = store.getSnapshot('player_maya_02');
  const mayaKey001 = mayaSnap.player.mainInventory.items[0];

  const mayaTry051 = store.togglePropertyLock({
    playerId: 'player_maya_02',
    propertyId: 'TVN-051',
    keyInstanceId: mayaKey001.instanceId,
    distanceM: 1.2
  });
  assert.equal(mayaTry051.ok, false);
  assert.equal(mayaTry051.reason, 'wrong_property_key');

  // Maya cannot customize TVN-051 unless explicitly granted 'customize'
  const mayaCustDenied = store.updatePropertyCustomization({
    playerId: 'player_maya_02',
    propertyId: 'TVN-051',
    customization: { wallColorHex: '#343a44' }
  });
  assert.equal(mayaCustDenied.ok, false);
  assert.equal(mayaCustDenied.reason, 'unauthorized_customization');

  // Grant Maya enter-only guest permission -> can enter unlocked TVN-051 on registry, still denied customization
  const reg = new InteriorRegistry([
    { id: 1, villaId: 'V001', lotId: 'L001', block: 'Q01', cx: 0, cz: 0, rotationY: 0 },
    { id: 51, villaId: 'V051', lotId: 'L051', block: 'Q03', cx: 100, cz: 100, rotationY: Math.PI }
  ]);
  reg.pilotPropertyId = 'TVN-051';
  reg.registerAll([
    { id: 1, villaId: 'V001', lotId: 'L001', block: 'Q01', cx: 0, cz: 0, rotationY: 0 },
    { id: 51, villaId: 'V051', lotId: 'L051', block: 'Q03', cx: 100, cz: 100, rotationY: Math.PI }
  ]);

  assert.equal(reg.canEnter('TVN-051', 'player_maya_02', []).ok, false);
  assert.equal(reg.canEnter('TVN-051', 'player_kairo_01', [mayaKey001]).ok, false); // TVN-001 key fails on locked TVN-051

  reg.addGuest('TVN-051', 'player_kairo_01', 'player_maya_02', {
    name: 'Maya',
    permissions: ['enter', 'door_toggle']
  });
  assert.equal(reg.hasAccess('TVN-051', 'player_maya_02', 'enter'), true);
  assert.equal(reg.canCustomize('TVN-051', 'player_maya_02'), false);

  // Unlock TVN-051 with valid key and confirm Maya can enter, then upgrade Maya to customize
  const k51Local = { category: 'key', propertyId: 'TVN-051', keyCode: reg.getProperty('TVN-051').keyCode };
  assert.equal(reg.toggleLock('TVN-051', { userId: 'player_kairo_01', keyItem: k51Local }).locked, false);
  assert.equal(reg.canEnter('TVN-051', 'player_maya_02', []).ok, true);

  reg.addGuest('TVN-051', 'player_kairo_01', 'player_maya_02', {
    name: 'Maya',
    permissions: ['enter', 'door_toggle', 'customize']
  });
  assert.equal(reg.canCustomize('TVN-051', 'player_maya_02'), true);
});

test('InventoryHUD enforces strict click-to-select without auto-consuming and executes explicit actions cleanly', async () => {
  const dom = makeHeadlessDom([
    'btn-inventory',
    'hud-quick-pockets',
    'hud-quick-item-bar',
    'hud-qib-name',
    'hud-qib-meta',
    'btn-qib-equip',
    'btn-qib-use',
    'btn-qib-inspect',
    'btn-qib-discard',
    'btn-qib-close',
    'inventory-modal',
    'btn-inventory-close',
    'inv-balance-vl',
    'inv-category-tabs',
    'inv-main-weight',
    'inv-main-weight-bar',
    'inv-main-list',
    'inv-modal-pockets',
    'inv-inspector',
    'hud-toast'
  ]);

  try {
    const store = new VehicleSecurityStore();
    const listeners = new Set();
    let useCalls = 0;
    let propertyKeyUseCalls = 0;
    let vehicleLockCalls = 0;

    const fakeSession = {
      playerId: 'player_kairo_01',
      snapshot: store.getSnapshot(),
      onChange(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      canOpenTrunkInventory: () => ({ ok: false, reason: 'not_near_rear_trunk' }),
      getVehicleProximityInfo: () => ({ nearVehicle: false }),
      async useItem(payload) {
        useCalls++;
        const res = store.useItem({ playerId: 'player_kairo_01', ...payload });
        if (res.snapshot) {
          this.snapshot = res.snapshot;
          listeners.forEach(fn => fn(this.snapshot));
        }
        return res;
      },
      async togglePocketLock(slotIndex) {
        const res = store.togglePocketLock({ playerId: 'player_kairo_01', slotIndex });
        if (res.snapshot) {
          this.snapshot = res.snapshot;
          listeners.forEach(fn => fn(this.snapshot));
        }
        return res;
      }
    };

    const hud = new InventoryHUD(fakeSession, null, {
      onLockToggleRequest: async () => {
        vehicleLockCalls++;
      },
      onPropertyKeyUse: async () => {
        propertyKeyUseCalls++;
      }
    });
    hud.render();

    const quickStrip = dom.elementsById.get('hud-quick-pockets');
    const pocketButtons = quickStrip.querySelectorAll('button').filter(b => b.classList.contains('pocket-slot-body'));
    assert.equal(pocketButtons.length, 5);

    // 1. Clicking slot 1 (medkit) MUST ONLY select it and show the Quick Item Bar — ZERO consumption!
    pocketButtons[1].click();
    assert.equal(useCalls, 0);
    assert.equal(propertyKeyUseCalls, 0);
    assert.equal(vehicleLockCalls, 0);
    assert.equal(dom.elementsById.get('hud-quick-item-bar').hidden, false);
    assert.equal(hud._selectedItem?.slotIndex, 1);

    // 2. Explicit Equip & Inspect update states cleanly without consuming
    dom.elementsById.get('btn-qib-equip').click();
    assert.ok(hud._equippedInstanceId);
    assert.equal(useCalls, 0);

    dom.elementsById.get('btn-qib-inspect').click();
    assert.ok(hud._inspectedInstanceId);
    assert.equal(useCalls, 0);

    // 3. Clicking slot 2 (key_villa_tvn_051) selects it without triggering lock toggle
    pocketButtons[2].click();
    assert.equal(propertyKeyUseCalls, 0);
    assert.equal(hud._selectedItem?.slotIndex, 2);

    // 4. Clicking explicit "Usar na Fechadura" button triggers onPropertyKeyUse once
    await dom.elementsById.get('btn-qib-use').click();
    assert.equal(propertyKeyUseCalls, 1);
    assert.equal(useCalls, 0);

    hud.dispose();
  } finally {
    dom.restore();
  }
});

test('Per-property interior customization updates live materials, persists on remount, and isolates other properties', () => {
  const dom = makeHeadlessDom();
  const gl = createCountingMockGL();
  const engine = createMockWorldEngine(gl);
  TalatonaVilaNobre.current = null;
  let scene = null;

  try {
    scene = new TalatonaVilaNobre(engine).initialize();
    const pilot = scene.interiorRegistry.getProperty('TVN-051');
    const other = scene.interiorRegistry.getProperty('TVN-001');
    const otherInitialWallHex = other.customization.wallColorHex;
    const otherInitialFloorId = other.customization.floorGroundId;
    const ownerKey = { category: 'key', propertyId: 'TVN-051', keyCode: pilot.keyCode };

    const entered = scene.propertyDoorManager.enterProperty('TVN-051', scene.playerController, 'player_kairo_01', [ownerKey]);
    assert.equal(entered.ok, true);

    const custRes = scene.interiorRegistry.setCustomization('TVN-051', 'player_kairo_01', {
      wallFinishId: 'antracite_nobre',
      wallColorHex: '#2c363f',
      floorGroundId: 'porcelanato_antracite',
      trimFinishId: 'inox_polido'
    });
    assert.equal(custRes.ok, true);
    scene.interiorLoader.applyLiveCustomization('TVN-051', custRes.customization);

    const mats = entered.interior.interiorMaterials;
    assert.ok(Math.abs(mats.wall.color[0] - 0x2c / 255) < 0.01);
    assert.ok(Math.abs(mats.floorGround.roughness - 0.26) < 0.01);
    assert.ok(Math.abs(mats.trim.metalness - 0.88) < 0.01);

    // Unmount and remount -> custom finishes persist in TVN-051 while TVN-001 stays untouched
    scene.propertyDoorManager.exitProperty(scene.playerController);
    const reEntered = scene.propertyDoorManager.enterProperty('TVN-051', scene.playerController, 'player_kairo_01', [ownerKey]);
    assert.equal(reEntered.ok, true);
    assert.equal(reEntered.interior.record.customization.wallColorHex, '#2c363f');
    assert.equal(reEntered.interior.record.customization.floorGroundId, 'porcelanato_antracite');
    assert.equal(other.customization.wallColorHex, otherInitialWallHex);
    assert.equal(other.customization.floorGroundId, otherInitialFloorId);
  } finally {
    scene?.dispose();
    engine.renderer.dispose();
    TalatonaVilaNobre.current = null;
    dom.restore();
  }
});

test('Progressive world rendering culls distant sectors before GPU upload and evicts stale GPU VBOs', () => {
  const gl = createCountingMockGL();
  const renderer = new Renderer(gl);
  renderer.configureBoost({
    enabled: true,
    sectorSize: 320,
    maxWorldSectorDistance: 450,
    evictAfterFrames: 4
  });

  const geom = new Geometry().cube();
  const mat = {
    color: [0.8, 0.8, 0.8],
    opacity: 1,
    roughness: 0.6,
    metalness: 0.1,
    normalScale: 0,
    reflectivity: 0.1,
    aoStrength: 0.2,
    variation: 0.02,
    sheen: 0,
    sheenColor: [0, 0, 0],
    emission: [0, 0, 0],
    emissiveIntensity: 0,
    emissionMask: 0,
    transparent: false,
    uvScale: 1
  };

  const objects = [
    { geometry: geom, material: mat, model: Math3D.compose([0, 1, 0], [0, 0, 0], [4, 2, 4]) },
    { geometry: geom, material: mat, model: Math3D.compose([960, 1, 0], [0, 0, 0], [4, 2, 4]) }
  ];

  const proj = Math3D.perspective((60 * Math.PI) / 180, 1280 / 720, 0.18, 4600);
  const viewOrigin = Math3D.lookAt([0, 6, 40], [0, 1, 0]);
  renderer.render(objects, Math3D.multiply(proj, viewOrigin), 0, [0, 6, 40]);

  let stats = renderer.getBoostStats();
  assert.equal(stats.totalWorldSectors, 2);
  assert.equal(stats.visibleWorldSectors, 1);
  assert.equal(stats.culledWorldSectors, 1);
  assert.equal(stats.activeGpuBuffers, 1); // Far sector NEVER uploaded to GPU yet

  // Move camera to x = 960 and advance 6 frames -> sector [960, 0] streams in and [0, 0] is evicted via deleteBuffer
  const viewFar = Math3D.lookAt([960, 6, 40], [960, 1, 0]);
  const vpFar = Math3D.multiply(proj, viewFar);
  for (let i = 0; i < 6; i++) {
    renderer.render(objects, vpFar, 0, [960, 6, 40]);
  }

  stats = renderer.getBoostStats();
  assert.equal(stats.visibleWorldSectors, 1);
  assert.equal(stats.activeGpuBuffers, 1);
  assert.ok(stats.evictedBuffers >= 1, `Expected stale sector GPU buffer eviction, got ${stats.evictedBuffers}`);
  assert.ok(gl.__counts.deleteBuffer >= 1);

  renderer.dispose();
});
