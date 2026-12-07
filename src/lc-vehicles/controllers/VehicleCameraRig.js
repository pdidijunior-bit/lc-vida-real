import { CAMERA_MODES } from '../../systems/camera/PlayerCamera.js';

/**
 * Smooth Vehicle Camera Rig bridging LC ENGINE's PlayerCamera between walking and driving:
 * - 3rd Person Chase Camera: Orbitable behind vehicle with subtle heading follow & wall collision raycast
 * - 1st Person Driver Cabin Camera: Locked inside driver eye point looking through windshield with steering wheel & needles visible
 */
export class VehicleCameraRig {
  constructor(vehicle, physics, charAdapter) {
    this.vehicle = vehicle;
    this.physics = physics;
    this.charAdapter = charAdapter;

    this._wasControlling = false;
    this._savedWalkDist = 4.5;
    this._chaseYawOffset = 0;
    this._eyeScratch = [0, 0, 0];
    this._smoothedPivot = null;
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
      camera.minDistance = 4.2;
      camera.distance = Math.max(6.4, camera.distance);
      // Orient chase camera behind vehicle (+Z forward -> camera looks from -Z, so yaw = vehYaw + PI)
      camera.yaw = this.physics.state.yaw + Math.PI;
      camera.pitch = Math.max(0.14, Math.min(0.45, camera.pitch));
      this._smoothedPivot = null;
      this._wasControlling = true;
    }

    const rig = this.charAdapter.playerController?.rig;

    if (camera.mode === CAMERA_MODES.FIRST_PERSON && this.charAdapter.state === 'seated') {
      // Hide driver head cleanly inside cockpit to avoid near-plane intersection
      rig?.setHeadVisible?.(false);
      const eye = this.vehicle.getDriverEyeWorldPosition(this._eyeScratch);

      const cp = Math.cos(camera.pitch);
      const sp = Math.sin(camera.pitch);
      const sy = Math.sin(camera.yaw);
      const cy = Math.cos(camera.yaw);

      // Gentle turn-in yaw alignment as vehicle corners when player isn't fighting orbit
      const targetYaw = this.physics.state.yaw + Math.PI;
      let diff = targetYaw - camera.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      if (Math.abs(this.physics.state.yawRate) > 0.05) {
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

    // Third-person vehicle chase orbit
    rig?.setHeadVisible?.(true);

    // Gentle auto-follow behind vehicle motion when driving
    const speed = this.physics.state.speedMps;
    if (speed > 1.2 && Math.abs(this.physics.state.yawRate) > 0.01) {
      const desiredYaw = this.physics.state.yaw + Math.PI;
      let yDiff = desiredYaw - camera.yaw;
      while (yDiff > Math.PI) yDiff -= Math.PI * 2;
      while (yDiff < -Math.PI) yDiff += Math.PI * 2;
      camera.yaw += yDiff * Math.min(1, 2.2 * safeDt);
    }

    const vPos = this.physics.state.position;
    const desiredPivot = [vPos[0], vPos[1] + 1.48, vPos[2]];
    if (!this._smoothedPivot) {
      this._smoothedPivot = [...desiredPivot];
    } else {
      const followAlpha = 1 - Math.exp(-14 * safeDt);
      this._smoothedPivot[0] += (desiredPivot[0] - this._smoothedPivot[0]) * followAlpha;
      this._smoothedPivot[1] += (desiredPivot[1] - this._smoothedPivot[1]) * followAlpha;
      this._smoothedPivot[2] += (desiredPivot[2] - this._smoothedPivot[2]) * followAlpha;
    }

    const cp = Math.cos(camera.pitch);
    const sp = Math.sin(camera.pitch);
    const sy = Math.sin(camera.yaw);
    const cy = Math.cos(camera.yaw);
    const offsetDir = [sy * cp, sp, cy * cp];

    const speedStretch = Math.min(1.6, speed * 0.045);
    let desiredDist = camera.distance + speedStretch;
    if (collisionSystem) {
      const hit = collisionSystem.raycast(this._smoothedPivot, offsetDir, desiredDist + 0.4, { cameraOnly: true });
      if (hit) {
        desiredDist = Math.max(2.6, Math.min(desiredDist, hit.distance - 0.3));
      }
    }

    let camX = this._smoothedPivot[0] + offsetDir[0] * desiredDist;
    let camY = this._smoothedPivot[1] + offsetDir[1] * desiredDist;
    let camZ = this._smoothedPivot[2] + offsetDir[2] * desiredDist;

    if (collisionSystem) {
      const g = collisionSystem.getGroundInfo(camX, camY, camZ, 2.0);
      if (camY < g.height + 0.45) camY = g.height + 0.45;
    }

    camera.position = [camX, camY, camZ];
    camera.target = [...this._smoothedPivot];
    return true;
  }
}
