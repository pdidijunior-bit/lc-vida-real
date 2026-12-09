import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { LC200_SPEC } from '../lc-vehicles/vehicles/land-cruiser-200/spec/LC200Spec.js';
import { LandCruiser200 } from '../lc-vehicles/vehicles/land-cruiser-200/LandCruiser200.js';
import { VehicleController } from '../lc-vehicles/controllers/VehicleController.js';
import { VEHICLE_DRIVE_MODES } from '../lc-vehicles/vehicles/land-cruiser-200/VehicleModes.js';
import { VEHICLE_CAMERA_MODES } from '../lc-vehicles/controllers/VehicleCameraRig.js';
import { CollisionSystem } from '../systems/collision/CollisionSystem.js';
import { WorldSpace } from '../core/WorldSpace.js';
import { Geometry } from '../core/Geometry.js';
import { MaterialLibrary } from '../core/Material.js';
import { PlayerCamera, CAMERA_MODES } from '../systems/camera/PlayerCamera.js';
import { TalatonaVilaNobre } from '../world/talatona-vila-nobre/TalatonaVilaNobre.js';
import { STORE_ITEMS, getStoreCatalogForFacility } from '../systems/commerce/StoreCatalog.js';
import { StoreDoors, DOOR_STATES } from '../systems/commerce/StoreDoors.js';
import { PropertySecurity, PROPERTY_SECURITY_STATES } from '../systems/security/PropertySecurity.js';
import { GateController, GATE_STATES } from '../systems/security/GateController.js';
import { VehicleSecurityStore } from '../server/VehicleSecurityStore.js';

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

function createMockEngine() {
  const objects = [];
  const dynamicObjects = [];
  const worldDynamicObjects = [];
  const vehicleObjects = [];
  const camera = new PlayerCamera({ mode: CAMERA_MODES.THIRD_PERSON });
  return {
    gl: createHeadlessGl(),
    camera,
    objects,
    dynamicObjects,
    worldDynamicObjects,
    vehicleObjects,
    renderer: {
      stats: { drawCalls: 0, triangles: 0 },
      invalidateBatches() {},
      setLighting() {}
    },
    geometry: new Geometry(),
    materials: new MaterialLibrary(),
    addObject(obj) {
      objects.push(obj);
    },
    addDynamicObject(obj) {
      dynamicObjects.push(obj);
    },
    removeDynamicObject(obj) {
      const idx = dynamicObjects.indexOf(obj);
      if (idx >= 0) dynamicObjects.splice(idx, 1);
    },
    addWorldDynamicObject(obj) {
      worldDynamicObjects.push(obj);
    },
    removeWorldDynamicObject(obj) {
      const idx = worldDynamicObjects.indexOf(obj);
      if (idx >= 0) worldDynamicObjects.splice(idx, 1);
    },
    addVehicleObject(obj) {
      vehicleObjects.push(obj);
    },
    removeVehicleObject(obj) {
      const idx = vehicleObjects.indexOf(obj);
      if (idx >= 0) vehicleObjects.splice(idx, 1);
    }
  };
}

function makeVehicleFixture(startPos = [0, 0, 0]) {
  const engine = createMockEngine();
  const collisionSystem = new CollisionSystem(new WorldSpace());
  collisionSystem.addWalkableSurface('road', -120, 120, -120, 120, 0, { surfaceType: 'road' });
  const vehicle = new LandCruiser200(engine);
  vehicle.attachToEngine(engine);
  const controller = new VehicleController(vehicle, {
    collisionSystem,
    spawnPosition: startPos,
    spawnYaw: 0
  });
  return { engine, collisionSystem, vehicle, physics: controller.physics, controller };
}

