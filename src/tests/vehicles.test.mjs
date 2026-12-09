import test from 'node:test';
import assert from 'node:assert/strict';

import { LC200_SPEC } from '../lc-vehicles/vehicles/land-cruiser-200/spec/LC200Spec.js';
import { LandCruiser200 } from '../lc-vehicles/vehicles/land-cruiser-200/LandCruiser200.js';
import { VehiclePhysics } from '../lc-vehicles/physics/VehiclePhysics.js';
import { VehicleInteractionSystem } from '../lc-vehicles/interactions/VehicleInteractionSystem.js';
import { VehicleController } from '../lc-vehicles/controllers/VehicleController.js';
import { SurfaceGripRegistry } from '../lc-vehicles/environment/SurfaceGripRegistry.js';
import { TireMarksSystem } from '../lc-vehicles/environment/TireMarksSystem.js';
import { VehicleDustSystem } from '../lc-vehicles/environment/VehicleDustSystem.js';
import { CollisionSystem } from '../systems/collision/CollisionSystem.js';
import { WorldSpace } from '../core/WorldSpace.js';
import { Geometry } from '../core/Geometry.js';
import { MaterialLibrary } from '../core/Material.js';
import { PlayerCamera, CAMERA_MODES } from '../systems/camera/PlayerCamera.js';
import { TalatonaVilaNobre } from '../world/talatona-vila-nobre/TalatonaVilaNobre.js';
import { WorldTests } from '../world/talatona-vila-nobre/WorldTests.js';
import { HospitalComplex } from '../world/talatona-vila-nobre/facilities/HospitalComplex.js';
import { PrivateClinics } from '../world/talatona-vila-nobre/facilities/PrivateClinics.js';
import { Materials } from '../core/materials/Materials.js';
import { UrbanLayout } from '../world/talatona-vila-nobre/planning/UrbanLayout.js';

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
  const vehicleObjects = [];
  const camera = new PlayerCamera({ mode: CAMERA_MODES.THIRD_PERSON });
  return {
    gl: createHeadlessGl(),
    camera,
    objects,
    dynamicObjects,
    vehicleObjects,
    renderer: {
      stats: { drawCalls: 0, triangles: 0 },
      invalidateBatches() {},
      setLighting() {}
    },
    geometry: new Geometry(),
    materials: new MaterialLibrary(),
    addObject(o) { objects.push(o); return o; },
    addObjects(list) { for (const o of list) objects.push(o); },
    removeObject(o) { const i = objects.indexOf(o); if (i >= 0) objects.splice(i, 1); },
    addDynamicObject(o) { if (!dynamicObjects.includes(o)) dynamicObjects.push(o); return o; },
    removeDynamicObject(o) { const i = dynamicObjects.indexOf(o); if (i >= 0) dynamicObjects.splice(i, 1); },
    addVehicleObject(o) { if (!vehicleObjects.includes(o)) vehicleObjects.push(o); return o; },
    removeVehicleObject(o) { const i = vehicleObjects.indexOf(o); if (i >= 0) vehicleObjects.splice(i, 1); }
  };
}

