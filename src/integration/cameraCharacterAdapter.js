/**
 * Synchronizes PlayerCamera heights (1st-person eye height and 3rd-person shoulder pivot)
 * and head visibility blending with the active CAIRO character variant (Kairo / Maya).
 */
export class CameraCharacterAdapter {
  constructor(camera, characterManager, rigAdapter) {
    this.camera = camera ?? null;
    this.characterManager = characterManager ?? null;
    this.rigAdapter = rigAdapter ?? null;
    this.syncCamera();
  }

  setCamera(camera) {
    this.camera = camera;
    this.syncCamera();
  }

  syncCamera() {
    if (!this.camera || !this.characterManager) return;
    const spec = this.characterManager.getCameraSpec();
    this.camera.eyeHeight1P = spec.eyeHeight1P;
    this.camera.pivotHeight3P = spec.pivotHeight3P;
  }

  syncHeadVisibility(modeBlend = 0) {
    this.rigAdapter?.setHeadVisible?.(modeBlend < 0.55);
  }
}