test('Módulo 1 & 2: HUD state isolation on foot, 4 driving modes (500 km/h Sport+, SUV lift), manual M shifts, 5 cameras & curb climb', () => {
  const cleanup = installHeadlessDomStub();
  try {
    const { physics, controller, collisionSystem, vehicle } = makeVehicleFixture([0, 0, 0]);

    // 1. ON_FOOT blocks driving inputs & engine ignition shortcuts
    assert.equal(controller.getOccupancyState(), 'ON_FOOT');
    controller.handleCommand({ throttle: 1, moveY: 1, toggleIgnition: true, shiftUp: true });
    assert.equal(vehicle.powertrain.engine.state, 'off');
    assert.equal(physics.controls.active, false);

    // 2. Seat driver -> IN_VEHICLE
    controller.characterAdapter.state = 'seated';
    controller.setSecurityState({ locked: false, authorized: true });
    assert.equal(controller.getOccupancyState(), 'IN_VEHICLE');
    vehicle.powertrain.engine.state = 'running';
    vehicle.powertrain.engine.rpm = 850;
    vehicle.powertrain.brakes.setParkingBrake(false);

    // 3. Driving Modes: Sport-, Comfort, Sport+ (500 km/h), SUV (+8.5cm lift)
    assert.equal(controller.setDrivingMode('Sport+')?.id, 'Sport+');
    assert.equal(controller.getTelemetry().topSpeedCapKmh, 500);
    assert.equal(VEHICLE_DRIVE_MODES['Sport-'].topSpeedCapKmh, 240);
    assert.equal(VEHICLE_DRIVE_MODES.Comfort.topSpeedCapKmh, 280);

    controller.setDrivingMode('SUV');
    const restOffset = physics.suspension.rideHeightOffset;
    assert.ok(restOffset > 0.08, `SUV lift expected > 0.08m, got ${restOffset}`);

    // 4. Physical 6-speed H-pattern manual gearbox: clutch required, N -> 1 -> 2 -> 3 -> 2 -> R
    assert.equal(controller.getTelemetry().gearLabel, 'N');
    assert.equal(controller.setGearMode('1', 0.0), false, 'Shifting without clutch must be blocked');
    assert.equal(controller.setGearMode('1', 1.0), true, 'Shifting into 1st with clutch must succeed');
    assert.equal(controller.getTelemetry().gearLabel, '1');
    assert.equal(controller.shiftUp(1.0), true);
    assert.equal(controller.getTelemetry().gearLabel, '2');
    assert.equal(controller.shiftUp(1.0), true);
    assert.equal(controller.getTelemetry().gearLabel, '3');
    assert.equal(controller.shiftDown(1.0), true);
    assert.equal(controller.getTelemetry().gearLabel, '2');

    // 5. 5 Camera Modes
    const seenModes = new Set([controller.cameraRig.cameraMode]);
    for (let i = 0; i < 4; i++) {
      seenModes.add(controller.cycleCameraMode());
    }
    assert.equal(seenModes.size, VEHICLE_CAMERA_MODES.length);

    // 6. Curb climb test: raised sidewalk 0.15m ahead along +Z
    collisionSystem.addWalkableSurface('sidewalk_ahead', -10, 10, 5, 110, 0.15, { surfaceType: 'sidewalk' });
    collisionSystem.addStaticAABB('sidewalk_curb_box', [-10, 0, 5], [10, 0.15, 110]);
    controller.setDrivingMode('Comfort');
    controller.setGearMode('1', 1.0);
    for (let i = 0; i < 240; i++) {
      controller.handleCommand({ throttle: 0.85, brake: 0, clutch: 0, steerAxis: 0, moveX: 0, moveY: 0.85 });
      physics.fixedPreStep(1 / 60, [0, -9.81, 0]);
      physics.fixedMoveAndCollide(1 / 60, collisionSystem);
    }
    assert.ok(physics.state.position[2] > 6.0, `Vehicle should climb smoothly onto sidewalk, Z=${physics.state.position[2]}`);
    assert.ok(physics.state.position[1] >= 0.12, `Vehicle elevation should rest on 0.15m curb, Y=${physics.state.position[1]}`);
  } finally {
    cleanup();
  }
});

