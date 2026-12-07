import test from 'node:test';
import assert from 'node:assert/strict';
import { VehicleSecurityStore } from '../server/VehicleSecurityStore.js';

test('Server-authoritative key ownership & proximity verification enforces lock/unlock & ignition security', () => {
  const store = new VehicleSecurityStore();

  // 1. Default owner Kairo with matching key inside distance can lock and unlock
  let res = store.toggleVehicleLock({
    playerId: 'player_kairo_01',
    vehicleId: 'lc200_vxr_01',
    distanceM: 2.1,
    nowMs: 1000
  });
  assert.equal(res.ok, true);
  assert.equal(res.locked, true);

  // Ignition MUST fail while vehicle is locked
  let ign = store.verifyIgnition({ playerId: 'player_kairo_01', vehicleId: 'lc200_vxr_01' });
  assert.equal(ign.allowed, false);
  assert.equal(ign.reason, 'vehicle_locked');

  // Cooldown spam check (< 300ms)
  const spam = store.toggleVehicleLock({
    playerId: 'player_kairo_01',
    vehicleId: 'lc200_vxr_01',
    distanceM: 2.1,
    nowMs: 1100
  });
  assert.equal(spam.ok, false);
  assert.equal(spam.reason, 'cooldown_active');

  // Out-of-range rejection (> 6.5m)
  const far = store.toggleVehicleLock({
    playerId: 'player_kairo_01',
    vehicleId: 'lc200_vxr_01',
    distanceM: 9.0,
    nowMs: 2000
  });
  assert.equal(far.ok, false);
  assert.equal(far.reason, 'out_of_range');

  // Unlock succeeds after cooldown within range
  res = store.toggleVehicleLock({
    playerId: 'player_kairo_01',
    vehicleId: 'lc200_vxr_01',
    distanceM: 2.0,
    nowMs: 2500
  });
  assert.equal(res.ok, true);
  assert.equal(res.locked, false);

  ign = store.verifyIgnition({ playerId: 'player_kairo_01', vehicleId: 'lc200_vxr_01' });
  assert.equal(ign.allowed, true);

  // 2. Register unauthorized player holding a wrong key -> denied on lock & ignition
  store.registerPlayer({
    id: 'player_intruder',
    name: 'Intruder',
    mainInventory: {
      maxWeightKg: 30,
      maxSlots: 20,
      items: [store.createItem('wrong_sedan_key', 1)]
    },
    quickPockets: {
      slotCount: 5,
      slots: [0, 1, 2, 3, 4].map(index => ({ index, item: null, locked: false }))
    }
  });

  const intruderLock = store.toggleVehicleLock({
    playerId: 'player_intruder',
    vehicleId: 'lc200_vxr_01',
    distanceM: 1.5,
    nowMs: 3000
  });
  assert.equal(intruderLock.ok, false);
  assert.equal(intruderLock.reason, 'unauthorized_driver');

  const intruderIgn = store.verifyIgnition({
    playerId: 'player_intruder',
    vehicleId: 'lc200_vxr_01'
  });
  assert.equal(intruderIgn.allowed, false);
  assert.equal(intruderIgn.reason, 'unauthorized_driver');

  // 3. Even if authorized as driver, missing matching key MUST deny lock & ignition
  const veh = store.vehicles.get('lc200_vxr_01');
  veh.authorizedDrivers.add('player_intruder');
  const wrongKeyLock = store.toggleVehicleLock({
    playerId: 'player_intruder',
    vehicleId: 'lc200_vxr_01',
    distanceM: 1.5,
    nowMs: 3500
  });
  assert.equal(wrongKeyLock.ok, false);
  assert.equal(wrongKeyLock.reason, 'missing_or_wrong_key');

  const wrongKeyIgn = store.verifyIgnition({
    playerId: 'player_intruder',
    vehicleId: 'lc200_vxr_01'
  });
  assert.equal(wrongKeyIgn.allowed, false);
  assert.equal(wrongKeyIgn.reason, 'missing_matching_key');
});