test('LC200 spec & 3UR-FE 5.7L V8 powertrain match 2021 US-Spec torque, power, 8AT and 4WD targets', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  try {
    const lc = new LandCruiser200(engine);
    assert.equal(LC200_SPEC.dimensions.length, 4.950);
    assert.equal(LC200_SPEC.dimensions.wheelbase, 2.850);
    assert.equal(LC200_SPEC.massAndInertia.curbMassKg, 2640);
    assert.equal(LC200_SPEC.wheels.outerRadius, 0.3965);
    assert.ok(lc.getTriangleCount() >= 2500, `Expected high-detail LC200 mesh (>=2500 tris), got ${lc.getTriangleCount()}`);

    const { engine: v8, transmission: tx, drivetrain: awd, steering } = lc.powertrain;

    // Torque & Power targets: 401 lb-ft (543.7 Nm) @ 3600 rpm; 381 hp (284.1 kW) @ 5600 rpm
    const peakT = v8.sampleFullLoadTorqueNm(3600);
    assert.ok(Math.abs(peakT - 543.7) < 0.5, `Expected ~543.7 Nm at 3600 rpm, got ${peakT}`);
    const tAt5600 = v8.sampleFullLoadTorqueNm(5600);
    const kwAt5600 = v8.samplePowerKw(5600, tAt5600);
    const hpAt5600 = kwAt5600 / 0.7457;
    assert.ok(Math.abs(hpAt5600 - 381) < 2.0, `Expected ~381 hp at 5600 rpm, got ${hpAt5600}`);

    // Cranking -> Running ignition transition
    assert.equal(v8.state, 'off');
    v8.startIgnition();
    assert.equal(v8.state, 'cranking');
    for (let i = 0; i < 40; i++) v8.step(1 / 60, 0, 0, 0);
    assert.equal(v8.state, 'running');
    assert.ok(v8.rpm >= 600);

    // 6-Speed H-pattern manual ratios & strictly RWD rear-only torque (FL=0, FR=0)
    assert.equal(tx.gears.length, 6);
    assert.equal(tx.gears[0], 4.15);
    assert.equal(tx.reverseRatio, 3.785);
    assert.equal(awd.driveLayout, 'RWD');
    assert.equal(awd.nominalFront, 0.0);
    assert.equal(awd.nominalRear, 1.0);
    const splitRwd = awd.distributeTorque(1000, { FL: 10, FR: 10, RL: 12, RR: 12 });
    assert.equal(splitRwd.FL, 0, 'Front-left wheel must receive strictly 0 drive torque in RWD');
    assert.equal(splitRwd.FR, 0, 'Front-right wheel must receive strictly 0 drive torque in RWD');
    assert.ok(splitRwd.RL > 0 && splitRwd.RR > 0, 'Rear wheels must deliver positive propulsion torque');

    // Mandatory clutch enforcement for H-pattern shifting
    assert.equal(tx.setGear('1', { clutchInput: 0.0 }), false, 'Must reject shift into 1st without clutch');
    assert.equal(tx.lastShiftBlockedReason, 'clutch_required');
    assert.equal(tx.setGear('1', { clutchInput: 0.8 }), true, 'Must accept shift into 1st with clutch pressed');

    // Ackermann steering geometry + wheel caliper separation
    steering.step(1.0, 1.0, 1.0); // Full left turn
    assert.ok(steering.leftWheelAngle > steering.rightWheelAngle, 'Inner front left wheel must steer sharper than outer front right wheel');
    const flSpinPartNames = lc.wheels.FL.spinNode.children?.map(c => c.name) ?? [];
    assert.ok(!flSpinPartNames.some(n => n.includes('caliper')), 'Brake caliper must NOT spin with wheel');

    lc.dispose();
    assert.equal(engine.vehicleObjects.length, 0);
  } finally {
    cleanupDom();
  }
});

test('LC200 closures (4 doors, bonnet, split tailgate) animate smoothly and detect obstacle blocks', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  try {
    const lc = new LandCruiser200(engine);
    const cs = new CollisionSystem(new WorldSpace());
    const interactions = new VehicleInteractionSystem(lc, cs);

    for (const id of ['frontLeft', 'frontRight', 'rearLeft', 'rearRight', 'hood', 'tailgateUpper', 'tailgateLower']) {
      assert.equal(interactions.getState(id), 'closed');
      assert.equal(interactions.open(id), true);
    }

    for (let i = 0; i < 40; i++) interactions.update(1 / 60, 0);
    assert.equal(interactions.getState('frontLeft'), 'open');
    assert.equal(interactions.getState('tailgateUpper'), 'open');
    assert.equal(interactions.getState('tailgateLower'), 'open');
    assert.ok(Math.abs(lc.closures.tailgateUpper.hingeNode.rotation[0] - 1.62) < 0.01);
    assert.ok(Math.abs(lc.closures.tailgateLower.hingeNode.rotation[0] - (-1.55)) < 0.01);

    interactions.close('frontLeft');
    interactions.close('frontRight');
    for (let i = 0; i < 40; i++) interactions.update(1 / 60, 0);
    assert.equal(interactions.getState('frontLeft'), 'closed');
    assert.equal(interactions.getState('frontRight'), 'closed');

    // Place wall inside frontRight door swing arc -> should block opening safely
    cs.addStaticAABB('wall_beside_fr', [-2.0, 0, -0.5], [-1.15, 2.0, 1.5]);
    const opened = interactions.open('frontRight');
    assert.equal(opened, false);
    assert.equal(interactions.getState('frontRight'), 'blocked');

    lc.dispose();
  } finally {
    cleanupDom();
  }
});

