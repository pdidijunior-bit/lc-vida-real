import { Euler, Quaternion } from '../../characters/shared/math3dChar.js';
import { resetBonesToBindPose } from '../../characters/shared/rigSkinningRuntime.js';

const _euler = new Euler(0, 0, 0, 'XYZ');
const _q = new Quaternion();

function setBoneRot(boneMap, name, rx, ry, rz) {
  const b = boneMap?.[name];
  if (!b) return;
  _euler.set(rx, ry, rz, 'XYZ');
  _q.setFromEuler(_euler);
  b.quaternion.copy(_q);
}

/**
 * Coordinates physical CAIRO 3D (Male Kairo / Female Maya) entry, driving posture & exit
 * on the Toyota Land Cruiser 200 V8.
 * States: 'on_foot' | 'entering' | 'seated' | 'exiting'
 */
export class CharacterVehicleAdapter {
  constructor(vehicle, physics, interactions, playerController, collisionSystem = null) {
    this.vehicle = vehicle;
    this.physics = physics;
    this.interactions = interactions;
    this.playerController = playerController;
    this.collisionSystem = collisionSystem;

    this.state = 'on_foot'; // 'on_foot' | 'entering' | 'seated' | 'exiting'
    this._timer = 0;
    this._entryDuration = 0.72;
    this._exitDuration = 0.68;

    this._startPos = [0, 0, 0];
    this._startYaw = 0;
    this._seatWorldMat = new Float32Array(16);
    this._scratchStand = [0, 0, 0];
    this._scratchBoard = [0, 0, 0];
    this._scratchSeat = [0, 0, 0];
    this._exitStandWorld = [0, 0, 0];
    this._exitDoorId = 'frontLeft';
    this._customPoseBound = rig => this._applySeatedPose(rig);
  }

  isControllingVehicle() {
    return this.state === 'seated' || this.state === 'entering';
  }

  isExcludedFromExternalCollision() {
    return this.state !== 'on_foot';
  }

  _isExitCandidateClear(worldPt) {
    if (!this.collisionSystem) return true;
    const radius = this.playerController?.config?.capsuleRadius ?? 0.34;
    const height = this.playerController?.config?.capsuleHeight ?? 1.78;
    const nearby = this.collisionSystem.queryNearbyStatic(
      worldPt[0] - radius - 0.3,
      worldPt[0] + radius + 0.3,
      worldPt[2] - radius - 0.3,
      worldPt[2] + radius + 0.3
    );
    const footY = worldPt[1];
    for (let i = 0; i < nearby.length; i++) {
      const hit = this.collisionSystem._capsuleVsCollider(
        worldPt[0], footY, worldPt[2], radius, height, nearby[i], true, 0.36
      );
      if (hit && hit.depth > 0.04) return false;
    }
    return true;
  }

  findSafeExitPoint(out = [0, 0, 0]) {
    const candidates = [
      { local: [1.44, 0, 0.08], door: 'frontLeft' },
      { local: [1.50, 0, 0.55], door: 'frontLeft' },
      { local: [1.50, 0, -0.55], door: 'frontLeft' },
      { local: [-1.44, 0, 0.08], door: 'frontRight' },
      { local: [1.44, 0, -0.85], door: 'rearLeft' },
      { local: [-1.44, 0, -0.85], door: 'rearRight' },
      { local: [0.0, 0, -3.20], door: 'frontLeft' }
    ];

    const pt = [0, 0, 0];
    for (let i = 0; i < candidates.length; i++) {
      this.vehicle.root.localToWorldPoint(candidates[i].local, pt);
      if (this.collisionSystem) {
        const g = this.collisionSystem.getGroundInfo(pt[0], pt[1] + 0.6, pt[2], 0.5);
        pt[1] = g.height;
      }
      if (this._isExitCandidateClear(pt)) {
        out[0] = pt[0]; out[1] = pt[1]; out[2] = pt[2];
        return { point: out, doorId: candidates[i].door };
      }
    }
    // Guaranteed fallback to standard driver stand
    this.vehicle.getDriverStandWorldPosition(out);
    if (this.collisionSystem) {
      const g = this.collisionSystem.getGroundInfo(out[0], out[1] + 0.6, out[2], 0.5);
      out[1] = g.height;
    }
    return { point: out, doorId: 'frontLeft' };
  }

  tryEnterOrExit() {
    if (this.state === 'on_foot') {
      if (this.physics.locked || !this.physics.authorized) return false;
      const foot = this.playerController.getFootPosition();
      if (!this.interactions.isDriverEntryAvailable(foot, 3.4)) {
        return false;
      }
      this.beginEnter();
      return true;
    }
    if (this.state === 'seated') {
      if (Math.abs(this.physics.state.speedMps) > 3.2) {
        this.physics.controls.brake = 1.0;
        return false;
      }
      this.beginExit();
      return true;
    }
    return false;
  }

