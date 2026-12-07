import test from 'node:test';
import assert from 'node:assert/strict';

import { PhysicsWorld } from '../systems/physics/PhysicsWorld.js';
import { CollisionSystem } from '../systems/collision/CollisionSystem.js';
import { CharacterController } from '../systems/movement/CharacterController.js';
import { CharacterManager } from '../characters/loader/CharacterManager.js';
import { CairoLCEngineAdapter } from '../integration/cairoLCEngineAdapter.js';
import { AnimationControllerAdapter } from '../integration/animationControllerAdapter.js';

test('PhysicsWorld gravity, jump, landing, and wall AABB collision resolve cleanly', () => {
  const collision = new CollisionSystem();
  collision.addWalkableSurface('floor', -20, 20, -20, 20, 0, { surfaceType: 'sidewalk' });
  collision.addStaticAABB('wall', [-6, 0, 3], [6, 3, 4], { category: 'wall' });

  const physics = new PhysicsWorld(collision);
  const manager = new CharacterManager(null);
  const rig = new CairoLCEngineAdapter(null, manager);
  const anim = new AnimationControllerAdapter(rig);
  const controller = new CharacterController(rig, anim, {
    spawnPosition: [0, 0.25, 0],
    spawnYaw: 0
  });
  physics.addController(controller);

  // Settle onto walkable surface under gravity
  for (let i = 0; i < 30; i++) physics.step(physics.fixedDt);
  assert.equal(controller.grounded, true);
  assert.ok(Math.abs(controller.getFootPosition()[1]) < 0.05);

  // Trigger jump
  controller.setCommand({ moveX: 0, moveY: 0, jump: true, sprint: false }, 0, false);
  physics.step(physics.fixedDt);
  assert.equal(controller.grounded, false);
  assert.ok(controller.body.velocity[1] > 3.5);

  let apexY = 0;
  controller.setCommand({ moveX: 0, moveY: 0, jump: false, sprint: false }, 0, false);
  for (let i = 0; i < 90; i++) {
    physics.step(physics.fixedDt);
    apexY = Math.max(apexY, controller.getFootPosition()[1]);
  }
  assert.ok(apexY > 0.9, `Expected jump apex > 0.9m, got ${apexY}`);
  assert.equal(controller.grounded, true);

  // Verify switching to female capsule height (1.69m) preserves grounded foot height
  const footBefore = controller.getFootPosition()[1];
  controller.setCapsuleHeight(1.69);
  const footAfter = controller.getFootPosition()[1];
  assert.ok(Math.abs(footAfter - footBefore) < 1e-5);

  // Move toward solid wall at z = +3..-4 (camera yaw Math.PI looks along +Z so moveY=1 goes +Z)
  controller.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: true }, Math.PI, false);
  for (let i = 0; i < 120; i++) {
    physics.step(physics.fixedDt);
  }
  const footZ = controller.getFootPosition()[2];
  assert.ok(footZ <= 3 - controller.config.capsuleRadius + 0.08, `Controller penetrated wall at z=3: footZ=${footZ}`);

  // Diagonal sliding along wall without snagging or trapping
  controller.teleport([0, 0, 2.3], 0);
  controller.setCommand({ moveX: 0.75, moveY: 0.75, jump: false, sprint: false }, Math.PI, false);
  for (let i = 0; i < 60; i++) physics.step(physics.fixedDt);
  const slidePos = controller.getFootPosition();
  assert.ok(Math.abs(slidePos[0]) > 0.8, `Expected smooth diagonal wall slide along X, got x=${slidePos[0]}`);
  assert.ok(slidePos[2] <= 3 - controller.config.capsuleRadius + 0.08);

  manager.dispose();
});