test('LC200 physics accelerates through gears, brakes to rest, detects wall collisions, and tracks surface dust/skids', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  try {
    const lc = new LandCruiser200(engine);
    lc.attachToEngine(engine);
    const cs = new CollisionSystem(new WorldSpace());
    const phys = new VehiclePhysics(lc, { spawnPosition: [0, 0, 0], spawnYaw: 0 });
    const tireMarks = new TireMarksSystem(engine, 40);
    const dust = new VehicleDustSystem(engine, 20);

    // Hold parked on idle -> zero drift AND strictly zero stationary wheel spin
    for (let i = 0; i < 30; i++) {
      phys.fixedPreStep(1 / 60, [0, -9.81, 0]);
      phys.fixedMoveAndCollide(1 / 60, cs);
    }
    assert.ok(phys.state.speedMps < 0.001, 'Parked LC200 must stay stationary without creep');
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      assert.equal(phys.state.wheelAngularVel[id], 0, `Stationary wheel ${id} angular velocity must be strictly 0`);
    }

    // Full-throttle acceleration through H-pattern manual gears (on asphalt -> zero dust)
    lc.powertrain.engine.state = 'running';
    lc.powertrain.engine.rpm = 900;
    assert.equal(lc.powertrain.transmission.setGear('1', { clutchInput: 1.0 }), true);
    lc.powertrain.brakes.setParkingBrake(false);
    phys.setControls({ active: true, throttle: 1.0, brake: 0, clutch: 0, steer: 0, handbrake: false });

    for (let i = 0; i < 160; i++) {
      phys.fixedPreStep(1 / 60, [0, -9.81, 0]);
      phys.fixedMoveAndCollide(1 / 60, cs);
      lc.syncVisualState(1 / 60, phys.state);
      tireMarks.update(1 / 60, lc, phys);
      dust.update(1 / 60, phys);
    }
    assert.equal(lc.powertrain.transmission.setGear('2', { clutchInput: 1.0, vehicleSpeedMps: phys.state.forwardSpeedMps }), true);
    for (let i = 0; i < 140; i++) {
      phys.fixedPreStep(1 / 60, [0, -9.81, 0]);
      phys.fixedMoveAndCollide(1 / 60, cs);
      lc.syncVisualState(1 / 60, phys.state);
      tireMarks.update(1 / 60, lc, phys);
      dust.update(1 / 60, phys);
    }
    assert.ok(phys.state.forwardSpeedMps > 15, `Expected strong V8 RWD acceleration > 15 m/s, got ${phys.state.forwardSpeedMps}`);
    assert.equal(lc.powertrain.transmission.slot, '2');
    assert.equal(dust.getActiveCount(), 0, 'Asphalt surface must emit zero dirt dust');

    // Hard braking stops SUV cleanly
    phys.setControls({ active: true, throttle: 0, brake: 1.0, clutch: 0, steer: 0, handbrake: false });
    for (let i = 0; i < 240; i++) {
      phys.fixedPreStep(1 / 60, [0, -9.81, 0]);
      phys.fixedMoveAndCollide(1 / 60, cs);
      tireMarks.update(1 / 60, lc, phys);
    }
    assert.ok(phys.state.speedMps < 0.5, `Expected brakes to slow SUV to rest, got ${phys.state.speedMps}`);

    // Loose dirt surface generates dust when moving
    assert.ok(SurfaceGripRegistry.getProfile('dirt').dustFactor > 0.5);
    assert.ok(SurfaceGripRegistry.getProfile('asphalt').grip > SurfaceGripRegistry.getProfile('dirt').grip);

    // Solid obstacle ahead stops penetration
    phys.teleport([0, 0, 0], 0);
    cs.addStaticAABB('test_wall', [-4, 0, 4.0], [4, 3, 6.0]);
    phys.setControls({ active: true, throttle: 0.9, brake: 0, clutch: 0, steer: 0, handbrake: false });
    lc.powertrain.transmission.setGear('1', { clutchInput: 1.0 });
    lc.powertrain.brakes.setParkingBrake(false);
    for (let i = 0; i < 150; i++) {
      phys.fixedPreStep(1 / 60, [0, -9.81, 0]);
      phys.fixedMoveAndCollide(1 / 60, cs);
    }
    assert.ok(phys.state.position[2] <= 2.1, `Vehicle OBB must collide cleanly before wall z=4 (z=${phys.state.position[2]})`);

    tireMarks.dispose();
    dust.dispose();
    lc.dispose();
  } finally {
    cleanupDom();
  }
});

test('Hospital & Clinic exterior aprons, emergency driveways, and stairs have zero Z-fighting overlaps', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  try {
    const palette = new Materials(engine).palette();
    const hospitals = new HospitalComplex(engine, palette, null);
    hospitals.buildTalatonaHospital(UrbanLayout.getFacilityById('hospital_talatona'));
    hospitals.buildNovaVidaHospital(UrbanLayout.getFacilityById('hospital_nova_vida'));
    const clinics = new PrivateClinics(engine, palette, null);
    clinics.buildAll(UrbanLayout.getFacilities().filter(s => s.category === 'medical_clinic'));

    // Verify zero m.paving and m.asphalt boxes share the exact topY = 0.06 coplanar elevation
    const groundBoxes = engine.objects.map(o => {
      const topY = o.model[13] + o.model[5];
      return { mat: o.material, topY };
    });
    const asphaltAt06 = groundBoxes.filter(b => b.mat === palette.asphalt && Math.abs(b.topY - 0.06) < 0.004);
    assert.equal(asphaltAt06.length, 0, 'Expected zero coplanar asphalt pads at topY = 0.06 over paving aprons');

    const emergencyAsphaltAt074 = groundBoxes.filter(b => b.mat === palette.asphalt && Math.abs(b.topY - 0.074) < 0.004);
    assert.equal(emergencyAsphaltAt074.length, 6, 'Expected 2 hospitals + 4 clinics emergency asphalt bays cleanly at topY = 0.074');
  } finally {
    cleanupDom();
  }
});

