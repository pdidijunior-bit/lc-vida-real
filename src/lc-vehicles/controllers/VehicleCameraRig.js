import { CAMERA_MODES } from '../../systems/camera/PlayerCamera.js';

export const VEHICLE_CAMERA_MODES = Object.freeze([
  'exterior_rear',
  'exterior_close',
  'interior',
  'driver_seat',
  'cinematic'
]);

export const VEHICLE_CAMERA_LABELS = Object.freeze({
  exterior_rear: 'Traseira Distante',
  exterior_close: 'Traseira Próxima',
  interior: 'Interior Cabine',
  driver_seat: 'Banco Condutor',
  cinematic: 'Cinemática'
});

/**
 * Smooth Vehicle Camera Rig bridging LC ENGINE's PlayerCamera between walking and driving:
 * Supports 5 camera modes:
 * - exterior_rear: Wide 3rd-person chase (~7.4m)
 * - exterior_close: Tight 3rd-person chase (~4.6m)
 * - interior: Cabin dashboard / windshield panoramic angle
 * - driver_seat: Driver eye first-person view (head hidden)
 * - cinematic: Dynamic low sweeping angle
 */
export class VehicleCameraRig {
  constructor(vehicle, physics, charAdapter) {
    this.vehicle = vehicle;
    this.physics = physics;
    this.charAdapter = charAdapter;

    this.modeIndex = 0;
    this.cameraMode = VEHICLE_CAMERA_MODES[0];
    this._wasControlling = false;
    this._savedWalkDist = 4.5;
    this._chaseYawOffset = 0;
    this._eyeScratch = [0, 0, 0];
    this._cabinScratch = [0, 0, 0];
    this._smoothedPivot = null;
    this._cinematicPhase = 0;
  }

  setCameraMode(mode) {
    const idx = VEHICLE_CAMERA_MODES.indexOf(mode);
    if (idx < 0) return this.cameraMode;
    this.modeIndex = idx;
    this.cameraMode = mode;
    return this.cameraMode;
  }

  cycleCameraMode() {
    this.modeIndex = (this.modeIndex + 1) % VEHICLE_CAMERA_MODES.length;
    this.cameraMode = VEHICLE_CAMERA_MODES[this.modeIndex];
    return this.cameraMode;
  }

  getModeLabel() {
    return VEHICLE_CAMERA_LABELS[this.cameraMode] ?? 'Traseira';
  }