test('Phase B: TalatonaVilaNobre registers solid colliders for hydrants, traffic signals, streetlights, cabinets, signage, and facility props with zero duplicates', () => {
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
    { get: (t, p) => (p in t ? t[p] : noop) }
  );
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: tag => (tag === 'canvas' ? { width: 512, height: 512, getContext: () => fakeCtx } : {})
  };
  const fakeGl = new Proxy(
    {
      TEXTURE_2D: 0x0de1, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401, UNPACK_FLIP_Y_WEBGL: 0x9240,
      TEXTURE_MIN_FILTER: 0x2801, TEXTURE_MAG_FILTER: 0x2800, TEXTURE_WRAP_S: 0x2802, TEXTURE_WRAP_T: 0x2803,
      LINEAR: 0x2601, LINEAR_MIPMAP_LINEAR: 0x2703, REPEAT: 0x2901,
      getExtension: () => null, getParameter: () => 1, createTexture: () => ({})
    },
    { get: (t, p) => (p in t ? t[p] : noop) }
  );

  // Lazy dynamic imports for Node test isolation
  return Promise.all([
    import('../world/talatona-vila-nobre/TalatonaVilaNobre.js'),
    import('../systems/camera/PlayerCamera.js'),
    import('../core/Geometry.js'),
    import('../core/Material.js')
  ]).then(([{ TalatonaVilaNobre }, { PlayerCamera, CAMERA_MODES }, { Geometry }, { MaterialLibrary }]) => {
    const engine = {
      gl: fakeGl,
      camera: new PlayerCamera({ mode: CAMERA_MODES.THIRD_PERSON }),
      objects: [],
      dynamicObjects: [],
      renderer: { stats: { drawCalls: 0, triangles: 0 }, invalidateBatches() {}, setLighting() {} },
      geometry: new Geometry(),
      materials: new MaterialLibrary(),
      addObject(o) { this.objects.push(o); return o; },
      addObjects(l) { this.objects.push(...l); },
      removeObject() {},
      addDynamicObject(o) { this.dynamicObjects.push(o); return o; },
      removeDynamicObject() {}
    };

    const scene = new TalatonaVilaNobre(engine).initialize();
    try {
      const cs = scene.collisionSystem;
      const pw = scene.physicsWorld;
      const ctrl = scene.playerController;
      const ids = cs.staticColliders.map(c => c.id);
      assert.equal(new Set(ids).size, ids.length, 'Expected zero duplicate static collider IDs');

      const byCat = cat => cs.staticColliders.filter(c => c.category === cat);
      assert.ok(byCat('hydrant').length >= 90, 'Expected fire hydrant colliders');
      assert.ok(byCat('streetlight').length >= 250, 'Expected streetlight + parking pole colliders');
      assert.ok(byCat('signal').length >= 80, 'Expected signal base + mast colliders');
      assert.ok(byCat('utility').length >= 10, 'Expected utility cabinet colliders');
      assert.ok(byCat('signage').length >= 430, 'Expected house marker & block sign colliders');
      assert.ok(byCat('bench').length >= 10, 'Expected bench colliders');
      assert.ok(byCat('planter').length >= 15, 'Expected planter colliders');

      // Test physical collision against a real fire hydrant (sprint directly into it)
      const hy = scene.infrastructure.hydrantList[0];
      ctrl.teleport([hy.x, 0.14, hy.z - 2.2], 0);
      ctrl.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: true }, Math.PI, false);
      for (let i = 0; i < 60; i++) pw.step(pw.fixedDt);
      const dHydrant = Math.hypot(ctrl.getFootPosition()[0] - hy.x, ctrl.getFootPosition()[2] - hy.z);
      assert.ok(dHydrant >= ctrl.config.capsuleRadius + hy.radius - 0.05, `Player clipped hydrant: dist=${dHydrant}`);

      // Test physical collision against a traffic signal base
      const sig = scene.traffic.signals[0];
      ctrl.teleport([sig.x - 2.2, 0.14, sig.z], Math.PI / 2);
      ctrl.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: true }, -Math.PI / 2, false);
      for (let i = 0; i < 60; i++) pw.step(pw.fixedDt);
      const dSig = Math.hypot(ctrl.getFootPosition()[0] - sig.x, ctrl.getFootPosition()[2] - sig.z);
      assert.ok(dSig >= ctrl.config.capsuleRadius + 0.36, `Player clipped signal base: dist=${dSig}`);

      // Test physical collision against a utility cabinet
      const cab = scene.infrastructure.cabinetList[0];
      ctrl.teleport([cab.x, 0.14, cab.z - 2.2], 0);
      ctrl.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: true }, Math.PI, false);
      for (let i = 0; i < 60; i++) pw.step(pw.fixedDt);
      assert.ok(ctrl.getFootPosition()[2] <= cab.z - cab.halfD - ctrl.config.capsuleRadius + 0.06, 'Player clipped utility cabinet');

      // Test physical collision against a block information sign
      const bs = scene.signage.blockSigns[0];
      assert.ok(cs.staticColliders.some(c => c.id === bs.id), 'Expected block sign collider in CollisionSystem');
    } finally {
      scene.dispose();
      if (prevDoc === undefined) delete globalThis.document;
      else globalThis.document = prevDoc;
    }
  });
});