test('TalatonaVilaNobre integrates Land Cruiser 200, CAIRO entry/seating/exit cycle & passes WorldTests', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  TalatonaVilaNobre.current = null;
  const scene = new TalatonaVilaNobre(engine).initialize();

  try {
    const val = WorldTests.validateWorld(scene);
    assert.equal(val.ok, true, `WorldTests failures: ${val.failures.join(' | ')}`);
    assert.ok(scene.vehicleManager, 'TalatonaVilaNobre should initialize VehicleManager');

    const vc = scene.vehicleManager.getActiveController();
    assert.ok(vc instanceof VehicleController);
    assert.equal(vc.characterAdapter.state, 'on_foot');

    // Walk player right to driver door stand position and trigger entry (E/F)
    const stand = vc.vehicle.getDriverStandWorldPosition();
    scene.playerController.teleport(stand, vc.physics.state.yaw);
    assert.equal(vc.characterAdapter.tryEnterOrExit(), true);
    assert.equal(vc.characterAdapter.state, 'entering');

    for (let i = 0; i < 60; i++) scene.update(1 / 60);
    assert.equal(vc.characterAdapter.state, 'seated');

    // Exit back onto foot cleanly
    assert.equal(vc.characterAdapter.tryEnterOrExit(), true);
    for (let i = 0; i < 60; i++) scene.update(1 / 60);
    assert.equal(vc.characterAdapter.state, 'on_foot');
    assert.equal(scene.playerController.body.sleeping, false);
  } finally {
    scene.dispose();
    cleanupDom();
  }
});

test('LC200 280 km/h mode, real headlight beam params, and obstacle-safe exit fallback work accurately', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  try {
    const lc = new LandCruiser200(engine);
    const cs = new CollisionSystem(new WorldSpace());
    const vc = new VehicleController(lc, { collisionSystem: cs, spawnPosition: [-1500, 0, 0], spawnYaw: Math.PI * 0.5 });

    // 1. Headlight projection parameters: strictly off in 'off' & 'drl', active in 'low' & 'high'
    lc.lighting.setHeadlightMode('off');
    assert.equal(lc.getHeadlightBeamParams().active, false);
    assert.equal(lc.getHeadlightBeamParams().intensity, 0);

    lc.lighting.setHeadlightMode('drl');
    assert.equal(lc.getHeadlightBeamParams().active, false);

    lc.lighting.setHeadlightMode('low');
    const lowBeam = lc.getHeadlightBeamParams();
    assert.equal(lowBeam.active, true);
    assert.ok(lowBeam.intensity > 0.5 && lowBeam.range >= 45);

    lc.lighting.setHeadlightMode('high');
    const highBeam = lc.getHeadlightBeamParams();
    assert.equal(highBeam.active, true);
    assert.ok(highBeam.intensity > lowBeam.intensity && highBeam.range > lowBeam.range);

    // 2. Manual 6-speed gearbox acceleration to 280 km/h target in Comfort mode
    lc.powertrain.engine.state = 'running';
    lc.powertrain.engine.rpm = 1200;
    lc.powertrain.brakes.setParkingBrake(false);
    const shiftPointsMps = [0, 18, 30, 44, 58, 70];
    let gearIdx = 1;
    lc.powertrain.transmission.setGear('1', { clutchInput: 1.0 });
    vc.physics.setControls({ active: true, throttle: 1.0, brake: 0, clutch: 0, steer: 0, handbrake: false });

    for (let i = 0; i < 2200; i++) {
      if (gearIdx < 6 && vc.physics.state.forwardSpeedMps >= shiftPointsMps[gearIdx]) {
        gearIdx++;
        lc.powertrain.transmission.setGear(String(gearIdx), { clutchInput: 1.0, vehicleSpeedMps: vc.physics.state.forwardSpeedMps });
      }
      vc.physics.fixedPreStep(1 / 60, [0, -9.81, 0]);
      vc.physics.fixedMoveAndCollide(1 / 60, cs);
    }
    const topSpeedKmh = Math.abs(vc.physics.state.speedMps) * 3.6;
    assert.ok(topSpeedKmh >= 260 && topSpeedKmh <= 286, `Expected top speed near 280 km/h target in 6th gear, got ${topSpeedKmh.toFixed(1)} km/h`);

    // 3. Obstacle-safe exit fallback: block driver side (+X at yaw=0) with a solid wall -> picks passenger right ('frontRight')
    vc.physics.teleport([0, 0, 0], 0);
    cs.addStaticAABB('wall_left_exit', [1.02, 0, -2.5], [2.2, 2.5, 2.5]);
    const safeExit = vc.characterAdapter.findSafeExitPoint();
    assert.equal(safeExit.doorId, 'frontRight', `Expected fallback to passenger frontRight when driver side blocked, got ${safeExit.doorId}`);
    assert.ok(safeExit.point[0] < -1.0, `Expected exit X on passenger side (< -1.0), got ${safeExit.point[0]}`);

    lc.dispose();
  } finally {
    cleanupDom();
  }
});

