# Luanda Capital — Unified Architecture

## 1. Overview
Luanda Capital consolidates **CAIRO 3D** (male `Kairo` and female `Maya` articulated character creation and animation system), **LUANDA CAPITAL OFFICIAL** (`Talatona Vila Nobre`, `LC ENGINE` WebGL 1.0 renderer, and Newtonian physics/collision world), and **LC-VEHICLES** (led by the flagship **Toyota Land Cruiser 200 V8 VX-R**, 2021 US-Spec URJ200 5.7L `3UR-FE`) into a pure ES Module web application with **zero external 3D runtime dependencies** (zero Three.js, PlayCanvas, or Babylon.js).

```
/
├── index.html                        # Unified entry point, HUD, Driving HUD & Inventory Modal markup
├── metadata.json                     # App metadata
├── package.json                      # Express runtime, syntax/lint checks & Node test runner
├── server.js                         # Unified Express server (0.0.0.0:3000) + /api/* vehicle security & inventory routes
├── docs/
│   └── ARCHITECTURE.md               # Technical architecture specification
└── src/
    ├── main.js                       # Boot sequence, engine loop, server session sync & HUD bindings
    ├── style.css                     # HUD, Driving HUD, Quick Pockets, Inventory Modal & Studio styles
    ├── core/                         # LC ENGINE (WebGL 1.0 Renderer + dual-projector spotlight shader, Math3D, Geometry, Materials)
    ├── server/                       # Authoritative VehicleSecurityStore (key ownership, lock verification, 3 inventories)
    ├── characters/                   # Pure zero-Three.js CAIRO 3D character subsystem (26-bone LBS)
    ├── integration/                  # Bridge adapters between CAIRO 3D and LC ENGINE
    ├── lc-vehicles/                  # LC-VEHICLES modular automotive engineering system
    │   ├── core/                     # VehicleNode, MeshBuilder (curved lofted shells & wheel cutouts), VehicleBase, VehicleManager
    │   ├── resource-management/      # Shared vehicle geometry/material cache & disposal
    │   ├── physics/                  # 60Hz VehiclePhysics, SuspensionSystem, TireModel, VehicleCollision (OBB)
    │   ├── interactions/             # Door, bonnet & split tailgate hinge kinematics + obstacle blocking
    │   ├── character-integration/    # CAIRO 3D step-up entry, steering-wheel grip seating pose & safe obstacle-aware exit
    │   ├── controllers/              # VehicleController & VehicleCameraRig (3P chase + 1P driver cabin)
    │   ├── environment/              # SurfaceGripRegistry, TireMarksSystem, VehicleDustSystem, ExhaustEffects
    │   ├── audio/                    # Procedural Web Audio V8 synthesizer, lock chimes, horn, door latch & tire scrub
    │   └── vehicles/land-cruiser-200/# 2021 US-Spec 5.7L V8 VX-R: curved profile & shell, interior, wheels, 3UR-FE, 8AT, 4WD, DW/4-link
    ├── systems/                      # Camera, input, physics world, collision, PlayerState, ClientGameSession, UltraBoost & HUDs
    └── tests/                        # Automated Node test suite (character, hud_player, physics, security_inventory, ultraboost, world, vehicles)
```

---

## 2. LC-VEHICLES & Toyota Land Cruiser 200 V8 Engineering
- **Reference Specification (`LC200Spec.js` & `LC200BodyProfile.js`)**:
  - Length `4.950 m`, Width `1.980 m`, Height `1.880 m`, Wheelbase `2.850 m`, Front/Rear Track `1.650 m / 1.645 m`, Curb Mass `2,640 kg`.
  - Continuous lofted `curvedPanelShell` bodywork with sculpted wheel-arch cutouts, open-bottom wheel wells, wrap-around bumpers, curved tumblehome glass, and compound roof crown.
  - Tires: `285/50R20 112V M+S` (`0.793 m` diameter) with curved procedural sidewall arc lettering, sculpted 10-spoke alloy rims, rotating cross-drilled rotors, and stationary brake calipers.
- **Powertrain (`Engine3URFE`, `Transmission8Speed`, `Drivetrain4WD`, `SteeringSystem`, `BrakingSystem`)**:
  - `3UR-FE` 5.7L DOHC V8 (`381 hp @ 5,600 RPM`, `401 lb-ft / 543.7 N·m @ 3,600 RPM`), paired with configurable experimental `280 km/h` performance calibration and real Newtonian `speedMps * 3.6` speedometer telemetry.
  - `AE80F` 8-speed automatic (`[4.795, 2.811, 1.844, 1.429, 1.213, 1.000, 0.817, 0.672]`, Rev `3.785`, Final `3.307`, Low Range `2.618`) with fluid torque converter lockup.
  - Full-time 4WD Torsen center differential (`40/60` F/R nominal + lockable `50/50`), Ackermann front steering, and 64/36 ABS braking.
- **Headlight Projection & Lighting**:
  - WebGL 1.0 dual-projector forward spotlight shader (`uHeadlightPosL/R`, `uHeadlightDir`, `uHeadlightIntensity`, `uHeadlightRange`) casting real light onto streets and buildings in `LOW` / `HIGH` beam modes, plus turn signals, brake lights, reverse lamps, hazards, and lock/unlock indicator blinks.
- **Server-Verified Security & Three Inventories**:
  - `VehicleSecurityStore` (`server.js` API `/api/state`, `/api/vehicle/lock-toggle`, `/api/vehicle/ignition-check`, `/api/inventory/transfer`, `/api/inventory/pocket-lock`, `/api/inventory/use`) validates exact key ownership, proximity distance (`<= 6.5m`), and physical rear-trunk access (`outsideVehicle && nearRearTrunk <= 3.6m && tailgateOpen && !locked`).
  - `InventoryHUD` renders the 5 lockable (`🔒`/`🔓`) quick pockets, main RPG player inventory (`30 kg`), and physically gated vehicle trunk cargo (`180 kg`).

---

## 3. Vehicle & Inventory Controls
- **Click / Tap on LC200 (in world)** or **Key Item**: Server-verified Lock / Unlock (`<= 6.5 m`).
- **`E` / `F`**: Enter or obstacle-safe exit driver seat (blocked when locked).
- **`R`**: Open/close nearest door, hood, or split tailgate (required to access trunk cargo).
- **`B` / Mochila**: Open Main Inventory, Quick Pockets (`🔒`/`🔓`), and Physical Trunk Cargo.
- **`W` / `S` / `A` / `D`** (or Arrow keys): Accelerate, brake/reverse, and Ackermann steering while driving.
- **`Space`**: Parking / handbrake while inside vehicle.
- **`V`**: Toggle 3rd-person chase camera / 1st-person driver cockpit view.
- **`I` / `U` / `H`**: Server-verified ignition start/stop (`I`), 4WD Center Diff Lock (`U`), Horn (`H`).
- **`L` / `K` / `[` / `]` / `X`**: Cycle headlights (`L`), high beam (`K`), left/right turn signals (`[` / `]`), hazards (`X`).

---

## 4. Verification
Run `npm test`, `npm run lint`, and `npm run build`.