test('Quick-pocket slot locks protect items from transfer, replacement, or unintended consumption', () => {
  const store = new VehicleSecurityStore();
  const snap0 = store.getSnapshot();
  const keyItem = snap0.player.quickPockets.slots[0].item;
  const medItem = snap0.player.quickPockets.slots[1].item;
  assert.equal(snap0.player.quickPockets.slots[0].locked, true);
  assert.ok(keyItem && medItem);

  // Moving locked pocket 0 item to main inventory must fail
  const blockedMove = store.transferItem({
    from: 'pocket',
    to: 'main',
    instanceId: keyItem.instanceId,
    fromSlotIndex: 0
  });
  assert.equal(blockedMove.ok, false);
  assert.equal(blockedMove.reason, 'source_pocket_locked');

  // Lock slot 1 (medkit), verify consume is blocked until unlocked
  const lock1 = store.togglePocketLock({ slotIndex: 1, locked: true });
  assert.equal(lock1.ok, true);
  assert.equal(lock1.locked, true);

  const blockedUse = store.useItem({ source: 'pocket', instanceId: medItem.instanceId, slotIndex: 1 });
  assert.equal(blockedUse.ok, false);
  assert.equal(blockedUse.reason, 'pocket_slot_locked');

  // Moving another item into locked slot 3 must fail
  store.togglePocketLock({ slotIndex: 3, locked: true });
  const flashlight = snap0.player.mainInventory.items.find(i => i.itemId === 'flashlight_led');
  const blockedTarget = store.transferItem({
    from: 'main',
    to: 'pocket',
    instanceId: flashlight.instanceId,
    targetSlotIndex: 3
  });
  assert.equal(blockedTarget.ok, false);
  assert.equal(blockedTarget.reason, 'target_pocket_locked');

  // Unlock slot 1 and move medkit cleanly to main inventory
  store.togglePocketLock({ slotIndex: 1, locked: false });
  const moved = store.transferItem({
    from: 'pocket',
    to: 'main',
    instanceId: medItem.instanceId,
    fromSlotIndex: 1
  });
  assert.equal(moved.ok, true);
  assert.equal(moved.snapshot.player.quickPockets.slots[1].item, null);
  assert.ok(moved.snapshot.player.mainInventory.items.some(i => i.instanceId === medItem.instanceId));
});

test('Vehicle trunk cargo strictly enforces physical access conditions & weight limits without duplication', () => {
  const store = new VehicleSecurityStore();
  const snap0 = store.getSnapshot();
  const strap = snap0.vehicle.trunk.items.find(i => i.itemId === 'tow_strap_4x4');
  const toolbox = snap0.vehicle.trunk.items.find(i => i.itemId === 'toolbox_v8');
  const flashlight = snap0.player.mainInventory.items.find(i => i.itemId === 'flashlight_led');
  assert.ok(strap && toolbox && flashlight);

  // Reject inside vehicle
  let res = store.transferItem({
    from: 'trunk',
    to: 'main',
    instanceId: strap.instanceId,
    physicalContext: { outsideVehicle: false, nearRearTrunk: true, trunkDistanceM: 1.5, tailgateOpen: true }
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'player_inside_vehicle');

  // Reject when not near rear trunk
  res = store.transferItem({
    from: 'trunk',
    to: 'main',
    instanceId: strap.instanceId,
    physicalContext: { outsideVehicle: true, nearRearTrunk: false, trunkDistanceM: 4.2, tailgateOpen: true }
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'not_near_rear_trunk');

  // Reject when tailgate is physically closed
  res = store.transferItem({
    from: 'trunk',
    to: 'main',
    instanceId: strap.instanceId,
    physicalContext: { outsideVehicle: true, nearRearTrunk: true, trunkDistanceM: 1.8, tailgateOpen: false }
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'tailgate_closed');

  // Reject when vehicle is locked
  store.toggleVehicleLock({ distanceM: 1.5, nowMs: 5000 });
  res = store.transferItem({
    from: 'trunk',
    to: 'main',
    instanceId: strap.instanceId,
    physicalContext: { outsideVehicle: true, nearRearTrunk: true, trunkDistanceM: 1.8, tailgateOpen: true }
  });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'vehicle_locked');

  // Unlock & verify full atomic round-trip transfer (zero duplication)
  store.toggleVehicleLock({ distanceM: 1.5, nowMs: 5600 });
  const validCtx = { outsideVehicle: true, nearRearTrunk: true, trunkDistanceM: 1.9, tailgateOpen: true };

  const takeOut = store.transferItem({
    from: 'trunk',
    to: 'main',
    instanceId: strap.instanceId,
    physicalContext: validCtx
  });
  assert.equal(takeOut.ok, true);
  assert.equal(takeOut.snapshot.vehicle.trunk.items.some(i => i.instanceId === strap.instanceId), false);
  assert.equal(takeOut.snapshot.player.mainInventory.items.filter(i => i.instanceId === strap.instanceId).length, 1);

  const putIn = store.transferItem({
    from: 'main',
    to: 'trunk',
    instanceId: flashlight.instanceId,
    physicalContext: validCtx
  });
  assert.equal(putIn.ok, true);
  assert.equal(putIn.snapshot.player.mainInventory.items.some(i => i.instanceId === flashlight.instanceId), false);
  assert.equal(putIn.snapshot.vehicle.trunk.items.filter(i => i.instanceId === flashlight.instanceId).length, 1);
});
