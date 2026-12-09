/**
 * Functional Door, Hood & Split Tailgate State Machine & Proximity Zone System.
 * States per closure: 'closed' | 'opening' | 'open' | 'closing' | 'blocked'
 */
const CLOSURE_ZONES_LOCAL = Object.freeze({
  frontLeft:     { pos: [ 1.10, 0.90,  0.48], checkOffset: [ 1.48, 0.90,  0.48], radius: 0.48 },
  frontRight:    { pos: [-1.10, 0.90,  0.48], checkOffset: [-1.48, 0.90,  0.48], radius: 0.48 },
  rearLeft:      { pos: [ 1.10, 0.90, -0.45], checkOffset: [ 1.48, 0.90, -0.45], radius: 0.48 },
  rearRight:     { pos: [-1.10, 0.90, -0.45], checkOffset: [-1.48, 0.90, -0.45], radius: 0.48 },
  hood:          { pos: [ 0.00, 1.15,  2.42], checkOffset: [ 0.00, 1.85,  1.95], radius: 0.40 },
  tailgateUpper: { pos: [ 0.00, 1.38, -2.42], checkOffset: [ 0.00, 2.05, -2.85], radius: 0.45 },
  tailgateLower: { pos: [ 0.00, 0.85, -2.42], checkOffset: [ 0.00, 0.85, -2.80], radius: 0.35 }
});

export class VehicleInteractionSystem {
  constructor(vehicle, collisionSystem = null, audioEngine = null) {
    this.vehicle = vehicle;
    this.collisionSystem = collisionSystem;
    this.audioEngine = audioEngine;

    this.closures = {};
    for (const [id, spec] of Object.entries(vehicle.closures)) {
      this.closures[id] = {
        id,
        spec,
        state: 'closed', // 'closed' | 'opening' | 'open' | 'closing' | 'blocked'
        progress: 0,     // 0 = closed, 1 = open
        speed: id.startsWith('tailgate') || id === 'hood' ? 2.1 : 4.0,
        blockedTimer: 0
      };
    }

    this._scratchPt = [0, 0, 0];
  }

  setCollisionSystem(cs) {
    this.collisionSystem = cs;
  }

  setAudioEngine(audio) {
    this.audioEngine = audio;
  }

  getState(id) {
    return this.closures[id]?.state ?? 'closed';
  }

  getProgress(id) {
    return this.closures[id]?.progress ?? 0;
  }

  isDoorOpenEnough(id, minProgress = 0.85) {
    const c = this.closures[id];
    if (!c) return true;
    return c.progress >= minProgress || c.state === 'open';
  }

  isDoorClosed(id) {
    const c = this.closures[id];
    if (!c) return true;
    return c.state === 'closed' && c.progress <= 0.001;
  }

  _hasSwingObstacle(id) {
    if (!this.collisionSystem) return false;
    const zone = CLOSURE_ZONES_LOCAL[id];
    if (!zone) return false;

    const pt = this.vehicle.bodyNode.localToWorldPoint(zone.checkOffset, this._scratchPt);
    const r = zone.radius;
    const nearby = this.collisionSystem.queryNearbyStatic(pt[0] - r, pt[0] + r, pt[2] - r, pt[2] + r);
    for (let i = 0; i < nearby.length; i++) {
      const col = nearby[i];
      if (pt[1] + r < col.min[1] || pt[1] - r > col.max[1]) continue;
      if (col.max[1] < this.vehicle.root.position[1] + 0.32) continue; // ignore road curbs
      if (
        pt[0] + r > col.min[0] && pt[0] - r < col.max[0] &&
        pt[2] + r > col.min[2] && pt[2] - r < col.max[2]
      ) {
        return true;
      }
    }
    return false;
  }

  open(id) {
    const c = this.closures[id];
    if (!c) return false;
    if (c.state === 'open' || c.state === 'opening') return true;
    if (this._hasSwingObstacle(id)) {
      c.state = 'blocked';
      c.blockedTimer = 0.45;
      return false;
    }
    c.state = 'opening';
    this.audioEngine?.playDoorLatch?.(true);
    return true;
  }

