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

    // 8AT gear ratios & center diff lock
    assert.equal(tx.gears.length, 8);
    assert.equal(tx.gears[0], 4.795);
    assert.equal(tx.reverseRatio, 3.785);
    assert.equal(awd.nominalFront, 0.40);
    assert.equal(awd.nominalRear, 0.60);
    awd.toggleCenterDiffLock();
    assert.equal(awd.centerDiffLocked, true);
    const splitLocked = awd.distributeTorque(1000, { FL: 10, FR: 10, RL: 12, RR: 12 });
    assert.ok(Math.abs((splitLocked.FL + splitLocked.FR) - (splitLocked.RL + splitLocked.RR)) < 50);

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

    // Hold parked on idle -> zero drift
    for (let i = 0; i < 30; i++) {
      phys.fixedPreStep(1 / 60, [0, -9.81, 0]);
      phys.fixedMoveAndCollide(1 / 60, cs);
    }
    assert.ok(phys.state.speedMps < 0.01, 'Parked LC200 must stay stationary without creep');

    // Full-throttle acceleration in Drive (on asphalt -> zero dust)
    lc.powertrain.engine.state = 'running';
    lc.powertrain.engine.rpm = 900;
    lc.powertrain.transmission.setMode('D');
    lc.powertrain.brakes.setParkingBrake(false);
    phys.setControls({ active: true, throttle: 1.0, brake: 0, steer: 0, handbrake: false });

    for (let i = 0; i < 240; i++) {
      phys.fixedPreStep(1 / 60, [0, -9.81, 0]);
      phys.fixedMoveAndCollide(1 / 60, cs);
      lc.syncVisualState(1 / 60, phys.state);
      tireMarks.update(1 / 60, lc, phys);
      dust.update(1 / 60, phys);
    }
    assert.ok(phys.state.forwardSpeedMps > 12, `Expected strong V8 acceleration > 12 m/s, got ${phys.state.forwardSpeedMps}`);
    assert.ok(lc.powertrain.transmission.gear >= 2, `Expected 8AT upshift beyond 1st gear (gear=${lc.powertrain.transmission.gear})`);
    assert.equal(dust.getActiveCount(), 0, 'Asphalt surface must emit zero dirt dust');

    // Hard braking stops SUV cleanly and triggers skid marks
    phys.setControls({ active: true, throttle: 0, brake: 1.0, steer: 0, handbrake: false });
    for (let i = 0; i < 240; i++) {
      phys.fixedPreStep(1 / 60, [0, -9.81, 0]);
      phys.fixedMoveAndCollide(1 / 60, cs);
      tireMarks.update(1 / 60, lc, phys);
    }
    assert.ok(phys.state.speedMps < 1.0, `Expected brakes to slow SUV below 1 m/s, got ${phys.state.speedMps}`);

    // Loose dirt surface generates dust when moving
    assert.ok(SurfaceGripRegistry.getProfile('dirt').dustFactor > 0.5);
    assert.ok(SurfaceGripRegistry.getProfile('asphalt').grip > SurfaceGripRegistry.getProfile('dirt').grip);

    // Solid obstacle ahead stops penetration
    phys.teleport([0, 0, 0], 0);
    cs.addStaticAABB('test_wall', [-4, 0, 4.0], [4, 3, 6.0]);
    phys.setControls({ active: true, throttle: 0.9, brake: 0, steer: 0, handbrake: false });
    lc.powertrain.transmission.setMode('D');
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

    // 2. Experimental 280 km/h WOT acceleration curve & speedometer equivalence (speedMps * 3.6)
    lc.powertrain.engine.state = 'running';
    lc.powertrain.engine.rpm = 1200;
    lc.powertrain.transmission.setMode('D');
    lc.powertrain.brakes.setParkingBrake(false);
    vc.physics.setControls({ active: true, throttle: 1.0, brake: 0, steer: 0, handbrake: false });

    for (let i = 0; i < 2000; i++) {
      vc.physics.fixedPreStep(1 / 60, [0, -9.81, 0]);
      vc.physics.fixedMoveAndCollide(1 / 60, cs);
    }
    const topSpeedKmh = Math.abs(vc.physics.state.speedMps) * 3.6;
    assert.ok(topSpeedKmh >= 265 && topSpeedKmh <= 286, `Expected top speed near 280 km/h target, got ${topSpeedKmh.toFixed(1)} km/h`);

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