test('Módulo 3: All 10 commercial stores, supermarkets, bar & snack-bars are walkable with sliding doors, colliders, NPCs and VL catalog', () => {
  const cleanup = installHeadlessDomStub();
  let scene = null;
  try {
    const engine = createMockEngine();
    scene = new TalatonaVilaNobre(engine).initialize();
    const expectedIds = [
      'store_tech',
      'store_furniture',
      'store_apparel',
      'store_convenience',
      'supermarket_kwanza',
      'supermarket_supermais',
      'supermarket_novacompra',
      'bar_miradouro',
      'snackbar_urbano',
      'snackbar_palmeira'
    ];

    for (const id of expectedIds) {
      const f = scene.getFacility(id);
      assert.ok(f, `Facility missing: ${id}`);
      assert.equal(f.interactiveStore, true, `${id} should be interactiveStore`);
      assert.ok(f.dynamicDoorSpecs?.length >= 1, `${id} missing dynamicDoorSpecs`);
      assert.ok(f.npcAttendantSpec, `${id} missing npcAttendantSpec`);
    }

    assert.equal(scene.storeManager.doors.doors.length >= 10, true);
    assert.equal(scene.storeManager.npcs.attendants.length, 10);

    // Verify StoreDoors FSM + collider toggle + anti-crush BLOCKED
    const door = scene.storeManager.doors.doors[0];
    assert.equal(door.state, DOOR_STATES.CLOSED);
    assert.equal(scene.collisionSystem.getCollider(door.colliderId)?.disabled, false);

    // Approach door -> OPENING -> OPEN and collider disables
    for (let i = 0; i < 40; i++) {
      scene.storeManager.doors.update(0.05, door.worldCenter);
    }
    assert.equal(door.state, DOOR_STATES.OPEN);
    assert.equal(door.openFraction, 1);
    assert.equal(scene.collisionSystem.getCollider(door.colliderId)?.disabled, true);

    // Move away -> holdTimer (1.8s) elapses -> CLOSING, then re-enter doorway -> BLOCKED -> reopens
    for (let i = 0; i < 38; i++) {
      scene.storeManager.doors.update(0.05, [door.worldCenter[0] + 20, 0, door.worldCenter[2] + 20]);
    }
    assert.equal(door.state, DOOR_STATES.CLOSING);
    scene.storeManager.doors.update(0.05, door.worldCenter);
    assert.equal(door.state, DOOR_STATES.BLOCKED);
    scene.storeManager.doors.update(0.05, door.worldCenter);
    assert.equal(door.state, DOOR_STATES.OPENING);

    // Verify StoreCatalog currency strictly in VL
    assert.equal(STORE_ITEMS.length, 5);
    for (const item of STORE_ITEMS) {
      assert.ok(item.priceVL > 0);
      assert.equal('priceAOA' in item, false);
    }
    const barItems = getStoreCatalogForFacility({ category: 'bar_lounge' });
    assert.ok(barItems.some(i => i.itemId === 'water_bottle'));
    assert.ok(barItems.some(i => i.itemId === 'soda_can'));
    assert.ok(barItems.some(i => i.itemId === 'cigarette'));
  } finally {
    scene?.dispose?.();
    cleanup();
  }
});

