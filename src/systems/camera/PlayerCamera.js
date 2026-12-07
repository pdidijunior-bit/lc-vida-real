import { Math3D } from '../../core/Math3D.js';

export const CAMERA_MODES = Object.freeze({
  THIRD_PERSON: 'third_person',
  FIRST_PERSON: 'first_person'
});

export class PlayerCamera {
  constructor(options = {}) {
    this.mode = options.mode ?? CAMERA_MODES.THIRD_PERSON;
    this.yaw = options.yaw ?? 0.35;
    this.pitch = options.pitch ?? 0.22;
    this.distance = options.distance ?? 4.5;
    this.minDistance = options.minDistance ?? 2.4;
    this.maxDistance = options.maxDistance ?? 12.0;

    this.pivotHeight3P = options.pivotHeight3P ?? 1.48;
    this.eyeHeight1P = options.eyeHeight1P ?? 1.64;
    this.shoulderOffset = options.shoulderOffset ?? 0.28;
    this.sensitivity = options.sensitivity ?? 0.0042;

    this.position = [0, 3, 5];
    this.target = [0, 1.5, 0];

    this._currentDistance = this.distance;
    this._modeBlend = this.mode === CAMERA_MODES.FIRST_PERSON ? 1 : 0;
    this._smoothedPivot = null;
    this._collided = false;
    this._collisionDistance = this.distance;
  }

  setMode(mode) {
    if (mode !== CAMERA_MODES.THIRD_PERSON && mode !== CAMERA_MODES.FIRST_PERSON) return;
    this.mode = mode;
    if (this.mode === CAMERA_MODES.FIRST_PERSON) {
      this.pitch = Math.max(-1.15, Math.min(1.15, this.pitch));
    } else {
      this.pitch = Math.max(-0.32, Math.min(1.15, this.pitch));
    }
  }

  toggleMode() {
    this.setMode(
      this.mode === CAMERA_MODES.THIRD_PERSON
        ? CAMERA_MODES.FIRST_PERSON
        : CAMERA_MODES.THIRD_PERSON
    );
    return this.mode;
  }

  orbit(dx, dy) {
    this.yaw -= dx * this.sensitivity;
    const minP = this.mode === CAMERA_MODES.FIRST_PERSON ? -1.15 : -0.32;
    const maxP = 1.15;
    this.pitch = Math.max(minP, Math.min(maxP, this.pitch + dy * this.sensitivity));
  }

  zoom(delta) {
    if (this.mode === CAMERA_MODES.FIRST_PERSON) {
      if (delta > 30) {
        this.setMode(CAMERA_MODES.THIRD_PERSON);
      }
      return;
    }
    this.distance = Math.max(
      this.minDistance,
      Math.min(this.maxDistance, this.distance * Math.exp(delta * 0.0009))
    );
  }

  update(dt, controller, collisionSystem = null) {
    const safeDt = Math.min(0.05, Math.max(0, dt));
    const foot = controller?.getVisualFootPosition?.() ?? [0, 0, 0];

    const is1PTarget = this.mode === CAMERA_MODES.FIRST_PERSON ? 1 : 0;
    const blendRate = 1 - Math.exp(-12 * safeDt);
    this._modeBlend += (is1PTarget - this._modeBlend) * blendRate;

    const pivotHeight = this.pivotHeight3P + (this.eyeHeight1P - this.pivotHeight3P) * this._modeBlend;
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    const shoulder = this.shoulderOffset * (1 - this._modeBlend);

    const desiredPivot = [
      foot[0] + rightX * shoulder,
      foot[1] + pivotHeight,
      foot[2] + rightZ * shoulder
    ];

    if (!this._smoothedPivot) {
      this._smoothedPivot = [...desiredPivot];
    } else {
      const followAlpha = 1 - Math.exp(-(18 + this._modeBlend * 18) * safeDt);
      this._smoothedPivot[0] += (desiredPivot[0] - this._smoothedPivot[0]) * followAlpha;
      this._smoothedPivot[1] += (desiredPivot[1] - this._smoothedPivot[1]) * followAlpha;
      this._smoothedPivot[2] += (desiredPivot[2] - this._smoothedPivot[2]) * followAlpha;
    }

    // Hide character head cleanly during 1st-person view to prevent near-plane clipping
    controller?.rig?.setHeadVisible?.(this._modeBlend < 0.55);

    const cp = Math.cos(this.pitch);
    const sp = Math.sin(this.pitch);
    const sy = Math.sin(this.yaw);
    const cy = Math.cos(this.yaw);

    if (this._modeBlend > 0.96) {
      // Pure First-Person view
      const lookDir = [-sy * cp, -sp, -cy * cp];
      this.position = [
        this._smoothedPivot[0] + lookDir[0] * 0.06,
        this._smoothedPivot[1] + lookDir[1] * 0.06,
        this._smoothedPivot[2] + lookDir[2] * 0.06
      ];
      this.target = [
        this.position[0] + lookDir[0] * 10,
        this.position[1] + lookDir[1] * 10,
        this.position[2] + lookDir[2] * 10
      ];
      this._collided = false;
      this._collisionDistance = 0;
      return;
    }

    // Third-person / transitioning camera offset vector (from pivot backward to camera)
    const offsetDir = [sy * cp, sp, cy * cp];
    const desiredDist = this.distance * (1 - this._modeBlend);

    let allowedDist = desiredDist;
    this._collided = false;

    if (collisionSystem && desiredDist > 0.4) {
      const hit = collisionSystem.raycast(this._smoothedPivot, offsetDir, desiredDist + 0.35, {
        cameraOnly: true
      });
      if (hit) {
        allowedDist = Math.max(0.12, Math.min(desiredDist, hit.distance - 0.24));
        this._collided = true;
      }
    }

    // Pull in immediately on wall collision; ease back out smoothly when clear
    const distRate = allowedDist < this._currentDistance ? 28 : 9;
    this._currentDistance += (allowedDist - this._currentDistance) * (1 - Math.exp(-distRate * safeDt));
    this._collisionDistance = this._currentDistance;

    let camX = this._smoothedPivot[0] + offsetDir[0] * this._currentDistance;
    let camY = this._smoothedPivot[1] + offsetDir[1] * this._currentDistance;
    let camZ = this._smoothedPivot[2] + offsetDir[2] * this._currentDistance;

    // Ground clearance check so camera never dips below street/sidewalk surface
    if (collisionSystem) {
      const g = collisionSystem.getGroundInfo(camX, camY, camZ, 2.0);
      const minCamY = g.height + 0.35;
      if (camY < minCamY) camY = minCamY;
    } else if (camY < 0.35) {
      camY = 0.35;
    }

    this.position = [camX, camY, camZ];

    if (this._modeBlend > 0.02) {
      const lookDir = [-sy * cp, -sp, -cy * cp];
      const lookAhead = [
        this._smoothedPivot[0] + lookDir[0] * 10,
        this._smoothedPivot[1] + lookDir[1] * 10,
        this._smoothedPivot[2] + lookDir[2] * 10
      ];
      this.target = [
        this._smoothedPivot[0] + (lookAhead[0] - this._smoothedPivot[0]) * this._modeBlend,
        this._smoothedPivot[1] + (lookAhead[1] - this._smoothedPivot[1]) * this._modeBlend,
        this._smoothedPivot[2] + (lookAhead[2] - this._smoothedPivot[2]) * this._modeBlend
      ];
    } else {
      this.target = [...this._smoothedPivot];
    }
  }

  viewMatrix() {
    return Math3D.lookAt(this.position, this.target);
  }
}
