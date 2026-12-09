import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PlayerState } from '../systems/player/PlayerState.js';
import {
  worldToMinimap,
  worldToFullMap,
  getPlayerHeadingAngleOnMap
} from '../systems/ui/WorldMapRenderer.js';
import { UrbanLayout } from '../world/talatona-vila-nobre/planning/UrbanLayout.js';

test('PlayerState stamina drains on sprint, enforces fatigue lock hysteresis, and regenerates', () => {
  const ps = new PlayerState({ stamina: 100 });
  let sprintAllowed = true;
  const mockController = {
    state: 'sprint',
    _sprintAllowed: true,
    _input: { sprint: true },
    body: { velocity: [0, 0, -9.2] },
    setSprintAllowed(v) {
      sprintAllowed = v;
      this._sprintAllowed = v;
    }
  };

  // Sprint for 10 seconds -> drains from 100 to <= 1 and locks sprint
  for (let i = 0; i < 100; i++) {
    ps.update(0.1, mockController);
  }
  assert.equal(ps._sprintLocked, true);
  assert.equal(sprintAllowed, false);
  assert.ok(ps.stamina <= 1);

  // Stop moving for 0.4s (still inside 0.55s recovery delay -> remains locked)
  mockController.state = 'idle';
  mockController.body.velocity = [0, 0, 0];
  for (let i = 0; i < 4; i++) {
    ps.update(0.1, mockController);
  }
  assert.equal(ps._sprintLocked, true);

  // Wait another 1.5s at idle -> stamina crosses 16 threshold and unlocks sprint
  for (let i = 0; i < 15; i++) {
    ps.update(0.1, mockController);
  }
  assert.ok(ps.stamina >= 16);
  assert.equal(ps._sprintLocked, false);
  assert.equal(sprintAllowed, true);
});

test('PlayerState unifies alcohol and narcotic levels into intoxication snapshot', () => {
  const ps = new PlayerState({ alcoholLevel: 40, narcoticLevel: 20, health: 95, hunger: 80, stress: 25 });
  const detail = ps.getIntoxicationDetail();
  assert.equal(detail.alcoholLevel, 40);
  assert.equal(detail.narcoticLevel, 20);
  assert.equal(detail.total, 47); // 40 + 20 * 0.35 = 47
  assert.equal(detail.tier, 'Moderada');

  const snap = ps.getSnapshot();
  assert.equal(snap.intoxication, 47);
  assert.equal(snap.health, 95);
  assert.equal(snap.hunger, 80);
  assert.equal(snap.stress, 25);
});

test('WorldMapRenderer maps real coordinates and cardinal headings accurately', () => {
  const playerX = -281.2;
  const playerZ = -205.0;
  const center = worldToMinimap(playerX, playerZ, playerX, playerZ, 112, 260);
  assert.equal(center.x, 56);
  assert.equal(center.y, 56);

  // North (-Z) is up (-Y on canvas); East (+X) is right (+X on canvas)
  const northPt = worldToMinimap(playerX, playerZ - 100, playerX, playerZ, 112, 260);
  const eastPt = worldToMinimap(playerX + 100, playerZ, playerX, playerZ, 112, 260);
  assert.ok(northPt.y < center.y);
  assert.ok(eastPt.x > center.x);

  // Full map places real facilities deterministically inside canvas bounds
  const admin = UrbanLayout.getFacilityById('administration_talatona');
  const hosp = UrbanLayout.getFacilityById('hospital_talatona');
  assert.ok(admin && hosp);
  const pAdmin = worldToFullMap(admin.position.x, admin.position.z, 760, 440);
  const pHosp = worldToFullMap(hosp.position.x, hosp.position.z, 760, 440);
  assert.ok(pAdmin.x > pHosp.x, 'Administration (x=+141) should appear east of Hospital (x=-141)');

  // Cardinal facing angles
  assert.ok(Math.abs(getPlayerHeadingAngleOnMap(Math.PI)) < 1e-6); // Facing North (-Z) -> 0 rad (up)
  assert.ok(Math.abs(getPlayerHeadingAngleOnMap(Math.PI / 2) - Math.PI / 2) < 1e-6); // East (+X) -> +PI/2 (right)
  assert.ok(Math.abs(getPlayerHeadingAngleOnMap(-Math.PI / 2) + Math.PI / 2) < 1e-6); // West (-X) -> -PI/2 (left)
  assert.ok(Math.abs(Math.abs(getPlayerHeadingAngleOnMap(0)) - Math.PI) < 1e-6); // South (+Z) -> +/-PI (down)
});