  /**
   * Updates PlayerCamera seamlessly during entering / seated / exiting vehicle states.
   * Returns true if camera was driven by vehicle rig, false if normal walking PlayerCamera should run.
   */
  update(dt, camera, collisionSystem) {
    const active = this.charAdapter && this.charAdapter.state !== 'on_foot';
    if (!active) {
      if (this._wasControlling && camera) {
        camera.distance = this._savedWalkDist;
        camera.minDistance = 2.4;
        camera._smoothedPivot = null;
        this._wasControlling = false;
      }
      return false;
    }

    if (!camera) return false;
    const safeDt = Math.min(0.05, Math.max(0, dt));

    if (!this._wasControlling) {
      this._savedWalkDist = camera.distance;
      camera.minDistance = 3.8;
      camera.distance = Math.max(6.4, camera.distance);
      camera.yaw = this.physics.state.yaw + Math.PI;
      camera.pitch = Math.max(0.14, Math.min(0.45, camera.pitch));
      this._smoothedPivot = null;
      this._wasControlling = true;
    }

    const rig = this.charAdapter.playerController?.rig;

    if ((this.cameraMode === 'driver_seat' || this.cameraMode === 'interior' || camera.mode === CAMERA_MODES.FIRST_PERSON) &&
      this.charAdapter.state === 'seated') {
      rig?.setHeadVisible?.(false);
      let eye;
      if (this.cameraMode === 'interior') {
        eye = this.vehicle.bodyNode.localToWorldPoint([0.14, 1.38, -0.22], this._cabinScratch);
      } else {
        eye = this.vehicle.getDriverEyeWorldPosition(this._eyeScratch);
      }

      const cp = Math.cos(camera.pitch);
      const sp = Math.sin(camera.pitch);
      const sy = Math.sin(camera.yaw);
      const cy = Math.cos(camera.yaw);

      if (Math.abs(this.physics.state.yawRate) > 0.04) {
        camera.yaw += this.physics.state.yawRate * safeDt;
      }

      const lookDir = [-sy * cp, -sp, -cy * cp];
      camera.position = [eye[0], eye[1], eye[2]];
      camera.target = [
        eye[0] + lookDir[0] * 12,
        eye[1] + lookDir[1] * 12,
        eye[2] + lookDir[2] * 12
      ];
      return true;
    }

    rig?.setHeadVisible?.(true);

    const speed = this.physics.state.speedMps;
    let targetYaw = camera.yaw;
    let targetPitch = camera.pitch;
    let desiredDist = 7.2;
    let pivotHeight = 1.52;

    if (this.cameraMode === 'exterior_close') {
      desiredDist = 4.65;
      pivotHeight = 1.42;
      if (speed > 1.2 && Math.abs(this.physics.state.yawRate) > 0.01) {
        const behindYaw = this.physics.state.yaw + Math.PI;
        let yDiff = behindYaw - camera.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        camera.yaw += yDiff * Math.min(1, 2.5 * safeDt);
      }
      targetYaw = camera.yaw;
    } else if (this.cameraMode === 'cinematic') {
      this._cinematicPhase += safeDt * 0.42;
      desiredDist = 5.6 + Math.sin(this._cinematicPhase * 0.7) * 0.9;
      pivotHeight = 1.18;
      targetYaw = this.physics.state.yaw + Math.PI + Math.sin(this._cinematicPhase) * 0.55;
      targetPitch = 0.12 + Math.cos(this._cinematicPhase * 0.8) * 0.06;
    } else {
      // exterior_rear
      desiredDist = Math.max(6.8, camera.distance);
      if (speed > 1.2 && Math.abs(this.physics.state.yawRate) > 0.01) {
        const behindYaw = this.physics.state.yaw + Math.PI;
        let yDiff = behindYaw - camera.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        camera.yaw += yDiff * Math.min(1, 2.2 * safeDt);
      }
      targetYaw = camera.yaw;
    }

    const vPos = this.physics.state.position;
    const desiredPivot = [vPos[0], vPos[1] + pivotHeight, vPos[2]];
    if (!this._smoothedPivot) {
      this._smoothedPivot = [...desiredPivot];
    } else {
      const followAlpha = 1 - Math.exp(-14 * safeDt);
      this._smoothedPivot[0] += (desiredPivot[0] - this._smoothedPivot[0]) * followAlpha;
      this._smoothedPivot[1] += (desiredPivot[1] - this._smoothedPivot[1]) * followAlpha;
      this._smoothedPivot[2] += (desiredPivot[2] - this._smoothedPivot[2]) * followAlpha;
    }

    const cp = Math.cos(targetPitch);
    const sp = Math.sin(targetPitch);
    const sy = Math.sin(targetYaw);
    const cy = Math.cos(targetYaw);
    const offsetDir = [sy * cp, sp, cy * cp];

    const speedStretch = Math.min(1.6, speed * 0.032);
    let finalDist = desiredDist + speedStretch;
    if (collisionSystem) {
      const hit = collisionSystem.raycast(this._smoothedPivot, offsetDir, finalDist + 0.4, { cameraOnly: true });
      if (hit) {
        finalDist = Math.max(2.6, Math.min(finalDist, hit.distance - 0.3));
      }
    }

    let camX = this._smoothedPivot[0] + offsetDir[0] * finalDist;
    let camY = this._smoothedPivot[1] + offsetDir[1] * finalDist;
    let camZ = this._smoothedPivot[2] + offsetDir[2] * finalDist;

    if (collisionSystem) {
      const g = collisionSystem.getGroundInfo(camX, camY, camZ, 2.0);
      if (camY < g.height + 0.45) camY = g.height + 0.45;
    }

    camera.position = [camX, camY, camZ];
    camera.target = [...this._smoothedPivot];
    return true;
  }
}
