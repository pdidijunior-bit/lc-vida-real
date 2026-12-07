import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import { CharacterManager } from '../characters/loader/CharacterManager.js';
import { SKIN_TONE_PALETTE } from '../characters/customization/skinPalette.js';
import { HAIR_COLOR_PALETTE } from '../characters/customization/hairPalette.js';
import {
  HAIR_STYLE_OPTIONS,
  getHairStylesForGender,
  buildHairGeometry
} from '../characters/customization/hairStyles.js';
import { ANIMATION_MANIFEST } from '../characters/animations/animations.js';
import { CairoLCEngineAdapter } from '../integration/cairoLCEngineAdapter.js';
import { AnimationControllerAdapter } from '../integration/animationControllerAdapter.js';

function assertFiniteFloatArray(arr, label) {
  assert.ok(arr && arr.length > 0, `${label} must be non-empty`);
  for (let i = 0; i < arr.length; i++) {
    assert.ok(Number.isFinite(arr[i]), `${label} contains non-finite value at ${i}: ${arr[i]}`);
  }
}

test('CAIRO 3D male & female rigs build 26 bones, skinned parts, and high-res geometry', () => {
  const manager = new CharacterManager(null);

  const male = manager.activeRig;
  assert.equal(male.variant, 'male');
  assert.equal(male.name, 'Kairo');
  assert.equal(male.heightMeters, 1.78);
  assert.equal(male.bones.length, 26);
  assert.equal(male.skinnedMeshes.length, 13);
  assert.ok(male.getTriangleCount() >= 4000, `Expected >= 4000 male tris, got ${male.getTriangleCount()}`);

  const female = manager.setGender('female');
  assert.equal(female.variant, 'female');
  assert.equal(female.name, 'Maya');
  assert.equal(female.heightMeters, 1.69);
  assert.equal(female.bones.length, 26);
  assert.equal(female.skinnedMeshes.length, 14);
  assert.ok(female.getTriangleCount() >= 4000, `Expected >= 4000 female tris, got ${female.getTriangleCount()}`);

  for (const part of [...male.skinnedMeshes, ...female.skinnedMeshes]) {
    assertFiniteFloatArray(part.positions, `${part.name}.positions`);
    assertFiniteFloatArray(part.normals, `${part.name}.normals`);
  }

  manager.dispose();
});

test('CAIRO 3D customization catalog has 14 skin tones, 20 hair colors, and all 57 hair styles build cleanly', () => {
  assert.equal(SKIN_TONE_PALETTE.length, 14);
  assert.equal(HAIR_COLOR_PALETTE.length, 20);

  const maleStyles = getHairStylesForGender('male');
  const femaleStyles = getHairStylesForGender('female');
  assert.equal(maleStyles.length, 26);
  assert.equal(femaleStyles.length, 31);
  assert.equal(HAIR_STYLE_OPTIONS.length, 57);

  for (const s of maleStyles) {
    const geo = buildHairGeometry(s.id, 'male');
    assertFiniteFloatArray(geo.attributes.position.array, `male:${s.id}`);
    geo.dispose();
  }
  for (const s of femaleStyles) {
    const geo = buildHairGeometry(s.id, 'female');
    assertFiniteFloatArray(geo.attributes.position.array, `female:${s.id}`);
    geo.dispose();
  }
});

test('CPU Linear Blend Skinning & 15-clip CharacterAnimator deform mesh vertices without NaNs', () => {
  assert.equal(ANIMATION_MANIFEST.length, 15);
  const manager = new CharacterManager(null);
  const adapter = new CairoLCEngineAdapter(null, manager);
  const animAdapter = new AnimationControllerAdapter(adapter);

  adapter.updateSkinning();
  const restSnap = new Float32Array(adapter.dynamicObjects[0].geometry);

  for (let i = 0; i < 12; i++) {
    animAdapter.update(1 / 60, 'run', {
      horizontalSpeed: 5.5,
      verticalVelocity: 0,
      grounded: true,
      sprint: true
    });
  }

  const animSnap = adapter.dynamicObjects[0].geometry;
  assertFiniteFloatArray(animSnap, 'animated Mesh_Body_Skin');

  let maxDiff = 0;
  for (let i = 0; i < animSnap.length; i += 8) {
    maxDiff = Math.max(
      maxDiff,
      Math.abs(animSnap[i] - restSnap[i]),
      Math.abs(animSnap[i + 1] - restSnap[i + 1]),
      Math.abs(animSnap[i + 2] - restSnap[i + 2])
    );
  }
  assert.ok(maxDiff > 0.02, `Expected skeletal LBS deformation > 0.02m, got ${maxDiff}`);

  manager.dispose();
});

test('Unified /src runtime has zero Three.js / external 3D engine dependencies', () => {
  const srcRoot = path.resolve(process.cwd(), 'src');
  const files = [];
  const walk = dir => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) files.push(full);
    }
  };
  walk(srcRoot);
  assert.ok(files.length > 50, 'Expected full unified source tree under src/');

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.ok(!/from\s+['"]three|@react-three|babylonjs|playcanvas/i.test(content), `Forbidden 3D library import in ${file}`);
  }
});