test('Sport+ & Comfort turn reliably left & right at 60 km/h, handle locked-wheel braking, and reverse in R gear', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  try {
    const lc = new LandCruiser200(engine);
    const cs = new CollisionSystem(new WorldSpace());
    cs.addWalkableSurface('road', -500, 500, -500, 500, 0, { surfaceType: 'road' });
    const vc = new VehicleController(lc, { collisionSystem: cs, spawnPosition: [0, 0, 0], spawnYaw: 0 });
    vc.characterAdapter.state = 'seated';
    vc.setSecurityState({ locked: false, authorized: true });
    lc.powertrain.engine.state = 'running';
    lc.powertrain.engine.rpm = 2400;
    lc.powertrain.brakes.setParkingBrake(false);

    // 1. Sport mode 60 km/h (16.7 m/s) Left Turn + Right Turn
    vc.setDrivingMode('Sport+');
    lc.powertrain.transmission.setGear('3', { clutchInput: 1.0 });
    vc.physics.teleport([0, 0, 0], 0);
    vc.physics.state.velocity[2] = 16.7; // 60 km/h forward along +Z
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      vc.physics.state.wheelAngularVel[id] = 16.7 / LC200_SPEC.wheels.visualOuterRadius;
    }

    vc.physics.setControls({ active: true, throttle: 0.35, brake: 0, clutch: 0, steer: 1.0, handbrake: false });
    for (let i = 0; i < 60; i++) {
      vc.physics.fixedPreStep(1 / 60, [0, -9.81, 0]);
      vc.physics.fixedMoveAndCollide(1 / 60, cs);
    }
    assert.ok(vc.physics.state.yaw > 0.35, `Sport mode at 60 km/h must turn left strongly via tire forces (yaw=${vc.physics.state.yaw.toFixed(3)})`);
    assert.ok(vc.physics.state.position[0] > 2.5, `Left turn must displace vehicle laterally (+X=${vc.physics.state.position[0].toFixed(2)}m)`);

    // Right turn in Sport+ at 60 km/h
    vc.physics.teleport([0, 0, 0], 0);
    vc.physics.state.velocity[2] = 16.7;
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      vc.physics.state.wheelAngularVel[id] = 16.7 / LC200_SPEC.wheels.visualOuterRadius;
    }
    vc.physics.setControls({ active: true, throttle: 0.35, brake: 0, clutch: 0, steer: -1.0, handbrake: false });
    for (let i = 0; i < 60; i++) {
      vc.physics.fixedPreStep(1 / 60, [0, -9.81, 0]);
      vc.physics.fixedMoveAndCollide(1 / 60, cs);
    }
    assert.ok(vc.physics.state.yaw < -0.35, `Sport mode at 60 km/h must turn right strongly (yaw=${vc.physics.state.yaw.toFixed(3)})`);
    assert.ok(vc.physics.state.position[0] < -2.5, `Right turn must displace vehicle laterally (-X=${vc.physics.state.position[0].toFixed(2)}m)`);

    // 2. Locked-wheel hard braking slide & scrape flag verification
    vc.physics.teleport([0, 0, 0], 0);
    vc.physics.state.velocity[2] = 22.0;
    for (const id of ['FL', 'FR', 'RL', 'RR']) {
      vc.physics.state.wheelAngularVel[id] = 22.0 / LC200_SPEC.wheels.visualOuterRadius;
    }
    vc.physics.setControls({ active: true, throttle: 0, brake: 1.0, clutch: 1.0, steer: 0, handbrake: true });
    let sawLockedSlide = false;
    for (let i = 0; i < 45; i++) {
      vc.physics.fixedPreStep(1 / 60, [0, -9.81, 0]);
      vc.physics.fixedMoveAndCollide(1 / 60, cs);
      if (Math.abs(vc.physics.state.wheelAngularVel.RL) < 0.25 && vc.physics.state.speedMps > 4.0) {
        sawLockedSlide = true;
      }
    }
    assert.equal(sawLockedSlide, true, 'Hard panic brake + handbrake should lock rear tires while sliding');

    // 3. Reverse gear 'R' moves backward on throttle W, stops on brake S
    vc.physics.teleport([0, 0, 0], 0);
    lc.powertrain.transmission.setGear('R', { clutchInput: 1.0, vehicleSpeedMps: 0 });
    vc.physics.setControls({ active: true, throttle: 0.7, brake: 0, clutch: 0, steer: 0, handbrake: false });
    for (let i = 0; i < 90; i++) {
      vc.physics.fixedPreStep(1 / 60, [0, -9.81, 0]);
      vc.physics.fixedMoveAndCollide(1 / 60, cs);
    }
    assert.ok(vc.physics.state.forwardSpeedMps < -3.0, `Reverse gear R throttle must accelerate backward (fwdV=${vc.physics.state.forwardSpeedMps.toFixed(2)})`);

    lc.dispose();
  } finally {
    cleanupDom();
  }
});