test('Phase C: DoorBuilder applies offsets at rotationY=0 and government facilities support walking stairs, ramps, and plinths', async () => {
  const { DoorBuilder } = await import('../world/talatona-vila-nobre/architecture/DoorBuilder.js');
  const { TalatonaVilaNobre } = await import('../world/talatona-vila-nobre/TalatonaVilaNobre.js');
  const { PlayerCamera, CAMERA_MODES } = await import('../systems/camera/PlayerCamera.js');
  const { Geometry } = await import('../core/Geometry.js');
  const { MaterialLibrary } = await import('../core/Material.js');
  const { SpatialTransform } = await import('../core/WorldSpace.js');

  // 1. Verify DoorBuilder._emitRotated never collapses offsets when rotationY === 0
  const emitted = [];
  const mockHost = { box(center, size) { emitted.push({ center, size }); } };
  DoorBuilder._emitRotated(mockHost, 'Doors', [10, 0.9, -18], [1.2, 2.4, 0.1], {}, 0, { _offset: [2.5, 1.3, -0.05] });
  assert.equal(emitted.length, 1);
  assert.deepEqual(emitted[0].center, [12.5, 2.2, -18.05], 'DoorBuilder._emitRotated must apply _offset at rotationY=0');

  // 2. Boot world scene and test AdministrationBuilding stairs, ramp, podium, and TrafficPoliceHQ
  const noop = () => {};
  const grad = { addColorStop: noop };
  const fakeCtx = new Proxy(
    {
      fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '12px sans-serif',
      textAlign: 'left', textBaseline: 'top', globalAlpha: 1,
      createLinearGradient: () => grad, createRadialGradient: () => grad,
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      getImageData: (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      measureText: text => ({ width: (text?.length ?? 0) * 8 })
    },
    { get: (t, p) => (p in t ? t[p] : noop) }
  );
  const prevDoc = globalThis.document;
  globalThis.document = {
    createElement: tag => (tag === 'canvas' ? { width: 512, height: 512, getContext: () => fakeCtx } : {})
  };
  const fakeGl = new Proxy(
    {
      TEXTURE_2D: 0x0de1, RGBA: 0x1908, UNSIGNED_BYTE: 0x1401, UNPACK_FLIP_Y_WEBGL: 0x9240,
      TEXTURE_MIN_FILTER: 0x2801, TEXTURE_MAG_FILTER: 0x2800, TEXTURE_WRAP_S: 0x2802, TEXTURE_WRAP_T: 0x2803,
      LINEAR: 0x2601, LINEAR_MIPMAP_LINEAR: 0x2703, REPEAT: 0x2901,
      getExtension: () => null, getParameter: () => 1, createTexture: () => ({})
    },
    { get: (t, p) => (p in t ? t[p] : noop) }
  );

  const engine = {
    gl: fakeGl,
    camera: new PlayerCamera({ mode: CAMERA_MODES.THIRD_PERSON }),
    objects: [],
    dynamicObjects: [],
    renderer: { stats: { drawCalls: 0, triangles: 0 }, invalidateBatches() {}, setLighting() {} },
    geometry: new Geometry(),
    materials: new MaterialLibrary(),
    addObject(o) { this.objects.push(o); return o; },
    addObjects(l) { this.objects.push(...l); },
    removeObject() {},
    addDynamicObject(o) { this.dynamicObjects.push(o); return o; },
    removeDynamicObject() {}
  };

  const scene = new TalatonaVilaNobre(engine).initialize();
  try {
    const cs = scene.collisionSystem;
    const pw = scene.physicsWorld;
    const ctrl = scene.playerController;

    const admin = scene.facilities.find(f => f.type === 'government_facility');
    assert.ok(admin, 'Expected AdministrationBuilding facility');
    assert.ok((admin.walkableSurfaces?.length ?? 0) >= 6, 'Expected walkable plinth + stairs + ramps on AdministrationBuilding');

    const adminTf = new SpatialTransform([admin.position.x, 0, admin.position.z], [0, admin.rotationY ?? 0, 0]);
    const podiumSpot = adminTf.localToWorld([0, 0, -20.0]);
    const adminInfo = cs.getGroundInfo(podiumSpot[0], 0.92, podiumSpot[2], 0.36);
    assert.ok(Math.abs(adminInfo.height - 0.90) < 0.03, `Expected 0.90m AdministrationBuilding podium, got ${adminInfo.height}`);

    // Walk player up AdministrationBuilding accessibility ramp (local [-20, -30] -> [-20, -20])
    const rampBottom = adminTf.localToWorld([-20, 0, -30.5]);
    const rampTop = adminTf.localToWorld([-20, 0, -19.5]);
    const dx = rampTop[0] - rampBottom[0];
    const dz = rampTop[2] - rampBottom[2];
    const rampInfoLow = cs.getGroundInfo(rampBottom[0] + dx * 0.2, 0.25, rampBottom[2] + dz * 0.2, 0.36);
    const rampInfoMid = cs.getGroundInfo(rampBottom[0] + dx * 0.5, 0.55, rampBottom[2] + dz * 0.5, 0.36);
    const rampInfoHigh = cs.getGroundInfo(rampBottom[0] + dx * 0.85, 0.90, rampBottom[2] + dz * 0.85, 0.36);
    assert.ok(rampInfoLow.height < rampInfoMid.height && rampInfoMid.height < rampInfoHigh.height,
      `Expected smooth ramp slope ascent: low=${rampInfoLow.height}, mid=${rampInfoMid.height}, high=${rampInfoHigh.height}`);

    // Walk player up AdministrationBuilding stairs physically via controller
    const stairStart = adminTf.localToWorld([0, 0, -30.5]);
    const stairDirWorld = [Math.sin(admin.rotationY ?? 0), 0, Math.cos(admin.rotationY ?? 0)];
    const camYaw = Math.atan2(-stairDirWorld[0], -stairDirWorld[2]);
    ctrl.teleport([stairStart[0], 0.08, stairStart[2]], 0);
    ctrl.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: false }, camYaw, false);
    for (let i = 0; i < 160; i++) pw.step(pw.fixedDt);
    assert.ok(ctrl.getFootPosition()[1] >= 0.85, `Expected player to ascend Administration stairs onto 0.90m podium, got footY=${ctrl.getFootPosition()[1]}`);

    // Verify TrafficPoliceHQ plinth and walkable inspection bay
    const police = scene.facilities.find(f => f.type === 'law_enforcement_facility');
    assert.ok(police, 'Expected TrafficPoliceHQ facility');
    const policeTf = new SpatialTransform([police.position.x, 0, police.position.z], [0, police.rotationY ?? 0, 0]);
    const policePodium = policeTf.localToWorld([-157, 0, -18]);
    const policeGround = cs.getGroundInfo(policePodium[0], 0.60, policePodium[2], 0.36);
    assert.ok(Math.abs(policeGround.height - 0.56) < 0.03, `Expected 0.56m TrafficPoliceHQ podium, got ${policeGround.height}`);

    // Verify zero duplicate static collider IDs across all Phase C additions
    const ids = cs.staticColliders.map(c => c.id);
    assert.equal(new Set(ids).size, ids.length, 'Expected zero duplicate static collider IDs after Phase C');
  } finally {
    scene.dispose();
    if (prevDoc === undefined) delete globalThis.document;
    else globalThis.document = prevDoc;
  }
});

