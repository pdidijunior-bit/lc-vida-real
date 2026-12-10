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
import { PurchaseManager } from './systems/commerce/PurchaseManager.js';
import { SecurityPanel } from './systems/security/SecurityPanel.js';
import { InteriorCustomizationUI } from './systems/ui/InteriorCustomizationUI.js';

const canvas = document.getElementById('lc-canvas');
const status = document.getElementById('engine-status');
const loader = document.getElementById('loading');
const errorBox = document.getElementById('engine-error');
const retry = document.getElementById('retry-button');
const promptBtn = document.getElementById('hud-interaction-prompt');
const promptLabelEl = document.getElementById('hud-interaction-label');

let engine = null;
let scene = null;
let inputManager = null;
let hud = null;
let vehicleHud = null;
let inventoryHud = null;
let purchaseManager = null;
let securityPanel = null;
let interiorCustomUI = null;
let activeCamera = null;
let session = null;
let physicsDebug = null;
let playerState = null;
let attempt = 0;
let isInitializing = false;

const STAGE_STALL_TIMEOUT_MS = 30000;
const STARTUP_TIMEOUT_MS = 120000;

function progress(message) {
  if (status) status.textContent = message;
}

function setLoadingMessage(message) {
  const label = loader?.querySelector?.('[data-loading-message]');
  if (label) label.textContent = message;
}