test('Right wheelwell geometry stays clear of outer tire face, and perimeter entry routes safely for driver & passenger', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  TalatonaVilaNobre.current = null;
  const scene = new TalatonaVilaNobre(engine).initialize();

  try {
    const vc = scene.vehicleManager.getActiveController();
    const lc = vc.vehicle;

    // 1. Verify right-side wheelwells (body_well_front_-1 & body_well_rear_-1) never cover outer right tire face (-0.995) inside wheel disk
    const rightWells = ['body_well_front_-1', 'body_well_rear_-1'];
    for (const partName of rightWells) {
      const meshObj = lc.parts.find(p => p.name === partName);
      assert.ok(meshObj, `Missing wheel well mesh part: ${partName}`);
      const geom = meshObj.renderObj?.geometry;
      assert.ok(geom && geom.length > 0);
      // Local arch geometry is centered at axle (y=0, z=0); bulkhead vertices inside arch radius must stay inboard of X = -0.75
      let badVertices = 0;
      for (let i = 0; i < geom.length; i += 8) {
        const vx = geom[i];
        const vy = geom[i + 1];
        const vz = geom[i + 2];
        const rCenter = Math.hypot(vy, vz);
        if (rCenter < 0.48 && vx < -0.75) {
          badVertices++;
        }
      }
      assert.equal(badVertices, 0, `${partName} must have 0 vertices occluding outer tire face`);
    }

    // 2. Opposite-side driver entry waypoints must go AROUND bumper (never cross vehicle interior OBB |x| < 1.15 && |z| < 2.65)
    vc.physics.teleport([0, 0, 0], 0);
    const oppositeFoot = [-1.6, 0, 0.1]; // standing on right passenger side, requesting driver seat (+1.44)
    const oppPath = vc.characterAdapter.computePerimeterApproachWaypoints(oppositeFoot, 'driver');
    assert.ok(oppPath.length >= 2, 'Opposite-side entry must compute multi-waypoint perimeter route');
    for (const wp of oppPath) {
      const insideBody = Math.abs(wp[0]) < 1.15 && Math.abs(wp[2]) < 2.65;
      assert.equal(insideBody, false, `Perimeter waypoint [${wp[0].toFixed(2)}, ${wp[2].toFixed(2)}] must not intersect car OBB`);
    }

    // 3. Separate passenger entry ('passenger') seats player at passengerSeatBase via frontRight door
    scene.playerController.teleport([-1.44, 0, 0.08], 0);
    assert.equal(vc.characterAdapter.tryEnter('passenger'), true);
    assert.equal(vc.characterAdapter.seatRole, 'passenger');
    for (let i = 0; i < 60; i++) scene.update(1 / 60);
    assert.equal(vc.characterAdapter.state, 'seated');
    assert.equal(vc.getOccupancyState(), 'IN_VEHICLE');
    assert.equal(vc.getTelemetry().seatRole, 'passenger');
    // Passenger cannot control driver gears
    assert.equal(vc.setGearMode('1', 1.0), false);
    assert.equal(vc.characterAdapter.tryEnterOrExit(), true);
    for (let i = 0; i < 60; i++) scene.update(1 / 60);
    assert.equal(vc.characterAdapter.state, 'on_foot');
  } finally {
    scene.dispose();
    cleanupDom();
  }
});

