import { Math3D } from '../../core/Math3D.js';

export const CAMERA_PRESETS = Object.freeze({
  1: { name: 'Vista aérea geral', target: [0, 8, 0], yaw: 0.58, pitch: 0.68, distance: 680 },
  2: { name: 'Vista aérea intermédia', target: [-280, 6, -90], yaw: 0.62, pitch: 0.36, distance: 220 },
  3: { name: 'Vista arquitetónica', target: [-327.5, 4.5, -214], yaw: 0.55, pitch: 0.20, distance: 64 },
  4: { name: 'Vista ao nível da rua', target: [-300, 2.8, -195], yaw: 0.14, pitch: 0.05, distance: 28 },
  5: { name: 'Vista pedonal', target: [-331.9, 1.75, -203.2], yaw: 0.36, pitch: 0.02, distance: 12 }
});

export class Camera {
  constructor() {
    // Launch on intermediate architectural view framing main avenue, villas, and civic belt
    this.target = [-280, 5, -90];
    this.yaw = 0.62;
    this.pitch = 0.32;
    this.distance = 175;
    this.minDistance = 4.5;
    this.maxDistance = 2600;
    this.position = [0, 65, 110];
    this.smoothing = 9;
    this._desired = [0, 65, 110];
    this.activePreset = 2;
    this.update(1);
  }

  setPreset(presetId) {
    const p = CAMERA_PRESETS[presetId];
    if (!p) return false;
    this.activePreset = presetId;
    this.target = [...p.target];
    this.yaw = p.yaw;
    this.pitch = p.pitch;
    this.distance = p.distance;
    return true;
  }

  orbit(dx, dy) {
    this.yaw -= dx * 0.0045;
    this.pitch = Math.max(-0.08, Math.min(1.42, this.pitch + dy * 0.0045));
  }

  zoom(delta) {
    this.distance = Math.max(
      this.minDistance,
      Math.min(this.maxDistance, this.distance * Math.exp(delta * 0.0009))
    );
  }

  update(dt) {
    const cp = Math.cos(this.pitch);
    const desiredY = Math.max(1.5, this.target[1] + Math.sin(this.pitch) * this.distance);
    this._desired = [
      this.target[0] + Math.sin(this.yaw) * cp * this.distance,
      desiredY,
      this.target[2] + Math.cos(this.yaw) * cp * this.distance
    ];
    const a = 1 - Math.exp(-this.smoothing * Math.max(0, dt));
    this.position = this.position.map((v, i) => v + (this._desired[i] - v) * a);
  }

  move(x, z, dt) {
    this.target[0] = Math.max(-1750, Math.min(1750, this.target[0] + x * dt));
    this.target[2] = Math.max(-600, Math.min(600, this.target[2] + z * dt));
  }

  viewMatrix() {
    return Math3D.lookAt(this.position, this.target);
  }
}