test('Módulo 4: Residential security preserves gate_ped, hashes passwords with unique salts, and cycles double gate sequentially with anti-crush', () => {
  const cleanup = installHeadlessDomStub();
  let scene = null;
  try {
    const engine = createMockEngine();
    scene = new TalatonaVilaNobre(engine).initialize();

    assert.equal(scene.allLots.length, 412);
    assert.equal(scene.gateController.gates.size, 412);

    // Verify gate_ped intact & gate_veh split into gate_veh_l + gate_veh_r on lot 0
    const firstLot = scene.allLots[0];
    const propId = firstLot.villaId;
    assert.ok(scene.collisionSystem.getCollider(`${propId}_gate_ped`), 'gate_ped collider must remain intact');
    assert.ok(scene.collisionSystem.getCollider(`${propId}_gate_veh_l`), 'gate_veh_l collider expected');
    assert.ok(scene.collisionSystem.getCollider(`${propId}_gate_veh_r`), 'gate_veh_r collider expected');
    assert.equal(scene.collisionSystem.getCollider(`${propId}_gate_veh`), null);

    // Player owns nearest lot in UNCONFIGURED state; other 411 have salted SHA-256 hashes
    const playerLotProp = scene.propertySecurity.getProperty(scene.propertySecurity.playerHomeLotId);
    assert.ok(playerLotProp);
    assert.equal(playerLotProp.state, PROPERTY_SECURITY_STATES.UNCONFIGURED);
    assert.equal(playerLotProp.passwordHash, null);

    let otherProp = null;
    for (const rec of scene.propertySecurity.properties.values()) {
      if (rec.propertyId !== playerLotProp.propertyId) {
        otherProp = rec;
        break;
      }
    }
    assert.ok(otherProp && otherProp.passwordHash && otherProp.passwordSalt);
    assert.equal(otherProp.passwordHash.length, 64);
    assert.equal(scene.propertySecurity.verifyPassword(otherProp.propertyId, '0000').granted, false);

    // Player configures password in 2 steps (enter -> confirm), rejecting mismatch first
    const step1 = scene.propertySecurity.beginOrSetPassword(playerLotProp.propertyId, 'player_kairo_01', '7391');
    assert.equal(step1.ok, true);
    assert.equal(step1.step, 'confirm');

    const badConfirm = scene.propertySecurity.beginOrSetPassword(playerLotProp.propertyId, 'player_kairo_01', '1111');
    assert.equal(badConfirm.ok, false);
    assert.equal(badConfirm.reason, 'pin_confirmation_mismatch');

    const step1b = scene.propertySecurity.beginOrSetPassword(playerLotProp.propertyId, 'player_kairo_01', '7391');
    assert.equal(step1b.step, 'confirm');
    const step2 = scene.propertySecurity.beginOrSetPassword(playerLotProp.propertyId, 'player_kairo_01', '7391');
    assert.equal(step2.ok, true);
    assert.equal(step2.step, 'configured');

    assert.equal(scene.propertySecurity.verifyPassword(playerLotProp.propertyId, '9999').granted, false);
    assert.equal(scene.propertySecurity.verifyPassword(playerLotProp.propertyId, '7391').granted, true);

    // Doorbell notification
    const bell = scene.propertySecurity.ringDoorbell(otherProp.propertyId, 'Kairo');
    assert.equal(bell.ok, true);
    assert.equal(otherProp.doorbellLog.length, 1);

    // GateController sequential open/close & anti-crush BLOCKED
    const gate = scene.gateController.getGate(playerLotProp.propertyId);
    assert.equal(gate.state, GATE_STATES.LOCKED);
    assert.equal(scene.collisionSystem.getCollider(gate.leftColliderId)?.disabled, false);
    assert.equal(scene.collisionSystem.getCollider(gate.rightColliderId)?.disabled, false);

    scene.gateController.openGate(playerLotProp.propertyId);
    assert.equal(gate.state, GATE_STATES.UNLOCKING);

    // Unlocking + opening left leaf first
    for (let i = 0; i < 20; i++) scene.gateController.update(0.1);
    assert.equal(gate.leftOpenFrac, 1);
    assert.equal(gate.state, GATE_STATES.OPENING_SECOND);

    // Opening right leaf second -> OPEN
    for (let i = 0; i < 20; i++) scene.gateController.update(0.1);
    assert.equal(gate.rightOpenFrac, 1);
    assert.equal(gate.state, GATE_STATES.OPEN);
    assert.equal(scene.collisionSystem.getCollider(gate.leftColliderId)?.disabled, true);
    assert.equal(scene.collisionSystem.getCollider(gate.rightColliderId)?.disabled, true);

    // Auto-close begins CLOSING_FIRST; place LC200 inside corridor -> BLOCKED -> reopens!
    for (let i = 0; i < 80; i++) scene.gateController.update(0.1);
    assert.equal(gate.state, GATE_STATES.CLOSING_FIRST);
    scene.gateController.update(0.05, null, gate.worldCenter);
    assert.equal(gate.state, GATE_STATES.BLOCKED);
    scene.gateController.update(0.05, null, gate.worldCenter);
    assert.equal(gate.state, GATE_STATES.OPENING_FIRST);
  } finally {
    scene?.dispose?.();
    cleanup();
  }
});