test('Phase D: Running locomotion achieves tuned 9.2 m/s speed with synced Sprint animation cadence and crisp braking', () => {
  const collision = new CollisionSystem();
  collision.addWalkableSurface('track', -200, 200, -200, 200, 0, { surfaceType: 'asphalt' });
  collision.addStaticAABB('end_wall', [-5, 0, 50], [5, 4, 52], { category: 'wall' });

  const physics = new PhysicsWorld(collision);
  const manager = new CharacterManager(null);
  const rig = new CairoLCEngineAdapter(null, manager);
  const anim = new AnimationControllerAdapter(rig);
  const controller = new CharacterController(rig, anim, {
    spawnPosition: [0, 0, 0],
    spawnYaw: 0
  });
  physics.addController(controller);

  // 1. Walk speed check
  controller.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: false }, Math.PI, false);
  for (let i = 0; i < 60; i++) physics.step(physics.fixedDt);
  const walkSpeed = Math.hypot(controller.body.velocity[0], controller.body.velocity[2]);
  assert.ok(walkSpeed > 3.5 && walkSpeed <= 3.9, `Expected walk speed ~3.8 m/s, got ${walkSpeed}`);

  // 2. Sprint acceleration, 9.2 m/s top speed, SPRINT state & matched timeScale
  controller.teleport([0, 0, 0], 0);
  controller.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: true }, Math.PI, false);
  for (let i = 0; i < 90; i++) physics.step(physics.fixedDt);
  const sprintSpeed = Math.hypot(controller.body.velocity[0], controller.body.velocity[2]);
  assert.ok(sprintSpeed > 8.8 && sprintSpeed <= 9.3, `Expected sprint speed ~9.2 m/s, got ${sprintSpeed}`);
  assert.equal(controller.state, 'sprint');
  assert.equal(anim.animator.activeName, 'Sprint');
  assert.ok(anim.animator.activeSpeed >= 0.92 && anim.animator.activeSpeed <= 1.08,
    `Expected stride cadence timeScale ~1.0 at full sprint, got ${anim.animator.activeSpeed}`);

  // 3. Long-distance run displacement & collision stop at z = 50 wall
  for (let i = 0; i < 400; i++) physics.step(physics.fixedDt);
  assert.ok(controller.getFootPosition()[2] <= 50 - controller.config.capsuleRadius + 0.08,
    `Sprint penetrated wall at z=50: z=${controller.getFootPosition()[2]}`);

  // 4. Crisp braking back to IDLE
  controller.teleport([0, 0, 0], 0);
  controller.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: true }, Math.PI, false);
  for (let i = 0; i < 60; i++) physics.step(physics.fixedDt);
  controller.setCommand({ moveX: 0, moveY: 0, jump: false, sprint: false }, Math.PI, false);
  for (let i = 0; i < 45; i++) physics.step(physics.fixedDt);
  assert.equal(controller.state, 'idle');

  // 5. Fatigue lock disables sprint speed smoothly
  controller.setSprintAllowed(false);
  controller.setCommand({ moveX: 0, moveY: 1, jump: false, sprint: true }, Math.PI, false);
  for (let i = 0; i < 60; i++) physics.step(physics.fixedDt);
  const fatiguedSpeed = Math.hypot(controller.body.velocity[0], controller.body.velocity[2]);
  assert.ok(fatiguedSpeed <= controller.config.walkSpeed + 0.1, `Expected sprint lock to cap speed at walkSpeed, got ${fatiguedSpeed}`);

  manager.dispose();
});



