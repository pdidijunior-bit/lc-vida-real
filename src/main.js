import { LCEngine } from './core/LCEngine.js';
import { TalatonaVilaNobre } from './world/talatona-vila-nobre/TalatonaVilaNobre.js';
import { WorldTests } from './world/talatona-vila-nobre/WorldTests.js';
import { PlayerCamera, CAMERA_MODES } from './systems/camera/PlayerCamera.js';
import { InputManager } from './systems/input/InputManager.js';
import { GameHUD } from './systems/ui/GameHUD.js';
import { VehicleHUD } from './systems/ui/VehicleHUD.js';
import { InventoryHUD } from './systems/ui/InventoryHUD.js';
import { ClientGameSession, formatSecurityReason } from './systems/inventory/ClientGameSession.js';
import { PhysicsDebug } from './systems/physics/PhysicsDebug.js';
import { Materials } from './core/materials/Materials.js';
import { PlayerState } from './systems/player/PlayerState.js';

const canvas = document.getElementById('lc-canvas');
const status = document.getElementById('engine-status');
const loader = document.getElementById('loading');
const errorBox = document.getElementById('engine-error');
const retry = document.getElementById('retry-button');

let engine = null;
let scene = null;
let inputManager = null;
let hud = null;
let vehicleHud = null;
let inventoryHud = null;
let session = null;
let physicsDebug = null;
let playerState = null;
let attempt = 0;
let isInitializing = false;

const STARTUP_TIMEOUT_MS = 25000;

function progress(message) {
  if (status) status.textContent = message;
}

function setLoadingMessage(message) {
  const label = loader?.querySelector?.('[data-loading-message]');
  if (label) label.textContent = message;
}

function nextFrameYield(fallbackMs = 120) {
  return new Promise(resolve => {
    let done = false;
    let rafId = 0;
    let timerId = 0;
    const finish = () => {
      if (done) return;
      done = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
      resolve();
    };
    rafId = requestAnimationFrame(finish);
    timerId = setTimeout(finish, fallbackMs);
  });
}

function cleanupRuntime() {
  inventoryHud?.dispose?.();
  vehicleHud?.dispose?.();
  hud?.dispose?.();
  inputManager?.dispose?.();
  scene?.dispose?.();
  if (TalatonaVilaNobre.current && TalatonaVilaNobre.current !== scene) {
    TalatonaVilaNobre.current.dispose?.();
  }
  engine?.dispose?.();
  inventoryHud = null;
  vehicleHud = null;
  hud = null;
  inputManager = null;
  physicsDebug = null;
  playerState = null;
  scene = null;
  engine = null;
}

function showError(stage, error) {
  console.error(`[LC Engine] Falha na etapa: ${stage}`, error);
  if (loader) {
    loader.classList.remove('hidden');
    loader.classList.add('failed');
  }
  setLoadingMessage('Não foi possível iniciar o LC Engine.');
  progress('LC ENGINE · FALHA NA INICIALIZAÇÃO');
  if (errorBox) {
    errorBox.hidden = false;
    errorBox.textContent = `Etapa: ${stage}. ${error?.message || error}`;
  }
  if (retry) retry.hidden = false;
}

