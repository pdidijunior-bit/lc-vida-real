import { LCEngine } from './core/LCEngine.js';
import { TalatonaVilaNobre } from './world/talatona-vila-nobre/TalatonaVilaNobre.js';
import { WorldTests } from './world/talatona-vila-nobre/WorldTests.js';
import { PlayerCamera, CAMERA_MODES } from './systems/camera/PlayerCamera.js';
import { InputManager } from './systems/input/InputManager.js';
import { GameHUD } from './systems/ui/GameHUD.js';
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
let physicsDebug = null;
let playerState = null;
let attempt = 0;

function progress(message) {
  if (status) status.textContent = message;
}

function showError(stage, error) {
  console.error(`[LC Engine] Falha na etapa: ${stage}`, error);
  if (loader) {
    loader.classList.remove('hidden');
    loader.classList.add('failed');
    const label = loader.querySelector('[data-loading-message]');
    if (label) label.textContent = 'Não foi possível iniciar o LC Engine.';
  }
  progress('LC ENGINE · FALHA NA INICIALIZAÇÃO');
  if (errorBox) {
    errorBox.hidden = false;
    errorBox.textContent = `Etapa: ${stage}. ${error?.message || error}`;
  }
  if (retry) retry.hidden = false;
}

async function initialize() {
  attempt++;
  if (retry) retry.hidden = true;
  if (errorBox) errorBox.hidden = true;
  if (loader) {
    loader.classList.remove('hidden', 'failed');
    const label = loader.querySelector('[data-loading-message]');
    if (label) label.textContent = 'A preparar o condomínio…';
  }

  let stage = 'preparação';
  try {
    progress('LC ENGINE · A INICIAR…');
    await new Promise(resolve => requestAnimationFrame(resolve));

    stage = 'contexto WebGL';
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
      }
    });
    hud.syncCameraMode(camera.mode);
    hud.syncCameraDistance(camera.distance);

    stage = 'texturas e materiais';
    new Materials(engine).palette();
    await new Promise(resolve => requestAnimationFrame(resolve));

    stage = 'construção do condomínio';
    scene = new TalatonaVilaNobre(engine).initialize();
    hud.setCustomization(scene.customization);

    stage = 'física, personagem e depuração';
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
        scene.playerController?.setCommand(
          cmd,
          camera.yaw,
          camera.mode === CAMERA_MODES.FIRST_PERSON
        );
      }
    });

    // Scene updates traffic, lighting & fixed-step Newtonian PhysicsWorld
    engine.addSystem(scene);

    // Post-physics system updates camera follow/collision, player vitals & live HUD with zero frame lag
    engine.addSystem({
      update(dt) {
        camera.update(dt, scene.playerController, scene.collisionSystem);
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
      }
    });

    // Snap camera cleanly onto player spawn before first render frame
    camera.update(1, scene.playerController, scene.collisionSystem);

    stage = 'validação espacial';
    const validation = WorldTests.validateWorld(scene);
    if (!validation.ok) {
      throw new Error(`Validação falhou: ${validation.failures.join(' | ')}`);
    }

    progress('LC ENGINE · A RENDERIZAR PRIMEIRO FRAME…');
    stage = 'primeiro frame WebGL';
    await engine.renderFirstFrame();
    engine.start();
    progress('LC ENGINE · WEBGL ATIVO');

    if (loader) {
      loader.classList.add('hidden');
      loader.classList.remove('failed');
    }

    const diag = scene.getDiagnostics();
    console.info(
      `[LC Engine] Arranque concluído na tentativa ${attempt}; objetos=${engine.objects.length}; dinâmicos=${engine.dynamicObjects.length}; colisores=${diag.colliders.staticCount}; vivendas=${diag.totalVillas}; lotes_draw=${diag.renderStats.drawCalls}; tris=${diag.renderStats.triangles}.`
    );
  } catch (error) {
    hud?.dispose();
    inputManager?.dispose();
    scene?.dispose();
    engine?.dispose();
    hud = null;
    inputManager = null;
    physicsDebug = null;
    scene = null;
    engine = null;
    showError(stage, error);
  }
}

retry?.addEventListener('click', initialize);
window.addEventListener(
  'pagehide',
  () => {
    hud?.dispose();
    inputManager?.dispose();
    scene?.dispose();
    engine?.dispose();
  },
  { once: true }
);

initialize();
