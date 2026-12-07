# Luanda Capital — Unified Architecture

## 1. Overview
Luanda Capital consolidates **CAIRO 3D** (male `Kairo` and female `Maya` articulated character creation and animation system) with **LUANDA CAPITAL OFFICIAL** (`Talatona Vila Nobre`, `LC ENGINE` WebGL 1.0 renderer, and Newtonian physics/collision world) into a single pure ES Module web application with **zero external 3D runtime dependencies** (zero Three.js, PlayCanvas, or Babylon.js).

```
/
├── index.html                        # Unified entry point & HUD / Character Studio markup
├── metadata.json                     # App metadata
├── package.json                      # Express runtime, syntax/lint checks & Node test runner
├── server.js                         # Unified Express server (0.0.0.0:3000)
├── docs/
│   └── ARCHITECTURE.md               # This technical specification
├── exports/
│   ├── MANIFEST.txt                  # Exported file inventory
│   └── luanda-capital-unified.tar.gz # Clean distributable archive
├── backups/
│   ├── original-cairo/               # Untouched reference backup of CAIRO 3D
│   └── original-lc/                  # Untouched reference backup of LC OFFICIAL
└── src/
    ├── main.js                       # Boot sequence, engine loop & HUD bindings
    ├── style.css                     # HUD, joystick, action controls & Character Studio drawer styles
    ├── core/                         # LC ENGINE (WebGL 1.0 Renderer, Math3D, Geometry, Materials)
    ├── characters/                   # Pure zero-Three.js CAIRO 3D character subsystem
    │   ├── shared/                   # Math primitives, buffer geometry primitives, eyes, footwear, LBS runtime
    │   ├── skeleton/                 # 26-bone Male & Female skeleton specs
    │   ├── customization/            # 14 skin tones, 20 hair colors, 57 hair styles + skull fitting
    │   ├── textures/                 # Procedural WebGL CanvasTexture atlas (albedo + normal maps)
    │   ├── materials/                # Renderer-compatible PBR/velvet/normal material factory
    │   ├── male/                     # Approved male character rig (Kairo, 1.78 m)
    │   ├── female/                   # Approved female character rig (Maya, 1.69 m)
    │   ├── animations/               # 15 keyframed clips & procedural locomotion animator
    │   └── loader/                   # CharacterManager (gender & customization coordinator)
    ├── integration/                  # Bridge adapters between CAIRO 3D and LC ENGINE
    │   ├── cairoLCEngineAdapter.js   # Zero-allocation 4-bone CPU LBS -> dynamicObjects
    │   ├── animationControllerAdapter.js # Physics kinematics -> 15-clip skeletal animator
    │   ├── cameraCharacterAdapter.js # Eye/pivot height & 1st-person head culling sync
    │   └── customizationAdapter.js   # UI studio facade syncing rig, physics capsule & camera
    ├── systems/                      # Camera, input, physics world, collision broadphase, PlayerState, UltraBoost & HUD
    │   ├── boost/UltraBoost.js       # Zero-downgrade spatial culling & allocation optimization metrics
    │   ├── player/PlayerState.js     # Saúde, Fome, Energia/Stamina, Stress & unified Intoxicação state
    │   └── ui/WorldMapRenderer.js    # Real-coordinate Canvas2D minimap & interactive full-city map
    ├── world/talatona-vila-nobre/    # 412 residences, 21 facilities, roads, signage, traffic, WorldTests
    └── tests/                        # Automated Node test suite (character, hud_player, physics, ultraboost, world)
```

---

