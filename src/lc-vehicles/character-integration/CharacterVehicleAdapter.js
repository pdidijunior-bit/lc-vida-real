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

function clamp01(v) {
  return v < 0 ? 0 : (v > 1 ? 1 : v);
}

function smoothstep01(v) {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function wrapAngleDiff(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Coordinates physical CAIRO 3D (Male Kairo / Female Maya) perimeter approach pathfinding,
 * multi-phase articulated driver & passenger boarding/exit animations, door synchronization,
 * exact ground/running-board foot contact, and safe exit on the LC200 V8.
 *
 * States: 'on_foot' | 'approaching' | 'entering' | 'seated' | 'exiting'
 */
export class CharacterVehicleAdapter {
  constructor(vehicle, physics, interactions, playerController, collisionSystem = null) {
    this.vehicle = vehicle;
    this.physics = physics;
    this.interactions = interactions;
    this.playerController = playerController;
    this.collisionSystem = collisionSystem;

    this.state = 'on_foot'; // 'on_foot' | 'approaching' | 'entering' | 'seated' | 'exiting'
    this.animPhase = 'idle';
    this.seatRole = 'driver'; // 'driver' | 'passenger'
    this._timer = 0;
    this._entryDuration = 0.88;
    this._exitDuration = 0.88;
    this._approachSpeedMps = 3.6;

    this._approachWaypoints = [];
    this._approachIndex = 0;
    this._approachPos = [0, 0, 0];

    this._startPos = [0, 0, 0];
    this._startYaw = 0;
    this._curPos = [0, 0, 0];
    this._curYaw = 0;
    this._seatWorldMat = new Float32Array(16);
    this._scratchBoard = [0, 0, 0];
    this._scratchSeat = [0, 0, 0];
    this._exitStandWorld = [0, 0, 0];
    this._entryDoorId = 'frontLeft';
    this._exitDoorId = 'frontLeft';
    this._doorCloseTriggered = false;
    this._doorOpenedGatePassed = false;
    this._prevApproachYaw = 0;
    this._customPoseBound = rig => this._applyVehiclePose(rig);
  }

  isControllingVehicle() {
    return this.state === 'seated' || this.state === 'entering' || this.state === 'approaching';
  }

  isDriverSeated() {
    return this.state === 'seated' && this.seatRole === 'driver';
  }

  isExcludedFromExternalCollision() {
    return this.state === 'entering' || this.state === 'seated' || this.state === 'exiting';
  }

  _worldToVehicleLocal(pt) {
    const pos = this.physics.state.position;
    const yaw = this.physics.state.yaw;
    const sy = Math.sin(yaw);
    const cy = Math.cos(yaw);
    const dx = pt[0] - pos[0];
    const dz = pt[2] - pos[2];
    return [dx * cy - dz * sy, pt[1] - pos[1], dx * sy + dz * cy];
  }

  _vehicleLocalToWorld(localPt, out = [0, 0, 0]) {
    this.vehicle.root.localToWorldPoint(localPt, out);
    if (this.collisionSystem) {
      const g = this.collisionSystem.getGroundInfo(out[0], out[1] + 0.7, out[2], 0.8);
      out[1] = g.height;
    }
    return out;
  }

  _getGroundHeight(x, y, z) {
    if (!this.collisionSystem) return 0;
    const g = this.collisionSystem.getGroundInfo(x, y + 0.7, z, 0.9);
    return g.height;
  }

  _isWorldPointClear(worldPt) {
    if (!this.collisionSystem) return true;
    const radius = this.playerController?.config?.capsuleRadius ?? 0.34;
    const height = this.playerController?.config?.capsuleHeight ?? 1.78;
    const nearby = this.collisionSystem.queryNearbyStatic(
      worldPt[0] - radius - 0.25,
      worldPt[0] + radius + 0.25,
      worldPt[2] - radius - 0.25,
      worldPt[2] + radius + 0.25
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

  /**
   * Computes obstacle-free perimeter waypoints around the SUV OBB from footPos
   * to the target door stand (left frontLeft for driver, right frontRight for passenger).
   * Never crosses through the interior vehicle body bounds (|x| < 1.15, |z| < 2.65).
   */
  computePerimeterApproachWaypoints(footPos, role = 'driver') {
    const isPassenger = role === 'passenger';
    const standLocal = isPassenger
      ? [...this.vehicle.spec.interiorAndSeats.entryStandOffsetRight]
      : [...this.vehicle.spec.interiorAndSeats.entryStandOffsetLeft];
    const targetSideX = isPassenger ? -1.48 : 1.48;
    const localStart = this._worldToVehicleLocal(footPos);
    const sx = localStart[0];
    const sz = localStart[2];

    const standWorld = this._vehicleLocalToWorld(standLocal, [0, 0, 0]);
    const distDirect = Math.hypot(footPos[0] - standWorld[0], footPos[2] - standWorld[2]);

    // Check if straight path stays strictly outside vehicle OBB and already on target side
    const sameSideClear = (isPassenger ? sx <= -1.24 : sx >= 1.24) && distDirect <= 1.2;
    if (sameSideClear || distDirect < 0.42) {
      return [standWorld];
    }

    const padZFront = 2.95;
    const padZRear = -2.95;

    const buildPathViaEnd = endZ => {
      const localPts = [];
      const onOppositeSide = isPassenger ? sx > -1.22 : sx < 1.22;
      if (onOppositeSide) {
        if (Math.abs(sx) >= 1.22) {
          localPts.push([Math.sign(sx) * 1.48, 0, endZ]);
        } else {
          if (Math.abs(sz) < 2.85) {
            localPts.push([Math.sign(sx || 1) * 1.48, 0, endZ]);
          } else {
            localPts.push([sx, 0, endZ]);
          }
        }
        localPts.push([targetSideX, 0, endZ]);
      } else {
        if (sz > 2.75) localPts.push([targetSideX, 0, 2.75]);
        else if (sz < -2.75) localPts.push([targetSideX, 0, -2.75]);
      }
      localPts.push(standLocal);

      let totalLen = 0;
      let clear = true;
      const worldPts = [];
      let prev = [footPos[0], footPos[1], footPos[2]];
      for (let i = 0; i < localPts.length; i++) {
        const wp = this._vehicleLocalToWorld(localPts[i], [0, 0, 0]);
        if (!this._isWorldPointClear(wp)) clear = false;
        totalLen += Math.hypot(wp[0] - prev[0], wp[2] - prev[2]);
        prev = wp;
        worldPts.push(wp);
      }
      return { worldPts, totalLen, clear };
    };

    const frontOpt = buildPathViaEnd(padZFront);
    const rearOpt = buildPathViaEnd(padZRear);

    if (frontOpt.clear && !rearOpt.clear) return frontOpt.worldPts;
    if (rearOpt.clear && !frontOpt.clear) return rearOpt.worldPts;
    return frontOpt.totalLen <= rearOpt.totalLen ? frontOpt.worldPts : rearOpt.worldPts;
  }

  findSafeExitPoint(out = [0, 0, 0], preferredRole = this.seatRole) {
    const driverOrder = [
      { local: [1.44, 0, 0.08], door: 'frontLeft' },
      { local: [1.50, 0, 0.55], door: 'frontLeft' },
      { local: [1.50, 0, -0.55], door: 'frontLeft' },
      { local: [-1.44, 0, 0.08], door: 'frontRight' },
      { local: [1.44, 0, -0.85], door: 'rearLeft' },
      { local: [-1.44, 0, -0.85], door: 'rearRight' },
      { local: [0.0, 0, -3.20], door: 'frontLeft' }
    ];
    const passengerOrder = [
      { local: [-1.44, 0, 0.08], door: 'frontRight' },
      { local: [-1.50, 0, 0.55], door: 'frontRight' },
      { local: [-1.50, 0, -0.55], door: 'frontRight' },
      { local: [1.44, 0, 0.08], door: 'frontLeft' },
      { local: [-1.44, 0, -0.85], door: 'rearRight' },
      { local: [1.44, 0, -0.85], door: 'rearLeft' },
      { local: [0.0, 0, -3.20], door: 'frontRight' }
    ];
    const candidates = preferredRole === 'passenger' ? passengerOrder : driverOrder;

    const pt = [0, 0, 0];
    for (let i = 0; i < candidates.length; i++) {
      this._vehicleLocalToWorld(candidates[i].local, pt);
      if (this._isWorldPointClear(pt)) {
        out[0] = pt[0]; out[1] = pt[1]; out[2] = pt[2];
        return { point: out, doorId: candidates[i].door };
      }
    }
    if (preferredRole === 'passenger') {
      this.vehicle.getPassengerStandWorldPosition(out);
      out[1] = this._getGroundHeight(out[0], out[1], out[2]);
      return { point: out, doorId: 'frontRight' };
    }
    this.vehicle.getDriverStandWorldPosition(out);
    out[1] = this._getGroundHeight(out[0], out[1], out[2]);
    return { point: out, doorId: 'frontLeft' };
  }

  tryEnter(role = 'driver') {
    if (this.state !== 'on_foot') return false;
    if (this.physics.locked || !this.physics.authorized) return false;
    const foot = this.playerController.getFootPosition();
    const ok = role === 'passenger'
      ? this.interactions.isPassengerEntryAvailable(foot, 5.6)
      : this.interactions.isDriverEntryAvailable(foot, 5.6);
    if (!ok) return false;

    this.seatRole = role === 'passenger' ? 'passenger' : 'driver';
    this._entryDoorId = this.seatRole === 'passenger' ? 'frontRight' : 'frontLeft';

    const waypoints = this.computePerimeterApproachWaypoints(foot, this.seatRole);
    const finalStand = waypoints[waypoints.length - 1];
    const distToStand = finalStand ? Math.hypot(foot[0] - finalStand[0], foot[2] - finalStand[2]) : 0;

    if (waypoints.length <= 1 && distToStand <= 0.65) {
      this.beginEnter();
    } else {
      this.beginApproach(waypoints);
    }
    return true;
  }

  tryPassengerEnter() {
    if (this.state === 'seated') {
      return this.tryEnterOrExit();
    }
    return this.tryEnter('passenger');
  }

  tryEnterOrExit() {
    if (this.state === 'on_foot') {
      return this.tryEnter('driver');
    }
    if (this.state === 'approaching') {
      this.state = 'on_foot';
      this.animPhase = 'idle';
      this._approachWaypoints = [];
      this.playerController.body.sleeping = false;
      this.playerController.rig?.setHeadVisible?.(true);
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

  beginApproach(waypoints) {
    if (!this.playerController) return;
    const foot = this.playerController.getFootPosition();
    this._approachPos[0] = foot[0];
    this._approachPos[1] = this._getGroundHeight(foot[0], foot[1], foot[2]);
    this._approachPos[2] = foot[2];
    this._approachWaypoints = waypoints;
    this._approachIndex = 0;
    this._prevApproachYaw = this.playerController.facingYaw;
    this.state = 'approaching';
    this.animPhase = 'approaching_walk';

    this.playerController.body.sleeping = true;
    this.playerController.body.velocity[0] = 0;
    this.playerController.body.velocity[1] = 0;
    this.playerController.body.velocity[2] = 0;
    this.playerController.animator?.setCustomPoseCallback?.(null);
    this.playerController.rig?.setHeadVisible?.(true);
  }

  beginEnter() {
    if (this.state !== 'on_foot' && this.state !== 'approaching') return;
    const rawFoot = this.state === 'approaching'
      ? this._approachPos
      : this.playerController.getFootPosition();
    this._startPos[0] = rawFoot[0];
    this._startPos[1] = this._getGroundHeight(rawFoot[0], rawFoot[1], rawFoot[2]);
    this._startPos[2] = rawFoot[2];
    this._startYaw = this.playerController.facingYaw;
    this._curPos[0] = this._startPos[0];
    this._curPos[1] = this._startPos[1];
    this._curPos[2] = this._startPos[2];
    this._curYaw = this._startYaw;
    this._timer = 0;
    this._doorCloseTriggered = false;
    this._doorOpenedGatePassed = false;
    this.state = 'entering';
    this.animPhase = 'opening_door';
    this._entryDoorId = this.seatRole === 'passenger' ? 'frontRight' : 'frontLeft';

    this.playerController.body.sleeping = true;
    this.playerController.body.velocity[0] = 0;
    this.playerController.body.velocity[1] = 0;
    this.playerController.body.velocity[2] = 0;
    this.playerController.rig?.setHeadVisible?.(true);
    this.playerController.animator?.setCustomPoseCallback?.(this._customPoseBound);
    this.interactions.open(this._entryDoorId);
    this.physics.setDriverOccupied(true);
  }

  beginExit() {
    if (this.state !== 'seated') return;
    this._timer = 0;
    this._doorCloseTriggered = false;
    this._doorOpenedGatePassed = false;
    this.state = 'exiting';
    this.animPhase = 'exiting_open_door';
    if (this.seatRole === 'driver') {
      this.vehicle.powertrain.engine.throttle = 0;
      this.vehicle.powertrain.brakes.setParkingBrake(true);
    }
    const chosen = this.findSafeExitPoint(this._exitStandWorld, this.seatRole);
    this._exitDoorId = chosen.doorId;
    this._exitStandWorld[1] = this._getGroundHeight(
      this._exitStandWorld[0],
      this._exitStandWorld[1],
      this._exitStandWorld[2]
    );
    const seatPt = this.vehicle.bodyNode.localToWorldPoint(this._computeSeatLocalAnchor(), this._scratchSeat);
    this._curPos[0] = seatPt[0];
    this._curPos[1] = seatPt[1];
    this._curPos[2] = seatPt[2];
    this._curYaw = this.physics.state.yaw;

    // Immediately restore full character + head visibility when starting exit
    this.playerController.rig?.setHeadVisible?.(true);
    this.playerController.animator?.setCustomPoseCallback?.(this._customPoseBound);
    this.interactions.open(this._exitDoorId);
  }

  _computeSeatLocalAnchor() {
    const sb = this.seatRole === 'passenger'
      ? this.vehicle.spec.interiorAndSeats.passengerSeatBase
      : this.vehicle.spec.interiorAndSeats.driverSeatBase;
    // Anchor Root so Pelvis (at +0.39m) rests directly at cushion height ~0.96m and feet clear floor_pan (0.57m)
    return [sb[0], 0.57, sb[2]];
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

  _getLegMetrics(rig) {
    const isFemale = rig?.variant === 'female';
    return {
      isFemale,
      pelvisBindY: isFemale ? 0.90 : 0.94,
      seatedPelvisY: isFemale ? 0.38 : 0.39,
      hipDrop: 0.03,
      thighLen: isFemale ? 0.41 : 0.43,
      calfLen: isFemale ? 0.38 : 0.40,
      ankleSole: 0.08
    };
  }

  /**
   * Computes minimum standing Pelvis Y so the lowest (stance) foot sole touches Y = 0
   * in character root coordinates without ever sinking below ground/step surface.
   */
  _computeStancePelvisY(m, lThighX, lCalfX, rThighX, rCalfX) {
    const reachL = m.hipDrop + m.thighLen * Math.cos(lThighX) + m.calfLen * Math.cos(lThighX + lCalfX) + m.ankleSole;
    const reachR = m.hipDrop + m.thighLen * Math.cos(rThighX) + m.calfLen * Math.cos(rThighX + rCalfX) + m.ankleSole;
    return Math.max(m.seatedPelvisY, Math.max(reachL, reachR));
  }

  /**
   * Evaluates seated driver or passenger bone rotations.
   */
  _writeSeatedBones(bm, m, blend = 1, pelvisOverrideY = null) {
    const pelvis = bm.Pelvis;
    if (pelvis) {
      pelvis.position.x = 0;
      pelvis.position.y = pelvisOverrideY ?? lerp(m.pelvisBindY, m.seatedPelvisY, blend);
      pelvis.position.z = 0.01 * blend;
    }

    setBoneRot(bm, 'Pelvis', -0.07 * blend, 0, 0);
    setBoneRot(bm, 'Spine', -0.09 * blend, 0, 0);
    setBoneRot(bm, 'Chest', -0.05 * blend, 0, 0);
    setBoneRot(bm, 'Neck', 0.09 * blend, 0, 0);

    if (this.seatRole === 'passenger') {
      // Relaxed passenger pose: hands resting on thighs / armrest, feet settled flat above floorpan (Y >= 0.58m)
      setBoneRot(bm, 'Head', 0.06 * blend, 0.04 * blend, 0);
      setBoneRot(bm, 'LeftThigh', -1.48 * blend, 0.04 * blend, 0.05 * blend);
      setBoneRot(bm, 'LeftCalf', 0.58 * blend, 0, 0);
      setBoneRot(bm, 'LeftFoot', 0.22 * blend, 0, 0);
      setBoneRot(bm, 'RightThigh', -1.48 * blend, -0.04 * blend, -0.05 * blend);
      setBoneRot(bm, 'RightCalf', 0.58 * blend, 0, 0);
      setBoneRot(bm, 'RightFoot', 0.22 * blend, 0, 0);
      setBoneRot(bm, 'LeftUpperArm', -0.44 * blend, 0.12 * blend, -0.18 * blend);
      setBoneRot(bm, 'LeftForearm', -0.82 * blend, -0.10 * blend, -0.06 * blend);
      setBoneRot(bm, 'LeftFingers', 0, 0, -0.25 * blend);
      setBoneRot(bm, 'RightUpperArm', -0.44 * blend, -0.12 * blend, 0.18 * blend);
      setBoneRot(bm, 'RightForearm', -0.82 * blend, 0.10 * blend, 0.06 * blend);
      setBoneRot(bm, 'RightFingers', 0, 0, 0.25 * blend);
      return;
    }

    const steerRatio = this.vehicle.powertrain.steering.steerInput;
    const armShiftL = steerRatio * 0.15;
    const armShiftR = -steerRatio * 0.15;
    const isCranking = this.vehicle?.powertrain?.engine?.state === 'cranking';
    const throttlePush = this.physics.controls.throttle * 0.10 - this.physics.controls.brake * 0.05;

    setBoneRot(bm, 'Head', 0.07 * blend, steerRatio * 0.08 * blend, 0);

    setBoneRot(bm, 'LeftThigh', -1.48 * blend, 0.05 * blend, 0.05 * blend);
    setBoneRot(bm, 'LeftCalf', 0.60 * blend, 0, 0);
    setBoneRot(bm, 'LeftFoot', 0.22 * blend, 0, 0);

    setBoneRot(bm, 'RightThigh', -1.46 * blend, -0.05 * blend, -0.04 * blend);
    setBoneRot(bm, 'RightCalf', (0.56 - throttlePush) * blend, 0, 0);
    setBoneRot(bm, 'RightFoot', (0.24 + throttlePush * 1.2) * blend, 0, 0);

    setBoneRot(bm, 'LeftUpperArm', (-0.76 + armShiftL) * blend, 0.10 * blend, -0.16 * blend);
    setBoneRot(bm, 'LeftForearm', -0.68 * blend, -0.18 * blend, -0.12 * blend);
    setBoneRot(bm, 'LeftFingers', 0, 0, -0.45 * blend);

    const crankArmDelta = isCranking ? -0.18 : 0;
    const crankForearmYaw = isCranking ? 0.34 : 0.18;
    setBoneRot(bm, 'RightUpperArm', (-0.76 + armShiftR + crankArmDelta) * blend, (isCranking ? -0.26 : -0.10) * blend, 0.16 * blend);
    setBoneRot(bm, 'RightForearm', (isCranking ? -0.52 : -0.68) * blend, crankForearmYaw * blend, 0.12 * blend);
    setBoneRot(bm, 'RightFingers', 0, 0, 0.45 * blend);
  }

  /**
   * Articulated Multi-Phase Entry Pose (distinct Driver vs Passenger biomechanics).
   */
  _applyEntryPose(rig) {
    const bm = rig.boneMap;
    const m = this._getLegMetrics(rig);
    const t = clamp01(this._timer / this._entryDuration);
    const isPassenger = this.seatRole === 'passenger';

    // Default neutral standing values
    let lThighX = 0, lCalfX = 0, lFootX = 0, lThighZ = 0.02;
    let rThighX = 0, rCalfX = 0, rFootX = 0, rThighZ = -0.02;
    let spineX = 0, spineY = 0, chestX = 0, neckX = 0, headX = 0, headY = 0;
    let lArmX = 0.04, lArmY = 0, lArmZ = 0.08, lForeX = -0.18, lForeY = 0;
    let rArmX = 0.04, rArmY = 0, rArmZ = -0.08, rForeX = -0.18, rForeY = 0;
    let pelvisX = 0, pelvisY = 0, pelvisZ = 0;
    let useStanceFK = true;
    let computedPelvisY = m.pelvisBindY;

    if (t < 0.27) {
      // Phase 1: Position body & reach arm forward to open door handle while feet remain planted on ground
      const u = smoothstep01(t / 0.27);
      const reach = Math.sin(u * Math.PI);
      spineX = 0.08 * reach;
      spineY = (isPassenger ? 0.14 : -0.14) * reach;
      lThighX = -0.08 * reach; lCalfX = 0.14 * reach; lFootX = -0.06 * reach;
      rThighX = -0.08 * reach; rCalfX = 0.14 * reach; rFootX = -0.06 * reach;
      if (isPassenger) {
        // Passenger on -X side uses Right arm toward front door handle (+Z)
        rArmX = -0.78 * reach; rArmY = -0.22 * reach; rForeX = -0.52 * reach;
        lArmX = 0.08 * reach; lForeX = -0.24;
      } else {
        // Driver on +X side uses Left arm toward front door handle (+Z)
        lArmX = -0.78 * reach; lArmY = 0.22 * reach; lForeX = -0.52 * reach;
        rArmX = 0.08 * reach; rForeX = -0.24;
      }
      computedPelvisY = this._computeStancePelvisY(m, lThighX, lCalfX, rThighX, rCalfX);
    } else if (t < 0.49) {
      // Phase 2: Lift first foot visibly onto SUV running board (Driver: Right leg first; Passenger: Left leg first)
      const u = smoothstep01((t - 0.27) / 0.22);
      const liftArc = Math.sin(u * Math.PI);
      const stepFlex = u;
      spineX = 0.16 * u + 0.06 * liftArc;
      chestX = 0.10 * u;
      neckX = 0.06 * u;
      pelvisX = 0.05 * u;

      if (isPassenger) {
        // Passenger leads with Left leg onto right running board; Right leg supports weight cleanly on ground
        lThighX = -1.08 * liftArc - 0.55 * stepFlex;
        lCalfX = 1.38 * liftArc + 0.62 * stepFlex;
        lFootX = -0.28 * liftArc - 0.08 * stepFlex;
        lThighZ = 0.12 * liftArc;
        rThighX = -0.18 * u;
        rCalfX = 0.34 * u;
        rFootX = -0.16 * u;
        // Left hand grips A-pillar / door frame while stepping up
        lArmX = -0.64 * u; lForeX = -0.58 * u;
        rArmX = -0.28 * u; rForeX = -0.45 * u;
      } else {
        // Driver leads with Right leg onto left running board; Left leg supports weight cleanly on ground
        rThighX = -1.08 * liftArc - 0.55 * stepFlex;
        rCalfX = 1.38 * liftArc + 0.62 * stepFlex;
        rFootX = -0.28 * liftArc - 0.08 * stepFlex;
        rThighZ = -0.12 * liftArc;
        lThighX = -0.18 * u;
        lCalfX = 0.34 * u;
        lFootX = -0.16 * u;
        // Right hand stabilizes on roof/pillar edge as character steps up
        rArmX = -0.64 * u; rForeX = -0.58 * u;
        lArmX = -0.28 * u; lForeX = -0.45 * u;
      }
      computedPelvisY = this._computeStancePelvisY(m, lThighX, lCalfX, rThighX, rCalfX);
    } else if (t < 0.72) {
      // Phase 3: Duck head/torso under roof cantrail, swing trailing leg cleanly over 0.56m sill into cabin
      useStanceFK = false;
      const u = smoothstep01((t - 0.49) / 0.23);
      const duckPeak = Math.sin(u * Math.PI);
      pelvisX = lerp(0.05, -0.07, u);
      pelvisY = (isPassenger ? -0.18 : 0.18) * (1 - u);
      spineX = 0.16 * (1 - u) + 0.28 * duckPeak - 0.09 * u;
      chestX = 0.10 * (1 - u) + 0.18 * duckPeak - 0.05 * u;
      neckX = 0.06 * (1 - u) + 0.14 * duckPeak + 0.09 * u;
      headX = 0.08 * duckPeak + 0.06 * u;

      const trailLift = Math.sin(u * Math.PI);
      if (isPassenger) {
        lThighX = lerp(-0.85, -1.48, u);
        lCalfX = lerp(0.95, 0.58, u);
        lFootX = lerp(-0.10, 0.22, u);
        rThighX = lerp(-0.35, -1.48, u) - 0.42 * trailLift;
        rCalfX = lerp(0.55, 0.58, u) + 0.85 * trailLift;
        rFootX = lerp(-0.15, 0.22, u) - 0.24 * trailLift;
        lArmX = lerp(-0.64, -0.44, u); lForeX = lerp(-0.58, -0.82, u);
        rArmX = lerp(-0.28, -0.44, u); rForeX = lerp(-0.45, -0.82, u);
      } else {
        rThighX = lerp(-0.85, -1.46, u);
        rCalfX = lerp(0.95, 0.56, u);
        rFootX = lerp(-0.10, 0.24, u);
        lThighX = lerp(-0.35, -1.48, u) - 0.42 * trailLift;
        lCalfX = lerp(0.55, 0.60, u) + 0.85 * trailLift;
        lFootX = lerp(-0.15, 0.22, u) - 0.24 * trailLift;
        rArmX = lerp(-0.64, -0.76, u); rForeX = lerp(-0.58, -0.68, u);
        lArmX = lerp(-0.28, -0.65, u); lForeX = lerp(-0.45, -0.65, u);
      }
      const boardStandY = this._computeStancePelvisY(m, -0.35, 0.55, -0.55, 0.62);
      computedPelvisY = lerp(boardStandY, m.seatedPelvisY, u);
    } else {
      // Phase 4 & 5: Seated cleanly in cabin; outer arm reaches briefly to pull door shut, then settles
      useStanceFK = false;
      const uClose = clamp01((t - 0.74) / 0.24);
      const reachPull = Math.sin(uClose * Math.PI);
      this._writeSeatedBones(bm, m, 1, m.seatedPelvisY);
      if (isPassenger) {
        setBoneRot(bm, 'RightUpperArm', -0.44 - 0.36 * reachPull, -0.12 - 0.34 * reachPull, 0.18 + 0.34 * reachPull);
        setBoneRot(bm, 'RightForearm', -0.82 + 0.24 * reachPull, 0.10, 0.06);
      } else {
        setBoneRot(bm, 'LeftUpperArm', -0.76 + 0.12 * reachPull, 0.10 + 0.44 * reachPull, -0.16 - 0.42 * reachPull);
        setBoneRot(bm, 'LeftForearm', -0.68 + 0.24 * reachPull, -0.18, -0.12);
      }
      return;
    }

    const pelvis = bm.Pelvis;
    if (pelvis) {
      pelvis.position.x = 0;
      pelvis.position.y = useStanceFK
        ? Math.max(m.seatedPelvisY, computedPelvisY)
        : computedPelvisY;
      pelvis.position.z = 0.01;
    }

    setBoneRot(bm, 'Pelvis', pelvisX, pelvisY, pelvisZ);
    setBoneRot(bm, 'Spine', spineX, spineY, 0);
    setBoneRot(bm, 'Chest', chestX, 0, 0);
    setBoneRot(bm, 'Neck', neckX, 0, 0);
    setBoneRot(bm, 'Head', headX, headY, 0);

    setBoneRot(bm, 'LeftThigh', lThighX, 0, lThighZ);
    setBoneRot(bm, 'LeftCalf', lCalfX, 0, 0);
    setBoneRot(bm, 'LeftFoot', lFootX, 0, 0);
    setBoneRot(bm, 'RightThigh', rThighX, 0, rThighZ);
    setBoneRot(bm, 'RightCalf', rCalfX, 0, 0);
    setBoneRot(bm, 'RightFoot', rFootX, 0, 0);

    setBoneRot(bm, 'LeftUpperArm', lArmX, lArmY, lArmZ);
    setBoneRot(bm, 'LeftForearm', lForeX, lForeY, 0);
    setBoneRot(bm, 'RightUpperArm', rArmX, rArmY, rArmZ);
    setBoneRot(bm, 'RightForearm', rForeX, rForeY, 0);
  }

  /**
   * Articulated Multi-Phase Exit Pose (driver & passenger mirror-calibrated).
   */
  _applyExitPose(rig) {
    const bm = rig.boneMap;
    const m = this._getLegMetrics(rig);
    const t = clamp01(this._timer / this._exitDuration);
    const onRightSide = this._exitDoorId === 'frontRight' || this._exitDoorId === 'rearRight';

    if (t < 0.27) {
      // Phase 1: Release steering wheel / lap & reach arm out to open the door while seated inside
      const u = smoothstep01(t / 0.27);
      const reach = Math.sin(u * Math.PI);
      this._writeSeatedBones(bm, m, 1, m.seatedPelvisY);
      setBoneRot(bm, 'Head', 0.05, (onRightSide ? -0.45 : 0.45) * u, 0);
      setBoneRot(bm, 'Spine', -0.09 + 0.08 * u, (onRightSide ? -0.18 : 0.18) * u, 0);
      if (onRightSide) {
        setBoneRot(bm, 'RightUpperArm', -0.52 - 0.34 * reach, -0.35 * reach, 0.38 * reach);
        setBoneRot(bm, 'RightForearm', -0.68 + 0.24 * reach, 0.12, 0.08);
      } else {
        setBoneRot(bm, 'LeftUpperArm', -0.62 - 0.32 * reach, 0.35 * reach, -0.40 * reach);
        setBoneRot(bm, 'LeftForearm', -0.68 + 0.24 * reach, -0.12, -0.08);
      }
      return;
    }

    let lThighX = -1.48, lCalfX = 0.58, lFootX = 0.22, lThighZ = 0.04;
    let rThighX = -1.46, rCalfX = 0.56, rFootX = 0.24, rThighZ = -0.04;
    let spineX = 0, spineY = 0, chestX = 0, neckX = 0, headX = 0, headY = 0;
    let lArmX = 0.04, lArmY = 0, lArmZ = 0.08, lForeX = -0.18;
    let rArmX = 0.04, rArmY = 0, rArmZ = -0.08, rForeX = -0.18;
    let pelvisX = 0, pelvisY = 0;
    let useStanceFK = false;
    let computedPelvisY = m.seatedPelvisY;

    if (t < 0.52) {
      // Phase 2: Swing legs out over 0.56m sill, duck head under cantrail, plant outer foot on running board
      const u = smoothstep01((t - 0.27) / 0.25);
      const sillArc = Math.sin(u * Math.PI);
      pelvisX = lerp(-0.07, 0.04, u);
      pelvisY = (onRightSide ? -0.16 : 0.16) * (1 - u);
      spineX = lerp(-0.04, 0.16, u) + 0.24 * sillArc;
      chestX = lerp(-0.05, 0.10, u) + 0.16 * sillArc;
      neckX = 0.12 * sillArc;
      headX = 0.08 * sillArc;

      if (onRightSide) {
        // Right leg steps out first over passenger sill onto running board
        rThighX = lerp(-1.48, -0.52, u) - 0.38 * sillArc;
        rCalfX = lerp(0.58, 0.68, u) + 0.72 * sillArc;
        rFootX = lerp(0.22, -0.14, u) - 0.18 * sillArc;
        lThighX = lerp(-1.48, -0.82, u) - 0.28 * sillArc;
        lCalfX = lerp(0.58, 0.96, u) + 0.42 * sillArc;
        lFootX = lerp(0.22, -0.10, u);
        lArmX = lerp(-0.44, -0.52, u); lForeX = -0.55;
        rArmX = lerp(-0.44, -0.25, u); rForeX = -0.45;
      } else {
        // Left leg steps out first over driver sill onto running board
        lThighX = lerp(-1.48, -0.52, u) - 0.38 * sillArc;
        lCalfX = lerp(0.60, 0.68, u) + 0.72 * sillArc;
        lFootX = lerp(0.22, -0.14, u) - 0.18 * sillArc;
        rThighX = lerp(-1.46, -0.82, u) - 0.28 * sillArc;
        rCalfX = lerp(0.56, 0.96, u) + 0.42 * sillArc;
        rFootX = lerp(0.24, -0.10, u);
        rArmX = lerp(-0.65, -0.52, u); rForeX = -0.55;
        lArmX = lerp(-0.55, -0.25, u); lForeX = -0.45;
      }
      const boardStandY = this._computeStancePelvisY(m, lThighX, lCalfX, rThighX, rCalfX);
      computedPelvisY = lerp(m.seatedPelvisY, boardStandY, u);
    } else if (t < 0.76) {
      // Phase 3: Plant outer foot onto ground, bring second foot down beside it, and rise cleanly upright
      useStanceFK = true;
      const u = smoothstep01((t - 0.52) / 0.24);
      const stepDown = Math.sin(u * Math.PI);
      spineX = lerp(0.16, 0.0, u);
      chestX = lerp(0.10, 0.0, u);
      pelvisX = lerp(0.04, 0.0, u);

      if (onRightSide) {
        rThighX = lerp(-0.52, 0.0, u);
        rCalfX = lerp(0.68, 0.0, u);
        rFootX = lerp(-0.14, 0.0, u);
        lThighX = lerp(-0.82, 0.0, u) - 0.35 * stepDown;
        lCalfX = lerp(0.96, 0.0, u) + 0.55 * stepDown;
        lFootX = lerp(-0.10, 0.0, u) - 0.18 * stepDown;
        lArmX = lerp(-0.52, 0.04, u); lForeX = lerp(-0.55, -0.18, u);
        rArmX = lerp(-0.25, 0.04, u); rForeX = lerp(-0.45, -0.18, u);
      } else {
        lThighX = lerp(-0.52, 0.0, u);
        lCalfX = lerp(0.68, 0.0, u);
        lFootX = lerp(-0.14, 0.0, u);
        rThighX = lerp(-0.82, 0.0, u) - 0.35 * stepDown;
        rCalfX = lerp(0.96, 0.0, u) + 0.55 * stepDown;
        rFootX = lerp(-0.10, 0.0, u) - 0.18 * stepDown;
        rArmX = lerp(-0.52, 0.04, u); rForeX = lerp(-0.55, -0.18, u);
        lArmX = lerp(-0.25, 0.04, u); lForeX = lerp(-0.45, -0.18, u);
      }
      computedPelvisY = this._computeStancePelvisY(m, lThighX, lCalfX, rThighX, rCalfX);
    } else {
      // Phase 4: Stand upright on ground clear of door swing and push door closed cleanly
      useStanceFK = true;
      const u = smoothstep01((t - 0.76) / 0.24);
      const push = Math.sin(u * Math.PI);
      lThighX = 0; lCalfX = 0; lFootX = 0;
      rThighX = 0; rCalfX = 0; rFootX = 0;
      spineX = 0.05 * push;
      spineY = (onRightSide ? 0.14 : -0.14) * push;
      if (onRightSide) {
        lArmX = -0.52 * push; lArmY = 0.22 * push; lForeX = -0.38 * push - 0.18;
      } else {
        rArmX = -0.52 * push; rArmY = -0.22 * push; rForeX = -0.38 * push - 0.18;
      }
      computedPelvisY = m.pelvisBindY;
    }

    const pelvis = bm.Pelvis;
    if (pelvis) {
      pelvis.position.x = 0;
      pelvis.position.y = useStanceFK
        ? Math.max(m.seatedPelvisY, computedPelvisY)
        : computedPelvisY;
      pelvis.position.z = 0.01;
    }

    setBoneRot(bm, 'Pelvis', pelvisX, pelvisY, 0);
    setBoneRot(bm, 'Spine', spineX, spineY, 0);
    setBoneRot(bm, 'Chest', chestX, 0, 0);
    setBoneRot(bm, 'Neck', neckX, 0, 0);
    setBoneRot(bm, 'Head', headX, headY, 0);

    setBoneRot(bm, 'LeftThigh', lThighX, 0, lThighZ);
    setBoneRot(bm, 'LeftCalf', lCalfX, 0, 0);
    setBoneRot(bm, 'LeftFoot', lFootX, 0, 0);
    setBoneRot(bm, 'RightThigh', rThighX, 0, rThighZ);
    setBoneRot(bm, 'RightCalf', rCalfX, 0, 0);
    setBoneRot(bm, 'RightFoot', rFootX, 0, 0);

    setBoneRot(bm, 'LeftUpperArm', lArmX, lArmY, lArmZ);
    setBoneRot(bm, 'LeftForearm', lForeX, 0, 0);
    setBoneRot(bm, 'RightUpperArm', rArmX, rArmY, rArmZ);
    setBoneRot(bm, 'RightForearm', rForeX, 0, 0);
  }

  _applyVehiclePose(rig) {
    if (!rig?.bones || !rig?.boneMap) return;
    resetBonesToBindPose(rig.bones);
    const m = this._getLegMetrics(rig);

    if (this.state === 'entering') {
      this._applyEntryPose(rig);
      return;
    }
    if (this.state === 'exiting') {
      this._applyExitPose(rig);
      return;
    }
    this._writeSeatedBones(rig.boneMap, m, 1, m.seatedPelvisY);
  }

  _syncSleepingBodyPosition(footPos, yaw) {
    if (!this.playerController?.body) return;
    const halfH = (this.playerController.config?.capsuleHeight ?? 1.78) * 0.5;
    this.playerController.body.position[0] = footPos[0];
    this.playerController.body.position[1] = footPos[1] + halfH;
    this.playerController.body.position[2] = footPos[2];
    this.playerController.body.prevPosition[0] = footPos[0];
    this.playerController.body.prevPosition[1] = footPos[1] + halfH;
    this.playerController.body.prevPosition[2] = footPos[2];
    this.playerController._visualFootPos[0] = footPos[0];
    this.playerController._visualFootPos[1] = footPos[1];
    this.playerController._visualFootPos[2] = footPos[2];
    this.playerController.facingYaw = yaw;
  }

  update(dt) {
    if (this.state === 'on_foot' || !this.playerController) return;

    const rigAdapter = this.playerController.rig;

    if (this.state === 'approaching') {
      if (Math.abs(this.physics.state.speedMps) > 2.0 || this.physics.locked) {
        this.state = 'on_foot';
        this.animPhase = 'idle';
        this.playerController.body.sleeping = false;
        rigAdapter?.setHeadVisible?.(true);
        return;
      }

      const target = this._approachWaypoints[this._approachIndex];
      if (!target) {
        this.beginEnter();
        return;
      }

      const dx = target[0] - this._approachPos[0];
      const dz = target[2] - this._approachPos[2];
      const dist = Math.hypot(dx, dz);
      const stepDist = this._approachSpeedMps * dt;
      let turnDelta = 0;

      if (dist <= Math.max(0.08, stepDist)) {
        this._approachPos[0] = target[0];
        this._approachPos[1] = this._getGroundHeight(target[0], target[1], target[2]);
        this._approachPos[2] = target[2];
        this._approachIndex++;
      } else {
        this._approachPos[0] += (dx / dist) * stepDist;
        this._approachPos[2] += (dz / dist) * stepDist;
        this._approachPos[1] = this._getGroundHeight(this._approachPos[0], this._approachPos[1], this._approachPos[2]);

        const targetYaw = Math.atan2(dx, dz);
        const diff = wrapAngleDiff(targetYaw, this.playerController.facingYaw);
        const nextYaw = this.playerController.facingYaw + diff * Math.min(1, dt * 12);
        turnDelta = wrapAngleDiff(nextYaw, this._prevApproachYaw) / Math.max(dt, 1e-4);
        this.playerController.facingYaw = nextYaw;
        this._prevApproachYaw = nextYaw;
      }

      this._syncSleepingBodyPosition(this._approachPos, this.playerController.facingYaw);

      rigAdapter?.setHeadVisible?.(true);
      this.playerController.animator?.update?.(dt, 'walk', {
        horizontalSpeed: this._approachSpeedMps,
        verticalVelocity: 0,
        grounded: true,
        turnDelta
      });
      rigAdapter?.updateTransform?.(this._approachPos, this.playerController.facingYaw);
      rigAdapter?.updateSkinning?.();

      if (this._approachIndex >= this._approachWaypoints.length) {
        this.beginEnter();
      }
      return;
    }

    if (this.state === 'entering') {
      const doorOpenEnough = this.interactions.isDoorOpenEnough(this._entryDoorId, 0.80) ||
        this.interactions.getState(this._entryDoorId) === 'blocked';
      if (doorOpenEnough) this._doorOpenedGatePassed = true;
      const doorWaitGateT = 0.27;
      const nextTime = this._timer + dt;
      // Hold at threshold until door swings open before stepping onto running board
      if (!this._doorOpenedGatePassed && nextTime > doorWaitGateT * this._entryDuration) {
        this._timer = doorWaitGateT * this._entryDuration;
      } else {
        this._timer = nextTime;
      }

      const t = clamp01(this._timer / this._entryDuration);
      const sideSign = this.seatRole === 'passenger' ? -1 : 1;
      const vehYaw = this.physics.state.yaw;
      const boardYaw = vehYaw + (this.seatRole === 'passenger' ? Math.PI * 0.5 : -Math.PI * 0.5);
      const boardPt = this.vehicle.bodyNode.localToWorldPoint([sideSign * 1.02, 0.388, 0.12], this._scratchBoard);
      const seatPt = this.vehicle.bodyNode.localToWorldPoint(this._computeSeatLocalAnchor(), this._scratchSeat);

      let curX, curY, curZ, curYaw;
      if (t < 0.27) {
        // Phase 1: Stand squarely at doorway on ground, turn cleanly toward door handle
        this.animPhase = 'opening_door';
        const u = smoothstep01(t / 0.27);
        curX = this._startPos[0];
        curY = this._startPos[1];
        curZ = this._startPos[2];
        curYaw = this._startYaw + wrapAngleDiff(boardYaw, this._startYaw) * u;
      } else if (t < 0.49) {
        // Phase 2: Lift first foot and step up onto running board (0.388m)
        this.animPhase = 'lift_first_foot';
        const u = smoothstep01((t - 0.27) / 0.22);
        curX = lerp(this._startPos[0], boardPt[0], u);
        curY = lerp(this._startPos[1], boardPt[1], u);
        curZ = lerp(this._startPos[2], boardPt[2], u);
        curYaw = boardYaw;
      } else if (t < 0.72) {
        // Phase 3: Duck under cantrail and swing legs/body over sill onto seat
        this.animPhase = 'enter_cabin';
        const u = smoothstep01((t - 0.49) / 0.23);
        curX = lerp(boardPt[0], seatPt[0], u);
        curY = lerp(boardPt[1], seatPt[1], u) + Math.sin(u * Math.PI) * 0.04;
        curZ = lerp(boardPt[2], seatPt[2], u);
        curYaw = boardYaw + wrapAngleDiff(vehYaw, boardYaw) * u;
      } else {
        // Phase 4 & 5: Seated cleanly, trigger door close once safely inside cabin
        this.animPhase = t < 0.75 ? 'settle_seat' : 'closing_door';
        curX = seatPt[0];
        curY = seatPt[1];
        curZ = seatPt[2];
        curYaw = vehYaw;
        if (t >= 0.74 && !this._doorCloseTriggered) {
          this._doorCloseTriggered = true;
          this.interactions.close(this._entryDoorId);
        }
      }

      this._curPos[0] = curX;
      this._curPos[1] = curY;
      this._curPos[2] = curZ;
      this._curYaw = curYaw;
      this._syncSleepingBodyPosition(this._curPos, curYaw);

      rigAdapter?.setHeadVisible?.(true);
      rigAdapter?.updateTransform?.(this._curPos, curYaw);
      this._applyVehiclePose(rigAdapter?.rig);
      rigAdapter?.updateSkinning?.();

      const doorClosedOrDone = this.interactions.isDoorClosed(this._entryDoorId) ||
        this.interactions.getState(this._entryDoorId) === 'blocked' ||
        this._timer >= this._entryDuration + 0.45;
      if (t >= 1 && doorClosedOrDone) {
        this.state = 'seated';
        this.animPhase = 'seated';
      }
      return;
    }

    if (this.state === 'seated') {
      this.animPhase = 'seated';
      this._computeSeatWorldMatrix(this._seatWorldMat);
      rigAdapter?.updateTransformMatrix?.(this._seatWorldMat);
      this._applyVehiclePose(rigAdapter?.rig);
      rigAdapter?.updateSkinning?.();

      const p = this.physics.state.position;
      this._syncSleepingBodyPosition([p[0], p[1] + 0.3, p[2]], this.physics.state.yaw);
      return;
    }

    if (this.state === 'exiting') {
      const doorOpenEnough = this.interactions.isDoorOpenEnough(this._exitDoorId, 0.80) ||
        this.interactions.getState(this._exitDoorId) === 'blocked';
      if (doorOpenEnough) this._doorOpenedGatePassed = true;
      const doorWaitGateT = 0.27;
      const nextTime = this._timer + dt;
      // Do NOT move body/legs through doorway until exit door has opened
      if (!this._doorOpenedGatePassed && nextTime > doorWaitGateT * this._exitDuration) {
        this._timer = doorWaitGateT * this._exitDuration;
      } else {
        this._timer = nextTime;
      }

      const t = clamp01(this._timer / this._exitDuration);
      const onRightSide = this._exitDoorId === 'frontRight' || this._exitDoorId === 'rearRight';
      const exitSideSign = onRightSide ? -1 : 1;
      const exitLocalZ = (this._exitDoorId === 'rearLeft' || this._exitDoorId === 'rearRight') ? -0.68 : 0.12;

      const vehYaw = this.physics.state.yaw;
      const exitOutYaw = vehYaw + (onRightSide ? -Math.PI * 0.5 : Math.PI * 0.5);
      const seatPt = this.vehicle.bodyNode.localToWorldPoint(this._computeSeatLocalAnchor(), this._scratchSeat);
      const boardPt = this.vehicle.bodyNode.localToWorldPoint([exitSideSign * 1.02, 0.388, exitLocalZ], this._scratchBoard);
      const standPt = this._exitStandWorld;

      let curX, curY, curZ, curYaw;
      if (t < 0.27) {
        // Phase 1: Stay seated while unlatching and opening door
        this.animPhase = 'exiting_open_door';
        const u = smoothstep01(t / 0.27);
        curX = seatPt[0];
        curY = seatPt[1];
        curZ = seatPt[2];
        curYaw = vehYaw + wrapAngleDiff(exitOutYaw, vehYaw) * (0.25 * u);
      } else if (t < 0.52) {
        // Phase 2: Swing legs over sill and step onto running board (0.388m)
        this.animPhase = 'exiting_step_board';
        const u = smoothstep01((t - 0.27) / 0.25);
        curX = lerp(seatPt[0], boardPt[0], u);
        curY = lerp(seatPt[1], boardPt[1], u) + Math.sin(u * Math.PI) * 0.04;
        curZ = lerp(seatPt[2], boardPt[2], u);
        const startExitYaw = vehYaw + wrapAngleDiff(exitOutYaw, vehYaw) * 0.25;
        curYaw = startExitYaw + wrapAngleDiff(exitOutYaw, startExitYaw) * u;
      } else if (t < 0.76) {
        // Phase 3: Step down cleanly onto ground standPt and stand upright
        this.animPhase = 'exiting_stand_up';
        const u = smoothstep01((t - 0.52) / 0.24);
        curX = lerp(boardPt[0], standPt[0], u);
        curY = lerp(boardPt[1], standPt[1], u);
        curZ = lerp(boardPt[2], standPt[2], u);
        curYaw = exitOutYaw;
      } else {
        // Phase 4: Stand firmly on ground clear of door arc and close door completely
        this.animPhase = 'exiting_close_door';
        curX = standPt[0];
        curY = standPt[1];
        curZ = standPt[2];
        curYaw = exitOutYaw;
        if (t >= 0.75 && !this._doorCloseTriggered) {
          this._doorCloseTriggered = true;
          this.interactions.close(this._exitDoorId);
        }
      }

      this._curPos[0] = curX;
      this._curPos[1] = curY;
      this._curPos[2] = curZ;
      this._curYaw = curYaw;
      this._syncSleepingBodyPosition(this._curPos, curYaw);

      rigAdapter?.setHeadVisible?.(true);
      rigAdapter?.updateTransform?.(this._curPos, curYaw);
      this._applyVehiclePose(rigAdapter?.rig);
      rigAdapter?.updateSkinning?.();

      const doorClosedOrDone = this.interactions.isDoorClosed(this._exitDoorId) ||
        this.interactions.getState(this._exitDoorId) === 'blocked' ||
        this._timer >= this._exitDuration + 0.45;
      if (t >= 1 && doorClosedOrDone) {
        this.state = 'on_foot';
        this.animPhase = 'idle';
        this.playerController.animator?.setCustomPoseCallback?.(null);
        this.playerController.body.sleeping = false;
        this.playerController.teleport(standPt, exitOutYaw);
        this.playerController.animator?.update?.(0, 'idle', {
          horizontalSpeed: 0,
          verticalVelocity: 0,
          grounded: true,
          turnDelta: 0
        });
        rigAdapter?.setHeadVisible?.(true);
        rigAdapter?.updateSkinning?.();
        this.physics.setDriverOccupied(false);
        this.physics.setControls({ active: false, throttle: 0, brake: 0, steer: 0, handbrake: true });
      }
    }
  }
}