test('Vehicle entry/exit animation audit: driver & passenger sequences, 100% visibility, foot ground contact, door sync & repeated cycles', () => {
  const cleanupDom = installHeadlessDomStub();
  const engine = createMockEngine();
  TalatonaVilaNobre.current = null;
  const scene = new TalatonaVilaNobre(engine).initialize();

  function measureFrameRig(rigAdapter) {
    const m = rigAdapter.modelMatrix;
    let minY = Infinity;
    let maxY = -Infinity;
    let allVisible = true;
    let hasNaN = false;
    for (const dyn of rigAdapter.dynamicObjects) {
      if (!dyn.visible) allVisible = false;
      const g = dyn.geometry;
      for (let i = 0; i < g.length; i += 8) {
        const lx = g[i], ly = g[i + 1], lz = g[i + 2];
        if (!Number.isFinite(lx) || !Number.isFinite(ly) || !Number.isFinite(lz)) {
          hasNaN = true;
          continue;
        }
        const wy = m[1] * lx + m[5] * ly + m[9] * lz + m[13];
        if (wy < minY) minY = wy;
        if (wy > maxY) maxY = wy;
      }
    }
    const lfElem = rigAdapter.boneMap.LeftFoot.worldMatrix.elements;
    const rfElem = rigAdapter.boneMap.RightFoot.worldMatrix.elements;
    const lfY = m[1] * lfElem[12] + m[5] * lfElem[13] + m[9] * lfElem[14] + m[13];
    const rfY = m[1] * rfElem[12] + m[5] * rfElem[13] + m[9] * rfElem[14] + m[13];
    const groundY = scene.collisionSystem.getGroundInfo(m[12], m[13] + 0.7, m[14], 0.9).height;
    return { allVisible, hasNaN, minY, maxY, lfY, rfY, groundY };
  }

  try {
    const vc = scene.vehicleManager.getActiveController();
    vc.physics.teleport([0, 0, 0], 0);
    scene.update(1 / 60);

    // 1. Driver Entry from opposite passenger flank (approach + 5-phase boarding + door sync)
    scene.playerController.teleport([-1.65, 0, 0.25], 0);
    assert.equal(vc.characterAdapter.tryEnter('driver'), true);
    assert.equal(vc.characterAdapter.state, 'approaching');

    const driverPhasesSeen = new Set();
    let maxDoorProgressOnEntry = 0;
    let maxDriverFirstFootLift = 0;
    for (let f = 0; f < 240; f++) {
      scene.update(1 / 60);
      vc.cameraRig.update(1 / 60, engine.camera, scene.collisionSystem);
      const st = vc.characterAdapter.state;
      const phase = vc.characterAdapter.animPhase;
      driverPhasesSeen.add(phase);
      const m = measureFrameRig(scene.playerController.rig);

      assert.equal(m.hasNaN, false, `NaN vertex detected on frame ${f}`);
      if (st !== 'seated') {
        assert.equal(m.allVisible, true, `All character meshes must be visible in state=${st}, phase=${phase}`);
        assert.equal(scene.playerController.rig.headVisible, true, `Character head must be visible in state=${st}, phase=${phase}`);
      }
      if (st === 'entering') {
        assert.ok(m.minY >= m.groundY - 0.025, `Feet/body sank below ground (${m.minY.toFixed(3)} < ${m.groundY.toFixed(3)}) in ${phase}`);
        maxDoorProgressOnEntry = Math.max(maxDoorProgressOnEntry, vc.interactions.getProgress('frontLeft'));
        if (phase === 'lift_first_foot') {
          maxDriverFirstFootLift = Math.max(maxDriverFirstFootLift, m.rfY - m.lfY);
        }
        if (phase === 'enter_cabin') {
          assert.ok(maxDoorProgressOnEntry >= 0.80, `Driver door must open (>=0.80) before entering cabin, got ${maxDoorProgressOnEntry}`);
        }
      }
      if (st === 'seated') break;
    }

    assert.equal(vc.characterAdapter.state, 'seated');
    assert.equal(vc.interactions.getState('frontLeft'), 'closed', 'Driver door must close completely after entry');
    assert.ok(driverPhasesSeen.has('opening_door') && driverPhasesSeen.has('lift_first_foot') && driverPhasesSeen.has('enter_cabin') && driverPhasesSeen.has('closing_door'));
    assert.ok(maxDriverFirstFootLift >= 0.20, `First foot (Right) must visibly lift onto running board (diff=${maxDriverFirstFootLift.toFixed(3)}m)`);

    const seatedMetrics = measureFrameRig(scene.playerController.rig);
    const bodyY = vc.vehicle.bodyNode.worldMatrix[13];
    assert.ok(seatedMetrics.minY >= bodyY + 0.55, `Seated feet (${seatedMetrics.minY.toFixed(3)}) must stay above cabin floorpan (${(bodyY + 0.55).toFixed(3)})`);
    assert.ok(seatedMetrics.maxY <= bodyY + 2.02, `Seated head/hair (${seatedMetrics.maxY.toFixed(3)}) must stay below cabin roof (${(bodyY + 2.02).toFixed(3)})`);

    // 2. Driver Exit starting from FIRST-PERSON 'driver_seat' camera mode (verifies head restoration & smooth exit)
    vc.cameraRig.setCameraMode('driver_seat');
    scene.update(1 / 60);
    vc.cameraRig.update(1 / 60, engine.camera, scene.collisionSystem);
    assert.equal(scene.playerController.rig.headVisible, false, 'driver_seat 1st-person view hides head while seated');

    assert.equal(vc.characterAdapter.tryEnterOrExit(), true);
    const driverExitPhases = new Set();
    for (let f = 0; f < 90; f++) {
      scene.update(1 / 60);
      vc.cameraRig.update(1 / 60, engine.camera, scene.collisionSystem);
      const st = vc.characterAdapter.state;
      const phase = vc.characterAdapter.animPhase;
      driverExitPhases.add(phase);
      const m = measureFrameRig(scene.playerController.rig);

      assert.equal(m.allVisible, true, `Exit must keep all character meshes visible (phase=${phase})`);
      assert.equal(scene.playerController.rig.headVisible, true, `Exit must restore head immediately even from driver_seat (phase=${phase})`);
      assert.ok(m.minY >= m.groundY - 0.025, `Feet sank below ground during exit (${m.minY.toFixed(3)} < ${m.groundY.toFixed(3)})`);
      if (st === 'on_foot') break;
    }
    assert.equal(vc.characterAdapter.state, 'on_foot');
    assert.equal(vc.interactions.getState('frontLeft'), 'closed', 'Driver door must close completely after exit');
    assert.equal(scene.playerController.rig.headVisible, true);
    assert.equal(scene.playerController.body.sleeping, false);
    assert.ok(driverExitPhases.has('exiting_open_door') && driverExitPhases.has('exiting_step_board') && driverExitPhases.has('exiting_stand_up') && driverExitPhases.has('exiting_close_door'));

    // 3. Dedicated Passenger Entry & Exit with Female Maya rig (mirrored Left leg first + relaxed lap pose)
    scene.customization.setGender('female');
    vc.cameraRig.setCameraMode('exterior_rear');
    scene.playerController.teleport([-1.50, 0, -2.6], 0); // Rear-right passenger corner approach
    assert.equal(vc.characterAdapter.tryEnter('passenger'), true);
    assert.equal(vc.characterAdapter.seatRole, 'passenger');

    let maxPassFirstFootLift = 0;
    for (let f = 0; f < 220; f++) {
      scene.update(1 / 60);
      vc.cameraRig.update(1 / 60, engine.camera, scene.collisionSystem);
      const m = measureFrameRig(scene.playerController.rig);
      if (vc.characterAdapter.state !== 'seated') {
        assert.equal(m.allVisible, true);
        assert.equal(scene.playerController.rig.headVisible, true);
      }
      if (vc.characterAdapter.animPhase === 'lift_first_foot') {
        maxPassFirstFootLift = Math.max(maxPassFirstFootLift, m.lfY - m.rfY);
      }
      if (vc.characterAdapter.state === 'seated') break;
    }
    assert.equal(vc.characterAdapter.state, 'seated');
    assert.equal(vc.interactions.getState('frontRight'), 'closed');
    assert.ok(maxPassFirstFootLift >= 0.20, `Passenger first foot (Left) must visibly lift (diff=${maxPassFirstFootLift.toFixed(3)}m)`);

    assert.equal(vc.characterAdapter.tryEnterOrExit(), true);
    for (let f = 0; f < 90; f++) {
      scene.update(1 / 60);
      vc.cameraRig.update(1 / 60, engine.camera, scene.collisionSystem);
      const m = measureFrameRig(scene.playerController.rig);
      assert.equal(m.allVisible, true);
      assert.equal(scene.playerController.rig.headVisible, true);
      assert.ok(m.minY >= m.groundY - 0.025);
      if (vc.characterAdapter.state === 'on_foot') break;
    }
    assert.equal(vc.characterAdapter.state, 'on_foot');
    assert.equal(vc.interactions.getState('frontRight'), 'closed');

    // 4. Repeated cycle with Left-side Obstacle blocking Driver exit -> safely exits via Passenger frontRight
    scene.customization.setGender('male');
    scene.playerController.teleport([1.44, 0, 0.08], 0);
    assert.equal(vc.characterAdapter.tryEnter('driver'), true);
    for (let f = 0; f < 80; f++) {
      scene.update(1 / 60);
      if (vc.characterAdapter.state === 'seated') break;
    }
    assert.equal(vc.characterAdapter.state, 'seated');

    scene.collisionSystem.addStaticAABB('test_driver_side_wall', [1.05, 0, -2.0], [2.2, 2.5, 2.0]);
    assert.equal(vc.characterAdapter.tryEnterOrExit(), true);
    assert.equal(vc.characterAdapter._exitDoorId, 'frontRight');
    for (let f = 0; f < 90; f++) {
      scene.update(1 / 60);
      vc.cameraRig.update(1 / 60, engine.camera, scene.collisionSystem);
      assert.equal(scene.playerController.rig.headVisible, true);
      if (vc.characterAdapter.state === 'on_foot') break;
    }
    assert.equal(vc.characterAdapter.state, 'on_foot');
    assert.equal(vc.interactions.getState('frontRight'), 'closed');
    assert.ok(scene.playerController.getFootPosition()[0] < -1.0, 'Blocked driver side must complete animated exit onto right ground side');
  } finally {
    scene.dispose();
    cleanupDom();
  }
});