## 2. Execution & Frame Lifecycle
1. **`server.js`** serves static `/src`, `index.html`, `metadata.json`, and `/api/health` on `0.0.0.0:3000`.
2. **`src/main.js`** initializes `LCEngine` (WebGL 1.0), `PlayerCamera`, `PlayerState`, `InputManager`, `GameHUD`, and `TalatonaVilaNobre`.
3. **`TalatonaVilaNobre.initialize()`** constructs terrain, roads, 412 residential villas, 21 refined civic/commercial facilities (`DoorBuilder`, `BuildingPlacement`, `AdministrationBuilding`, `TrafficPoliceHQ`, `HospitalComplex`, etc.), urban signage, full prop/building colliders (`WorldCollidersBuilder` with `noStepUp` & `walkableSurfaces`), `UltraBoost`, and mounts the CAIRO 3D playable character.
4. **`WorldTests.validateWorld(scene)`** runs deterministic spatial, facility, signage, collision, and 26-bone CAIRO rig validation before rendering frame 0.
5. **Per-frame loop** (`LCEngine._frame`):
   - Pre-input system translates keyboard/mouse/touch input (`WASD`, `Shift`, `Space`, `V`, `M`, `P`/`F3`, `G`) into `CharacterController.setCommand(...)` and HUD toggles.
   - `PhysicsWorld.update(dt)` steps at `fixedDt = 1/60` (`fixedPreStep` -> `integrateForces` -> `fixedMoveAndCollide` -> `fixedPostStep` -> `AnimationControllerAdapter.update` -> `CairoLCEngineAdapter.updateSkinning()`).
   - Post-physics system updates `PlayerCamera`, `PlayerState` (sprint stamina drain/regen & fatigue lock), optional `PhysicsDebug`, and `GameHUD` (5 SVG circular vital rings, live real-coordinate minimap, interactive World Map modal, tabbed Settings Drawer).
   - `Lighting.update(dt)` respects `WORLD_CONFIG.timeOfDay.DAY_NIGHT_CYCLE === 'DISABLED'` to hold consistent daytime lighting while keeping day/night & `calculateWindowGlow` intact for future re-enabling.
   - `Renderer.render(...)` applies **LC ULTRA BOOST** (`320m` spatial world-sector frustum culling, LOD culling, same-frame material uniform caching, and zero-allocation frame loops) while preserving 100% of original texture, geometry, material, lighting, and animation fidelity.

---

## 3. Skeleton, CPU Linear Blend Skinning & Animations
- **26-Bone Hierarchy** (`skeletonSpec.js` / `femaleSkeletonSpec.js`):
  `Pelvis -> Spine -> Chest -> Neck -> Head`, `Left/RightShoulder -> UpperArm -> Forearm -> Hand -> Fingers`, `Left/RightThigh -> Calf -> Foot -> Toe`.
- **CPU LBS (`CairoLCEngineAdapter.updateSkinning`)**:
  For each visible skinned mesh part (`13` male parts / `14` female parts including eyelashes), rest-pose `positions` and `normals` are deformed across up to 4 bone influences (with single-bone fast path) using precomputed `bone.skinMatrix = worldMatrix * inverseBindMatrix`, writing directly into a preallocated stride-8 `Float32Array` (`[px, py, pz, nx, ny, nz, u, v]`) without per-frame heap allocations.
- **15 Animation Clips (`ANIMATION_MANIFEST`)**:
  `Idle`, `Walk`, `FastWalk`, `Run` (`6.2 m/s` ref), `Sprint` (`9.2 m/s` ref), `WalkBackward`, `StrafeLeft`, `StrafeRight`, `Jump`, `Fall`, `Land`, `TurnLeft`, `TurnRight`, `StartWalk`, `StopWalk`, sampled with zero-allocation scratch poses plus procedural balance/wind/landing layers.

---

## 4. Extensibility Guide (Modular Expansion)
- **Adding New Clothing or Accessories**:
  Do not modify `maleAnatomyMesh.js` or `femaleAnatomyMesh.js` anatomical geometry. Build a `CharBufferGeometry` (from `src/characters/shared/geometryPrimitives.js`) and attach it to any bone on the active adapter:
  ```js
  scene.playerRig.attachCustomMeshPart('Mesh_Accessory_Hat', hatGeometry, 'Head', hatMaterial, 'head');
  ```
- **Adding New Hair Styles**:
  Add an entry to `HAIR_STYLE_OPTIONS` and a builder case in `buildHairGeometry()` inside `src/characters/customization/hairStyles.js`, using `getHeadFitProfile(gender)` and `enforceHairSkullClearance()` from `hairFitting.js`.
- **Adding New Animations**:
  Append a clip spec to `ANIMATION_MANIFEST` and build keyframes in `src/characters/animations/animations.js`, then map any new locomotion state in `AnimationControllerAdapter.resolveLocomotionState()`.

---

## 5. Verification & Backups
- **Unit & Integration Tests**: Run `npm test` (`character.test.mjs`, `hud_player.test.mjs`, `physics.test.mjs`, `ultraboost.test.mjs`, `world.test.mjs`).
- **Syntax & Lint**: Run `npm run lint` / `npm run build`.
- **Reference Backups & Phase Checkpoints**: Original source snapshots remain under `/backups/original-cairo/` and `/backups/original-lc/`, with verified phase checkpoints (`checkpoint-phase0-baseline` through `checkpoint-phase6-daytime`).