  beginEnter() {
    if (this.state !== 'on_foot') return;
    const foot = this.playerController.getFootPosition();
    this._startPos[0] = foot[0];
    this._startPos[1] = foot[1];
    this._startPos[2] = foot[2];
    this._startYaw = this.playerController.facingYaw;
    this._timer = 0;
    this.state = 'entering';

    this.playerController.body.sleeping = true;
    this.playerController.body.velocity[0] = 0;
    this.playerController.body.velocity[1] = 0;
    this.playerController.body.velocity[2] = 0;
    this.playerController.animator?.setCustomPoseCallback?.(this._customPoseBound);
    this.interactions.open('frontLeft');
    this.physics.setDriverOccupied(true);
  }

  beginExit() {
    if (this.state !== 'seated') return;
    this._timer = 0;
    this.state = 'exiting';
    this.vehicle.powertrain.engine.throttle = 0;
    this.vehicle.powertrain.brakes.setParkingBrake(true);
    const chosen = this.findSafeExitPoint(this._exitStandWorld);
    this._exitDoorId = chosen.doorId;
    this.interactions.open(this._exitDoorId);
  }

  _computeSeatLocalAnchor() {
    const sb = this.vehicle.spec.interiorAndSeats.driverSeatBase;
    return [sb[0], sb[1] - 0.34, sb[2]];
  }

  _computeSeatWorldMatrix(outMat) {
    const anchor = this._computeSeatLocalAnchor();
    const bm = this.vehicle.bodyNode.worldMatrix;
    outMat.set(bm);
    outMat[12] = bm[0] * anchor[0] + bm[4] * anchor[1] + bm[8] * anchor[2] + bm[12];
    outMat[13] = bm[1] * anchor[0] + bm[5] * anchor[1] + bm[9] * anchor[2] + bm[13];
    outMat[14] = bm[2] * anchor[0] + bm[6] * anchor[1] + bm[10] * anchor[2] + bm[14];
    return outMat;
  }

  _applySeatedPose(rig) {
    if (!rig?.bones || !rig?.boneMap) return;
    resetBonesToBindPose(rig.bones);
    const bm = rig.boneMap;

    const pelvis = bm.Pelvis;
    if (pelvis) {
      const baseY = rig.variant === 'female' ? 0.38 : 0.39;
      pelvis.position.x = 0;
      pelvis.position.y = baseY;
      pelvis.position.z = 0.01;
    }

    const steerRatio = this.vehicle.powertrain.steering.steerInput; // +1 left, -1 right
    const armShiftL = steerRatio * 0.15;
    const armShiftR = -steerRatio * 0.15;
    const isCranking = this.vehicle?.powertrain?.engine?.state === 'cranking';
    const throttlePush = this.physics.controls.throttle * 0.12 - this.physics.controls.brake * 0.06;

    const blend = this.state === 'entering'
      ? Math.min(1, Math.max(0, (this._timer - 0.24) / 0.44))
      : this.state === 'exiting'
        ? Math.max(0, 1 - this._timer / 0.44)
        : 1;

    setBoneRot(bm, 'Pelvis', -0.07 * blend, 0, 0);
    setBoneRot(bm, 'Spine', -0.09 * blend, 0, 0);
    setBoneRot(bm, 'Chest', -0.05 * blend, 0, 0);
    setBoneRot(bm, 'Neck', 0.09 * blend, 0, 0);
    setBoneRot(bm, 'Head', 0.07 * blend, steerRatio * 0.08 * blend, 0);

    setBoneRot(bm, 'LeftThigh', -1.36 * blend, 0.06 * blend, 0.06 * blend);
    setBoneRot(bm, 'LeftCalf', 1.24 * blend, 0, 0);
    setBoneRot(bm, 'LeftFoot', 0.14 * blend, 0, 0);

    setBoneRot(bm, 'RightThigh', -1.34 * blend, -0.05 * blend, -0.04 * blend);
    setBoneRot(bm, 'RightCalf', (1.16 - throttlePush) * blend, 0, 0);
    setBoneRot(bm, 'RightFoot', (0.18 + throttlePush * 1.4) * blend, 0, 0);

    setBoneRot(bm, 'LeftUpperArm', (-0.76 + armShiftL) * blend, 0.10 * blend, -0.16 * blend);
    setBoneRot(bm, 'LeftForearm', -0.68 * blend, -0.18 * blend, -0.12 * blend);
    setBoneRot(bm, 'LeftFingers', 0, 0, -0.45 * blend);

    // Right hand reaches cleanly to steering wheel, or toward ignition start button during cranking
    const crankArmDelta = isCranking ? -0.18 : 0;
    const crankForearmYaw = isCranking ? 0.34 : 0.18;
    setBoneRot(bm, 'RightUpperArm', (-0.76 + armShiftR + crankArmDelta) * blend, (isCranking ? -0.26 : -0.10) * blend, 0.16 * blend);
    setBoneRot(bm, 'RightForearm', (isCranking ? -0.52 : -0.68) * blend, crankForearmYaw * blend, 0.12 * blend);
    setBoneRot(bm, 'RightFingers', 0, 0, 0.45 * blend);
  }