test('HUD markup keeps clean top bar, 5 SVG rings, settings drawer, and map modal', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  assert.match(html, /id="hud-minimap"/);
  assert.match(html, /id="hud-settings-drawer"/);
  assert.match(html, /id="world-map-modal"/);
  const ringMatches = html.match(/class="vital-ring-card"/g) ?? [];
  assert.equal(ringMatches.length, 5);
  const topBarMatch = html.match(/<div class="hud-top-actions"[\s\S]*?<\/div>/);
  assert.ok(topBarMatch);
  assert.match(topBarMatch[0], /id="btn-character"/);
  assert.match(topBarMatch[0], /id="btn-settings"/);
  assert.doesNotMatch(topBarMatch[0], /id="btn-debug"/);
  assert.doesNotMatch(topBarMatch[0], /id="btn-help"/);
  assert.doesNotMatch(topBarMatch[0], /id="btn-inventory"/);

  // Contextual Driving HUD, Physical H-Pattern Shifter, Passenger Entry, Quick Pockets & Trunk Cargo markup
  assert.match(html, /id="vehicle-hud"/);
  assert.match(html, /id="veh-speed-value"/);
  assert.match(html, /id="veh-rpm-value"/);
  assert.match(html, /id="veh-hgate-knob"/);
  assert.match(html, /data-gear-mode="R"/);
  assert.match(html, /data-gear-mode="6"/);
  assert.match(html, /id="btn-ctx-enter-passenger"/);
  assert.match(html, /id="hud-quick-pockets"/);
  assert.match(html, /id="btn-inventory"/);
  assert.match(html, /id="inventory-modal"/);
  assert.match(html, /id="trunk-cargo-panel"/);
});

test('Startup ES module graph has zero missing imports and shares Materials cache per engine', async () => {
  const path = await import('node:path');
  const files = ['server.js'];
  const walk = dir => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.name.endsWith('.js') || ent.name.endsWith('.mjs')) files.push(full);
    }
  };
  walk('src');

  const missing = [];
  const importRe = /import\s+(?:[\s\S]*?\s+from\s+)?['"](\.[^'"]+)['"]/g;
  for (const file of files) {
    const code = fs.readFileSync(file, 'utf8');
    let m;
    while ((m = importRe.exec(code)) !== null) {
      const target = path.resolve(path.dirname(file), m[1]);
      if (!fs.existsSync(target)) {
        missing.push(`${file} -> ${m[1]}`);
      }
    }
  }
  assert.deepEqual(missing, [], `Broken module imports found: ${missing.join(', ')}`);

  // Verify browser entry dependencies load cleanly via ESM
  const [invMod, vehMod, sessMod, hudMod, inpMod, matMod, libMod] = await Promise.all([
    import('../systems/ui/InventoryHUD.js'),
    import('../systems/ui/VehicleHUD.js'),
    import('../systems/inventory/ClientGameSession.js'),
    import('../systems/ui/GameHUD.js'),
    import('../systems/input/InputManager.js'),
    import('../core/materials/Materials.js'),
    import('../core/Material.js')
  ]);
  assert.equal(typeof invMod.InventoryHUD, 'function');
  assert.equal(typeof vehMod.VehicleHUD, 'function');
  assert.equal(typeof sessMod.ClientGameSession, 'function');
  assert.equal(typeof hudMod.GameHUD, 'function');
  assert.equal(typeof inpMod.InputManager, 'function');

  // Verify Materials deduplicates Textures per engine
  const fakeEngine = {
    gl: { getExtension: () => null, getParameter: () => 1 },
    materials: new libMod.MaterialLibrary()
  };
  const m1 = new matMod.Materials(fakeEngine);
  const m2 = new matMod.Materials(fakeEngine);
  assert.equal(m1, m2);
});