test('Módulo 5: 100kg/20-slot Mochila, 180kg/20-slot Porta-Malas, VL purchases, split, reorder, delete & repair_kit repair', () => {
  const cleanup = installHeadlessDomStub();
  try {
    const store = new VehicleSecurityStore();
    const snap0 = store.getSnapshot();
    assert.equal(snap0.player.balanceVL, 2500);
    assert.equal(snap0.player.maxWeightKg, 100);
    assert.equal(snap0.player.mainInventory.maxSlots, 20);
    assert.equal(snap0.vehicle.trunk.maxWeightKg, 180);
    assert.equal(snap0.vehicle.trunk.maxSlots, 20);

    // 1. Purchase 2x repair_kit (2 * 350 = 700 VL) + 3x adrenaline (3 * 220 = 660 VL)
    const buyRepair = store.purchaseItem({ itemId: 'repair_kit', quantity: 2 });
    assert.equal(buyRepair.ok, true);
    assert.equal(buyRepair.totalCostVL, 700);
    assert.equal(buyRepair.snapshot.player.balanceVL, 1800);

    const buyAdr = store.purchaseItem({ itemId: 'adrenaline', quantity: 3 });
    assert.equal(buyAdr.ok, true);
    assert.equal(buyAdr.snapshot.player.balanceVL, 1140);

    // Over-budget purchase fails cleanly
    const tooExpensive = store.purchaseItem({ itemId: 'repair_kit', quantity: 5 }); // 1750 VL > 1140
    assert.equal(tooExpensive.ok, false);
    assert.equal(tooExpensive.reason, 'insufficient_funds');

    // 2. Split stack of 3 adrenaline into 1 + 2
    const adrItem = buyAdr.snapshot.player.mainInventory.items.find(i => i.itemId === 'adrenaline');
    const splitRes = store.splitItem({ source: 'main', instanceId: adrItem.instanceId, splitQuantity: 1 });
    assert.equal(splitRes.ok, true);
    const adrStacks = splitRes.snapshot.player.mainInventory.items.filter(i => i.itemId === 'adrenaline');
    assert.equal(adrStacks.length, 2);
    assert.deepEqual(adrStacks.map(s => s.quantity).sort(), [1, 2]);

    // 3. Reorder item to slot 18 in 4x5 grid
    const moveSlot = store.reorderItem({
      from: 'main',
      to: 'main',
      instanceId: adrStacks[0].instanceId,
      targetSlotIndex: 18
    });
    assert.equal(moveSlot.ok, true);
    assert.equal(
      moveSlot.snapshot.player.mainInventory.items.find(i => i.instanceId === adrStacks[0].instanceId)?.slotIndex,
      18
    );

    // 4. Delete locked quick pocket blocked, delete main item succeeds
    const keySlot0 = moveSlot.snapshot.player.quickPockets.slots[0];
    const blockedDel = store.deleteItem({ source: 'pocket', instanceId: keySlot0.item.instanceId, slotIndex: 0 });
    assert.equal(blockedDel.ok, false);
    assert.equal(blockedDel.reason, 'cannot_delete_locked');

    const delAdr = store.deleteItem({ source: 'main', instanceId: adrStacks[0].instanceId });
    assert.equal(delAdr.ok, true);
    assert.equal(delAdr.snapshot.player.mainInventory.items.some(i => i.instanceId === adrStacks[0].instanceId), false);

    // 5. Use repair_kit -> consumes 1 from stack and repairs LC200 mechanical health
    const { controller } = makeVehicleFixture([0, 0, 0]);
    controller.vehicle.powertrain.engine.mechanicalHealthPct = 40;
    const repairStack = delAdr.snapshot.player.mainInventory.items.find(i => i.itemId === 'repair_kit');
    const usedRepair = store.useItem({ source: 'main', instanceId: repairStack.instanceId });
    assert.equal(usedRepair.ok, true);
    assert.equal(usedRepair.consumed, true);
    const newHealth = controller.repairVehicle(45);
    assert.equal(newHealth, 85);
    assert.equal(
      usedRepair.snapshot.player.mainInventory.items.find(i => i.instanceId === repairStack.instanceId)?.quantity,
      1
    );

    // 6. Verify zero forbidden external frameworks in index.html / package.json
    const html = fs.readFileSync('index.html', 'utf8');
    const pkg = fs.readFileSync('package.json', 'utf8');
    assert.doesNotMatch(pkg, /three|babylon|playcanvas|react/i);
    assert.match(html, /id="store-modal"/);
    assert.match(html, /id="security-panel-modal"/);
    assert.match(html, /id="inv-delete-confirm"/);
  } finally {
    cleanup();
  }
});