  close(id) {
    const c = this.closures[id];
    if (!c) return false;
    if (c.state === 'closed' || c.state === 'closing') return true;
    c.state = 'closing';
    return true;
  }

  toggle(id) {
    const c = this.closures[id];
    if (!c) return false;
    if (c.state === 'open' || c.state === 'opening') {
      return this.close(id);
    }
    return this.open(id);
  }

  /**
   * Finds the nearest exterior interaction zone relative to worldPos (within maxDist meters).
   */
  findNearestZone(worldPos, maxDist = 2.65) {
    let bestId = null;
    let bestDistSq = maxDist * maxDist;
    for (const [id, zone] of Object.entries(CLOSURE_ZONES_LOCAL)) {
      const pt = this.vehicle.bodyNode.localToWorldPoint(zone.pos, this._scratchPt);
      const dx = pt[0] - worldPos[0];
      const dy = pt[1] - (worldPos[1] + 0.9);
      const dz = pt[2] - worldPos[2];
      const d2 = dx * dx + dy * dy * 0.25 + dz * dz;
      if (d2 < bestDistSq) {
        bestDistSq = d2;
        bestId = id;
      }
    }
    return bestId;
  }

  toggleNearest(worldPos, maxDist = 2.75) {
    const id = this.findNearestZone(worldPos, maxDist);
    if (!id) return null;
    if (id === 'tailgateUpper' || id === 'tailgateLower') {
      const anyOpen =
        this.getState('tailgateUpper') === 'open' ||
        this.getState('tailgateUpper') === 'opening' ||
        this.getState('tailgateLower') === 'open' ||
        this.getState('tailgateLower') === 'opening';
      if (anyOpen) {
        this.close('tailgateUpper');
        this.close('tailgateLower');
      } else {
        this.open('tailgateUpper');
        this.open('tailgateLower');
      }
      return id;
    }
    this.toggle(id);
    return id;
  }

  isDriverEntryAvailable(playerFootPos, maxDist = 5.6) {
    const center = this.vehicle.root.localToWorldPoint([0, 0, 0], this._scratchPt);
    const dx = center[0] - playerFootPos[0];
    const dz = center[2] - playerFootPos[2];
    return dx * dx + dz * dz <= maxDist * maxDist;
  }

  isPassengerEntryAvailable(playerFootPos, maxDist = 5.6) {
    return this.isDriverEntryAvailable(playerFootPos, maxDist);
  }

  closeAll() {
    for (const id of Object.keys(this.closures)) {
      this.close(id);
    }
  }

  update(dt, vehicleSpeedMps = 0) {
    const movingFast = Math.abs(vehicleSpeedMps) > 4.5;

    for (const c of Object.values(this.closures)) {
      // Natural airflow gently closes unlatched doors at driving speeds
      if (movingFast && (c.state === 'open' || c.state === 'opening') && c.id !== 'hood') {
        c.state = 'closing';
      }

      if (c.state === 'blocked') {
        c.blockedTimer -= dt;
        // Brief physical bounce pushback feedback against obstacle
        c.progress = Math.max(0, Math.min(0.14, 0.14 * Math.sin(Math.max(0, c.blockedTimer) * 14)));
        if (c.blockedTimer <= 0) {
          c.state = 'closed';
          c.progress = 0;
        }
      } else if (c.state === 'opening') {
        c.progress += c.speed * dt;
        if (c.progress >= 1) {
          c.progress = 1;
          c.state = 'open';
        }
      } else if (c.state === 'closing') {
        c.progress -= c.speed * 1.15 * dt;
        if (c.progress <= 0) {
          c.progress = 0;
          c.state = 'closed';
          this.audioEngine?.playDoorLatch?.(false);
        }
      }

      // Smooth ease-out-in hinge kinematics
      const t = c.progress;
      const eased = t * t * (3 - 2 * t);
      const angle = c.spec.closedAngle + (c.spec.openAngle - c.spec.closedAngle) * eased;
      if (c.spec.axis === 'x') {
        c.spec.hingeNode.setRotation(angle, 0, 0);
      } else {
        c.spec.hingeNode.setRotation(0, angle, 0);
      }
    }
  }
}