async function initialize() {
  if (isInitializing) return;
  isInitializing = true;
  attempt++;
  cleanupRuntime();

  if (retry) retry.hidden = true;
  if (errorBox) errorBox.hidden = true;
  if (loader) {
    loader.classList.remove('hidden', 'failed');
  }
  setLoadingMessage('A iniciar o motor LC Engine…');

  let stage = 'preparação';
  let watchdogId = 0;
  let completed = false;
  const runId = attempt;

  try {
    watchdogId = setTimeout(() => {
      if (!completed && attempt === runId) {
        isInitializing = false;
        showError(stage, new Error(`Tempo limite excedido (${Math.round(STARTUP_TIMEOUT_MS / 1000)}s) durante "${stage}".`));
      }
    }, STARTUP_TIMEOUT_MS);

    progress('LC ENGINE · A INICIAR…');
    await nextFrameYield();

    stage = 'contexto WebGL';
    setLoadingMessage('A inicializar o contexto WebGL…');
    engine = new LCEngine(canvas);

    stage = 'câmara e entrada';
    const baseSensitivity = 0.0042;
    const camera = new PlayerCamera({
      mode: CAMERA_MODES.THIRD_PERSON,
      yaw: 0.42,
      pitch: 0.22,
      distance: 4.5,
      sensitivity: baseSensitivity
    });
    engine.setCamera(camera);

    playerState = new PlayerState();
    inputManager = new InputManager(canvas);
    session = new ClientGameSession();

    hud = new GameHUD(inputManager, {
      onScaleGridToggle: () => {
        if (!scene) return;
        const active = scene.toggleScaleGrid();
        hud.syncScaleGridState(active);
      },
      onCameraDistanceChange: dist => {
        camera.distance = Math.max(camera.minDistance, Math.min(camera.maxDistance, dist));
      },
      onCameraSensitivityChange: mult => {
        camera.sensitivity = baseSensitivity * mult;
      },
      onDrawerOpen: () => {
        inventoryHud?.setModalOpen(false);
      }
    });
    hud.syncCameraMode(camera.mode);
    hud.syncCameraDistance(camera.distance);

    const handleVehicleLockToggle = async () => {
      const vc = scene?.vehicleManager?.getActiveController?.();
      if (!vc || !scene?.playerController) return;
      const prox = session.getVehicleProximityInfo(vc, scene.playerController);
      const res = await session.toggleVehicleLock(prox.distanceToCenterM);
      if (!res.ok) {
        inventoryHud?.showToast(formatSecurityReason(res.reason), 'warn');
        return;
      }
      vc.setSecurityState({ locked: res.locked, authorized: true });
      vc.vehicle?.lighting?.triggerLockBlink?.(res.locked ? 1 : 2);
      vc.audioEngine?.playLockChime?.(res.locked);
      inventoryHud?.showToast(
        res.locked ? 'LC200 V8 trancado (chave verificada).' : 'LC200 V8 destrancado (chave verificada).',
        'ok'
      );
    };

    const handleVerifiedIgnition = async vc => {
      if (!vc) return;
      const res = await session.verifyIgnition();
      if (!res.allowed) {
        vc.vehicle.powertrain.engine.stopIgnition?.();
        inventoryHud?.showToast(formatSecurityReason(res.reason), 'warn');
        return;
      }
      vc.vehicle.powertrain.engine.toggleIgnition();
    };

    vehicleHud = new VehicleHUD(inputManager, {
      onIgnitionRequest: handleVerifiedIgnition,
      onToast: (msg, tone) => inventoryHud?.showToast(msg, tone)
    });

    inventoryHud = new InventoryHUD(session, inputManager, {
      onBeforeModalOpen: () => hud?.closeDrawers(),
      onLockToggleRequest: handleVehicleLockToggle,
      onUseEffect: (item, consumed) => {
        if (!consumed || !playerState || !item) return;
        if (item.itemId === 'water_bottle') {
          playerState.hunger = Math.min(100, playerState.hunger + 12);
          playerState.stamina = Math.min(100, playerState.stamina + 25);
        } else if (item.itemId === 'medkit_compact') {
          playerState.health = Math.min(100, playerState.health + 45);
          playerState.stress = Math.max(0, playerState.stress - 12);
        }
      }
    });

    stage = 'texturas e materiais';
    setLoadingMessage('A compilar materiais e texturas…');
    new Materials(engine).palette();
    await nextFrameYield();

    stage = 'construção do condomínio';
    setLoadingMessage('A preparar o condomínio…');
    scene = new TalatonaVilaNobre(engine).initialize();
    hud.setCustomization(scene.customization);

    const activeVehicleCtrl = scene.vehicleManager?.getActiveController?.();
    if (activeVehicleCtrl) {
      activeVehicleCtrl.onBlockedEntry = reason => {
        if (reason === 'locked') {
          inventoryHud?.showToast('LC200 V8 trancado. Toque no veículo ou use a chave para destrancar.', 'warn');
        }
      };
    }

    session.onChange(snap => {
      const vc = scene?.vehicleManager?.getActiveController?.();
      if (vc && snap?.vehicle) {
        vc.setSecurityState({
          locked: snap.vehicle.locked,
          authorized: snap.vehicle.authorized && snap.vehicle.hasLinkedKey
        });
      }
    });
    session.fetchState();

    stage = 'física, personagem e depuração';
    setLoadingMessage('A ligar física, câmara e sistemas…');
    physicsDebug = new PhysicsDebug(
      engine,
      scene.physicsWorld,
      scene.collisionSystem,
      scene.playerController
    );
    hud.syncDebugState(false);

    // Pre-input system runs BEFORE scene physics step
    engine.addSystem({
      update() {
        const cmd = inputManager.consumeCommands();
        if (cmd.cameraX !== 0 || cmd.cameraY !== 0) {
          camera.orbit(cmd.cameraX, cmd.cameraY);
        }
        if (cmd.zoomDelta !== 0) {
          camera.zoom(cmd.zoomDelta);
          hud.syncCameraDistance(camera.distance);
        }
        if (cmd.changeCamera) {
          const nextMode = camera.toggleMode();
          hud.syncCameraMode(nextMode);
        }
        if (cmd.toggleDebug) {
          const active = physicsDebug.toggle();
          hud.syncDebugState(active);
        }
        if (cmd.toggleScaleGrid) {
          const active = scene.toggleScaleGrid();
          hud.syncScaleGridState(active);
        }
        if (cmd.toggleMap) {
          hud.toggleWorldMap();
        }
        if (cmd.toggleInventory) {
          inventoryHud?.toggleModal();
        }

        const vc = scene.vehicleManager?.getActiveController?.();
        if (cmd.canvasTap && vc && session.isCanvasTapTargetingVehicle(cmd.canvasTap, canvas, engine, vc)) {
          handleVehicleLockToggle();
        }

        // Handle ignition verification cleanly via server if driver pressed I
        const wantServerIgnition = Boolean(cmd.toggleIgnition && vc?.isControllingVehicle?.());
        const forwardedCmd = wantServerIgnition ? { ...cmd, toggleIgnition: false } : cmd;
        if (wantServerIgnition) {
          handleVerifiedIgnition(vc);
        }

        const controllingVehicle = scene.vehicleManager?.handleCommand(forwardedCmd) ?? false;
        if (controllingVehicle) {
          scene.playerController?.setCommand(
            { ...forwardedCmd, moveX: 0, moveY: 0, jump: false, sprint: false },
            camera.yaw,
            camera.mode === CAMERA_MODES.FIRST_PERSON
          );
        } else {
          scene.playerController?.setCommand(
            forwardedCmd,
            camera.yaw,
            camera.mode === CAMERA_MODES.FIRST_PERSON
          );
        }
      }
    });

    // Scene updates traffic, lighting & fixed-step Newtonian PhysicsWorld
    engine.addSystem(scene);

    // Post-physics system updates camera follow/collision, player vitals & live HUD with zero frame lag
    engine.addSystem({
      update(dt) {
        if (!scene.vehicleManager?.updateCamera(dt, camera)) {
          camera.update(dt, scene.playerController, scene.collisionSystem);
        }
        playerState.update(dt, scene.playerController);
        physicsDebug.update(dt);
        hud.syncPointerLock(inputManager.pointerLocked);
        hud.updateLiveHUD({
          controller: scene.playerController,
          playerState,
          engine,
          scene,
          physicsDebug
        });
        const vc = scene.vehicleManager?.getActiveController?.();
        vehicleHud?.update(vc);
        inventoryHud?.updateContext(vc, scene.playerController);
      }
    });

    // Snap camera cleanly onto player spawn before first render frame
    camera.update(1, scene.playerController, scene.collisionSystem);

    stage = 'validação espacial';
    setLoadingMessage('A validar condomínio e colisões…');
    const validation = WorldTests.validateWorld(scene);
    if (!validation.ok) {
      throw new Error(`Validação falhou: ${validation.failures.join(' | ')}`);
    }

    progress('LC ENGINE · A RENDERIZAR PRIMEIRO FRAME…');
    setLoadingMessage('A renderizar Talatona Vila Nobre…');
    stage = 'primeiro frame WebGL';
    await engine.renderFirstFrame();
    if (attempt !== runId) return;

    completed = true;
    clearTimeout(watchdogId);
    engine.start();
    progress('LC ENGINE · WEBGL ATIVO');

    if (loader) {
      loader.classList.add('hidden');
      loader.classList.remove('failed');
    }

    if (scene.vehicleStartupError) {
      inventoryHud?.showToast('Condomínio iniciado; sistema de veículos em modo de segurança.', 'warn');
    }

    const diag = scene.getDiagnostics();
    console.info(
      `[LC Engine] Arranque concluído na tentativa ${attempt}; objetos=${engine.objects.length}; dinâmicos=${engine.dynamicObjects.length}; colisores=${diag.colliders.staticCount}; vivendas=${diag.totalVillas}; lotes_draw=${diag.renderStats.drawCalls}; tris=${diag.renderStats.triangles}.`
    );
  } catch (error) {
    completed = true;
    clearTimeout(watchdogId);
    cleanupRuntime();
    showError(stage, error);
  } finally {
    clearTimeout(watchdogId);
    isInitializing = false;
  }
}

window.addEventListener('error', evt => {
  if (isInitializing) {
    showError('erro global no arranque', evt.error || evt.message || 'Erro de script');
  }
});

window.addEventListener('unhandledrejection', evt => {
  if (isInitializing) {
    showError('promessa rejeitada no arranque', evt.reason || 'Erro assíncrono');
  }
});

retry?.addEventListener('click', initialize);
window.addEventListener(
  'pagehide',
  () => {
    cleanupRuntime();
  },
  { once: true }
);

initialize();