function nextFrameYield(fallbackMs = 16) {
  return new Promise(resolve => {
    if (typeof document !== 'undefined' && document.hidden && typeof MessageChannel !== 'undefined') {
      const ch = new MessageChannel();
      ch.port1.onmessage = () => resolve();
      ch.port2.postMessage(null);
      return;
    }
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
  interiorCustomUI?.dispose?.();
  purchaseManager?.dispose?.();
  securityPanel?.dispose?.();
  inventoryHud?.dispose?.();
  vehicleHud?.dispose?.();
  hud?.dispose?.();
  inputManager?.dispose?.();
  scene?.dispose?.();
  if (TalatonaVilaNobre.current && TalatonaVilaNobre.current !== scene) {
    TalatonaVilaNobre.current.dispose?.();
  }
  engine?.dispose?.();
  interiorCustomUI = null;
  purchaseManager = null;
  securityPanel = null;
  inventoryHud = null;
  vehicleHud = null;
  hud = null;
  inputManager = null;
  activeCamera = null;
  physicsDebug = null;
  playerState = null;
  scene = null;
  engine = null;
  if (promptBtn) promptBtn.hidden = true;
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
  let stageWatchdogId = 0;
  let hardWatchdogId = 0;
  let completed = false;
  let aborted = false;
  const runId = attempt;

  const armStageWatchdog = (ms = STAGE_STALL_TIMEOUT_MS) => {
    if (stageWatchdogId) clearTimeout(stageWatchdogId);
    if (completed || aborted || attempt !== runId) return;
    stageWatchdogId = setTimeout(() => {
      if (!completed && !aborted && attempt === runId) {
        aborted = true;
        isInitializing = false;
        cleanupRuntime();
        showError(stage, new Error(`Tempo limite excedido (${Math.round(ms / 1000)}s) durante "${stage}".`));
      }
    }, ms);
  };

  const setStage = (nextStage, message = null, ms = STAGE_STALL_TIMEOUT_MS) => {
    stage = nextStage;
    if (message) setLoadingMessage(message);
    armStageWatchdog(ms);
  };

  try {
    hardWatchdogId = setTimeout(() => {
      if (!completed && !aborted && attempt === runId) {
        aborted = true;
        isInitializing = false;
        cleanupRuntime();
        showError(stage, new Error(`Tempo limite global excedido (${Math.round(STARTUP_TIMEOUT_MS / 1000)}s) durante "${stage}".`));
      }
    }, STARTUP_TIMEOUT_MS);

    armStageWatchdog(STAGE_STALL_TIMEOUT_MS);
    progress('LC ENGINE · A INICIAR…');
    await nextFrameYield();
    if (aborted || attempt !== runId) return;

    setStage('contexto WebGL', 'A inicializar o contexto WebGL…');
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
    activeCamera = camera;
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
        purchaseManager?.close();
        securityPanel?.close();
        interiorCustomUI?.close();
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
      onBeforeModalOpen: () => {
        hud?.closeDrawers();
        purchaseManager?.close();
        securityPanel?.close();
        interiorCustomUI?.close();
      },
      onLockToggleRequest: handleVehicleLockToggle,
      onPropertyKeyUse: async keyItem => {
        if (!scene?.propertyDoorManager || !scene?.playerController) return;
        let res = scene.propertyDoorManager.useKeyOnNearestDoor(
          keyItem,
          scene.playerController,
          session.playerId
        );
        if (!res.ok && res.reason === 'out_of_property_range' && scene.garageManager) {
          const garageRes = scene.garageManager.useKeyOnNearestGarage(
            keyItem,
            scene.playerController,
            scene.vehicleManager?.getActiveController?.(),
            session.playerId
          );
          if (garageRes.ok || garageRes.reason !== 'not_near_garage') {
            res = garageRes;
          }
        }
        if (!res.ok) {
          inventoryHud?.showToast(formatSecurityReason(res.reason), 'warn');
          return;
        }
        await session.togglePropertyLock({
          propertyId: res.propertyId,
          keyInstanceId: keyItem.instanceId,
          distanceM: res.distanceM ?? 0,
          forceLocked: res.locked
        });
        inventoryHud?.showToast(
          res.locked
            ? `Vivenda ${res.propertyId} trancada com chave exclusiva.`
            : `Vivenda ${res.propertyId} destrancada com chave exclusiva.`,
          'ok'
        );
      },
      onUseEffect: (item, consumed) => {
        if (!consumed || !item) return;
        if (item.itemId === 'repair_kit') {
          const vc = scene?.vehicleManager?.getActiveController?.();
          if (vc) {
            const newHealth = vc.repairVehicle(45);
            inventoryHud?.showToast(`LC200 V8 reparado — estado mecânico: ${Math.round(newHealth)}%.`, 'ok');
          }
          return;
        }
        if (!playerState) return;
        if (item.itemId === 'water_bottle') {
          playerState.hunger = Math.min(100, playerState.hunger + 12);
          playerState.stamina = Math.min(100, playerState.stamina + 25);
        } else if (item.itemId === 'soda_can') {
          playerState.hunger = Math.min(100, playerState.hunger + 16);
          playerState.stamina = Math.min(100, playerState.stamina + 18);
        } else if (item.itemId === 'adrenaline') {
          playerState.stamina = Math.min(100, playerState.stamina + 50);
          playerState.stress = Math.max(0, playerState.stress - 10);
        } else if (item.itemId === 'cigarette') {
          playerState.stress = Math.max(0, playerState.stress - 22);
          playerState.applyNarcotics?.(4);
        } else if (item.itemId === 'medkit_compact') {
          playerState.health = Math.min(100, playerState.health + 45);
          playerState.stress = Math.max(0, playerState.stress - 12);
        }
      }
    });

    setStage('texturas e materiais', 'A compilar materiais e texturas…');
    await new Materials(engine).paletteAsync(async () => {
      armStageWatchdog();
      await nextFrameYield(16);
    });
    if (aborted || attempt !== runId) return;

    setStage('construção do condomínio', 'A preparar o condomínio…');
    scene = await new TalatonaVilaNobre(engine).initializeAsync(async () => {
      armStageWatchdog();
      await nextFrameYield(16);
    });
    if (aborted || attempt !== runId) return;
    hud.setCustomization(scene.customization);
    await nextFrameYield(16);
    if (aborted || attempt !== runId) return;

    purchaseManager = new PurchaseManager(session, {
      audioEngine: scene.vehicleAudio,
      onToast: (msg, tone) => inventoryHud?.showToast(msg, tone),
      onBeforeOpen: () => {
        hud?.closeDrawers();
        inventoryHud?.setModalOpen(false);
        securityPanel?.close();
        interiorCustomUI?.close();
      }
    });

    securityPanel = new SecurityPanel(scene.propertySecurity, scene.gateController, {
      audioEngine: scene.vehicleAudio,
      onToast: (msg, tone) => inventoryHud?.showToast(msg, tone),
      onBeforeOpen: () => {
        hud?.closeDrawers();
        inventoryHud?.setModalOpen(false);
        purchaseManager?.close();
        interiorCustomUI?.close();
      }
    });

    interiorCustomUI = new InteriorCustomizationUI({
      interiorRegistry: scene.interiorRegistry,
      interiorLoader: scene.interiorLoader,
      propertyDoorManager: scene.propertyDoorManager,
      session,
      onToast: (msg, tone) => inventoryHud?.showToast(msg, tone),
      onBeforeOpen: () => {
        hud?.closeDrawers();
        inventoryHud?.setModalOpen(false);
        purchaseManager?.close();
        securityPanel?.close();
      }
    });

    const activeVehicleCtrl = scene.vehicleManager?.getActiveController?.();
    if (activeVehicleCtrl) {
      activeVehicleCtrl.onBlockedEntry = reason => {
        if (reason === 'locked') {
          inventoryHud?.showToast('LC200 V8 trancado. Toque no veículo ou use a chave para destrancar.', 'warn');
        }
      };
      activeVehicleCtrl.onIgnitionNeeded = () => {
        inventoryHud?.showToast('Ligue a ignição com a chave [I] ou no botão START para conduzir.', 'warn');
      };
      activeVehicleCtrl.onShiftBlocked = reason => {
        if (reason === 'clutch_required') {
          inventoryHud?.showToast('Pressione a embraiagem [C] ou pedal EMB. para mudar de marcha.', 'warn');
        } else if (reason === 'shift_blocked_speed_reverse') {
          inventoryHud?.showToast('Trave antes de engrenar Marcha-atrás (R).', 'warn');
        } else if (reason === 'shift_blocked_speed_forward') {
          inventoryHud?.showToast('Imobilize o SUV antes de engrenar marcha à frente.', 'warn');
        } else if (reason === 'downshift_overrev') {
          inventoryHud?.showToast('Rotação demasiado alta para reduzir esta mudança.', 'warn');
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
      if (snap?.properties) {
        scene?.propertyDoorManager?.syncFromServerSnapshot(snap.properties);
        interiorCustomUI?.updateAvailability();
        interiorCustomUI?.render();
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
        const vc = scene.vehicleManager?.getActiveController?.();
        const inVehicle = Boolean(vc?.isControllingVehicle?.());
        const anyModalOpen = Boolean(
          inventoryHud?.isModalOpen?.() ||
          purchaseManager?.isOpen?.() ||
          securityPanel?.isOpen?.() ||
          interiorCustomUI?.isOpen?.()
        );
        scene.setInteractionModalOpen(anyModalOpen);

        if (cmd.cameraX !== 0 || cmd.cameraY !== 0) {
          camera.orbit(cmd.cameraX, cmd.cameraY);
        }
        if (cmd.zoomDelta !== 0) {
          camera.zoom(cmd.zoomDelta);
          hud.syncCameraDistance(camera.distance);
        }
        if (cmd.changeCamera && !inVehicle) {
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

        if (cmd.quickSlot >= 0 && !inVehicle && !anyModalOpen) {
          inventoryHud?.triggerQuickSlot(cmd.quickSlot);
        }

        if (cmd.canvasTap && vc && session.isCanvasTapTargetingVehicle(cmd.canvasTap, canvas, engine, vc)) {
          handleVehicleLockToggle();
        }

        // Priority [E] interaction for stores & residential panels on foot
        const activePrompt = scene.getInteractionPrompt?.() ?? null;
        let consumedInteract = false;
        if (cmd.interact && !inVehicle && activePrompt) {
          consumedInteract = triggerActivePrompt(activePrompt);
        }

        // Handle ignition verification cleanly via server if driver pressed I
        const wantServerIgnition = Boolean(cmd.toggleIgnition && inVehicle);
        const forwardedCmd = {
          ...cmd,
          interact: consumedInteract ? false : cmd.interact,
          toggleIgnition: wantServerIgnition ? false : cmd.toggleIgnition
        };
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
        vehicleHud?.update(vc, dt);
        inventoryHud?.updateContext(vc, scene.playerController);
        interiorCustomUI?.updateAvailability();

        if (promptBtn) {
          const anyModalOpen = Boolean(
            inventoryHud?.isModalOpen?.() ||
            purchaseManager?.isOpen?.() ||
            securityPanel?.isOpen?.() ||
            interiorCustomUI?.isOpen?.()
          );
          const prompt = !anyModalOpen ? scene.getInteractionPrompt?.() : null;
          promptBtn.hidden = !prompt;
          if (prompt && promptLabelEl) {
            promptLabelEl.textContent = prompt.label;
          }
        }
      }
    });

    // Snap camera cleanly onto player spawn before first render frame
    camera.update(1, scene.playerController, scene.collisionSystem);

    setStage('validação espacial', 'A validar condomínio e colisões…');
    const validation = WorldTests.validateWorld(scene);
    if (!validation.ok) {
      throw new Error(`Validação falhou: ${validation.failures.join(' | ')}`);
    }

    setStage('preparação de lotes WebGL', 'A preparar geometria estática WebGL…');
    if (!engine.renderer.batches) {
      await engine.renderer.buildBatchesAsync(engine.objects, async () => {
        armStageWatchdog();
        await nextFrameYield(16);
      });
    }
    if (aborted || attempt !== runId) return;
    await nextFrameYield(16);
    if (aborted || attempt !== runId) return;

    progress('LC ENGINE · A RENDERIZAR PRIMEIRO FRAME…');
    setStage('primeiro frame WebGL', 'A renderizar Talatona Vila Nobre…', 35000);
    await engine.renderFirstFrame(30000);
    if (aborted || attempt !== runId) return;

    completed = true;
    clearTimeout(stageWatchdogId);
    clearTimeout(hardWatchdogId);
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
    if (aborted) return;
    completed = true;
    clearTimeout(stageWatchdogId);
    clearTimeout(hardWatchdogId);
    cleanupRuntime();
    showError(stage, error);
  } finally {
    clearTimeout(stageWatchdogId);
    clearTimeout(hardWatchdogId);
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

function triggerActivePrompt(activePrompt) {
  if (!activePrompt) return false;
  if (activePrompt.kind === 'store' && activePrompt.attendant) {
    purchaseManager?.open({
      id: activePrompt.attendant.facilityId,
      name: activePrompt.attendant.facilityName,
      category: activePrompt.attendant.facilityCategory
    });
    return true;
  }
  if (activePrompt.kind === 'property_security' && activePrompt.propertyId) {
    securityPanel?.open(activePrompt.propertyId);
    return true;
  }
  if (
    activePrompt.kind === 'property_door_enter' ||
    activePrompt.kind === 'property_door_exit' ||
    activePrompt.kind === 'interior_room_door'
  ) {
    const keyItems = session?.getAllCarriedItems?.() ?? [];
    const res = scene?.propertyDoorManager?.interactWithPrompt(
      scene.playerController,
      session?.playerId ?? 'player_kairo_01',
      keyItems
    );
    if (!res?.ok) {
      inventoryHud?.showToast(formatSecurityReason(res?.reason || 'property_locked'), 'warn');
      return true;
    }
    if (res.action === 'entered') {
      if (activeCamera) {
        activeCamera.yaw = res.interior?.interiorSpawnYaw ?? activeCamera.yaw;
        activeCamera.update(1, scene.playerController, scene.collisionSystem);
      }
      interiorCustomUI?.updateAvailability();
      inventoryHud?.showToast(`Entrou na Vivenda ${res.propertyId}. Prima [H] para personalizar o interior.`, 'ok');
    } else if (res.action === 'exited') {
      if (activeCamera) {
        activeCamera.yaw = res.returnWorldYaw ?? activeCamera.yaw;
        activeCamera.update(1, scene.playerController, scene.collisionSystem);
      }
      interiorCustomUI?.updateAvailability();
      inventoryHud?.showToast(`Saiu para o exterior da Vivenda ${res.propertyId}.`, 'ok');
    }
    return true;
  }
  if (activePrompt.kind === 'garage_door_open' || activePrompt.kind === 'garage_door_close') {
    const keyItems = session?.getAllCarriedItems?.() ?? [];
    const vc = scene?.vehicleManager?.getActiveController?.();
    const res = scene?.garageManager?.interactWithPrompt(
      scene.playerController,
      vc,
      session?.playerId ?? 'player_kairo_01',
      keyItems
    );
    if (!res?.ok) {
      inventoryHud?.showToast(formatSecurityReason(res?.reason || 'property_locked'), 'warn');
      return true;
    }
    inventoryHud?.showToast(
      res.doorOpen
        ? `Portão da garagem da Vivenda ${res.propertyId} aberto.`
        : `Portão da garagem da Vivenda ${res.propertyId} fechado.`,
      'ok'
    );
    return true;
  }
  return false;
}

window.addEventListener('keydown', evt => {
  if (evt.repeat) return;
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (evt.key.toLowerCase() !== 'h') return;
  const vc = scene?.vehicleManager?.getActiveController?.();
  if (vc?.isControllingVehicle?.()) return;
  if (!scene?.interiorLoader?.isLoaded?.()) return;
  if (inventoryHud?.isModalOpen?.() || purchaseManager?.isOpen?.() || securityPanel?.isOpen?.()) return;
  interiorCustomUI?.toggle();
});

retry?.addEventListener('click', initialize);
promptBtn?.addEventListener('click', () => {
  const prompt = scene?.getInteractionPrompt?.();
  if (!prompt) return;
  triggerActivePrompt(prompt);
});
window.addEventListener(
  'pagehide',
  () => {
    cleanupRuntime();
  },
  { once: true }
);

initialize();