  update(dt) {
    if (this.state === 'on_foot' || !this.playerController) return;

    const rigAdapter = this.playerController.rig;

    if (this.state === 'entering') {
      this._timer += dt;
      const t = Math.min(1, this._timer / this._entryDuration);

      // Two-phase entry: 0..0.38 step onto raised running board (Y=0.365), 0.38..1.0 pivot onto seat cushion
      const boardPt = this.vehicle.bodyNode.localToWorldPoint([1.05, 0.365, 0.12], this._scratchBoard);
      const seatPt = this.vehicle.bodyNode.localToWorldPoint(this._computeSeatLocalAnchor(), this._scratchSeat);
      const vehYaw = this.physics.state.yaw;

      let curPos;
      let curYaw;
      if (t < 0.38) {
        const u = t / 0.38;
        const e = u * u * (3 - 2 * u);
        curPos = [
          this._startPos[0] + (boardPt[0] - this._startPos[0]) * e,
          this._startPos[1] + (boardPt[1] - this._startPos[1]) * e + Math.sin(e * Math.PI) * 0.09,
          this._startPos[2] + (boardPt[2] - this._startPos[2]) * e
        ];
        const boardYaw = vehYaw - Math.PI * 0.5;
        let diff = boardYaw - this._startYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        curYaw = this._startYaw + diff * e;
      } else {
        const u = (t - 0.38) / 0.62;
        const e = u * u * (3 - 2 * u);
        curPos = [
          boardPt[0] + (seatPt[0] - boardPt[0]) * e,
          boardPt[1] + (seatPt[1] - boardPt[1]) * e + Math.sin(e * Math.PI) * 0.10,
          boardPt[2] + (seatPt[2] - boardPt[2]) * e
        ];
        const boardYaw = vehYaw - Math.PI * 0.5;
        curYaw = boardYaw + (Math.PI * 0.5) * e;
      }

      rigAdapter?.updateTransform?.(curPos, curYaw);
      this._applySeatedPose(rigAdapter?.rig);
      rigAdapter?.updateSkinning?.();

      if (t >= 1) {
        this.state = 'seated';
        this.interactions.close('frontLeft');
        // Manual key/ignition required: player explicitly starts the engine with I or HUD START
      }
      return;
    }

    if (this.state === 'seated') {
      this._computeSeatWorldMatrix(this._seatWorldMat);
      rigAdapter?.updateTransformMatrix?.(this._seatWorldMat);
      this._applySeatedPose(rigAdapter?.rig);
      rigAdapter?.updateSkinning?.();

      const p = this.physics.state.position;
      const halfH = this.playerController.config.capsuleHeight * 0.5;
      this.playerController.body.position[0] = p[0];
      this.playerController.body.position[1] = p[1] + halfH + 0.3;
      this.playerController.body.position[2] = p[2];
      this.playerController.body.prevPosition[0] = p[0];
      this.playerController.body.prevPosition[1] = p[1] + halfH + 0.3;
      this.playerController.body.prevPosition[2] = p[2];
      this.playerController.facingYaw = this.physics.state.yaw;
      return;
    }

    if (this.state === 'exiting') {
      this._timer += dt;
      const t = Math.min(1, this._timer / this._exitDuration);
      const e = t * t * (3 - 2 * t);

      const seatPt = this.vehicle.bodyNode.localToWorldPoint(this._computeSeatLocalAnchor(), this._scratchSeat);
      const standPt = this._exitStandWorld;

      const curPos = [
        seatPt[0] + (standPt[0] - seatPt[0]) * e,
        seatPt[1] + (standPt[1] - seatPt[1]) * e + Math.sin(e * Math.PI) * 0.14,
        seatPt[2] + (standPt[2] - seatPt[2]) * e
      ];
      rigAdapter?.updateTransform?.(curPos, this.physics.state.yaw);
      this._applySeatedPose(rigAdapter?.rig);
      rigAdapter?.updateSkinning?.();

      if (t >= 1) {
        this.state = 'on_foot';
        this.playerController.animator?.setCustomPoseCallback?.(null);
        this.playerController.body.sleeping = false;
        this.playerController.teleport(standPt, this.physics.state.yaw + (this._exitDoorId === 'frontRight' ? -Math.PI * 0.5 : Math.PI * 0.5));
        this.interactions.close(this._exitDoorId);
        this.physics.setDriverOccupied(false);
        this.physics.setControls({ active: false, throttle: 0, brake: 0, steer: 0, handbrake: true });
      }
    }
  }
}
