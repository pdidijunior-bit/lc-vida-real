import { PhysicsBody } from '../physics/PhysicsBody.js';
import { PHYSICS_MATERIALS } from '../physics/PhysicsMaterials.js';
import { createCapsuleShape } from '../physics/CollisionShapes.js';
import { LOCOMOTION_STATES } from '../../integration/animationControllerAdapter.js';

export const CHARACTER_STATES = LOCOMOTION_STATES;

export const DEFAULT_CONTROLLER_CONFIG = Object.freeze({
  mass: 75,
  capsuleRadius: 0.34,
  capsuleHeight: 1.78,
  walkSpeed: 3.8,
  runSpeed: 9.2,
  groundAccel: 30.0,
  groundDecel: 24.0,
  airAccel: 11.0,
  jumpHeight: 1.22,
  maxStepHeight: 0.36,
  turnSpeed: 12.0,
  coyoteTime: 0.11,
  jumpBufferTime: 0.12,
  landingDuration: 0.14
});

function wrapAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class CharacterController {
  constructor(rig, animator, options = {}) {
    this.rig = rig;
    this.animator = animator;
    this.config = { ...DEFAULT_CONTROLLER_CONFIG, ...(options.config ?? {}) };

    const halfH = this.config.capsuleHeight * 0.5;
    const spawnFoot = options.spawnPosition ?? [0, 0, 0];
    this.body = new PhysicsBody({
      id: options.id ?? 'player_character',
      mass: this.config.mass,
      position: [spawnFoot[0], spawnFoot[1] + halfH, spawnFoot[2]],
      velocity: [0, 0, 0],
      material: PHYSICS_MATERIALS.PLAYER,
      shape: createCapsuleShape(this.config.capsuleRadius, this.config.capsuleHeight),
      linearDamping: 0.08
    });

    this.facingYaw = options.spawnYaw ?? 0;
    this.state = LOCOMOTION_STATES.IDLE;
    this.grounded = true;
    this.body.grounded = true;
    this.surfaceType = 'sidewalk';

    this._input = {
      moveX: 0,
      moveY: 0,
      jump: false,
      sprint: false,
      cameraYaw: 0,
      firstPerson: false
    };
    this._prevJumpDown = false;
    this._jumpBuffer = 0;
    this._coyoteTimer = 0;
    this._landTimer = 0;
    this._turnDelta = 0;
    this._maxFallSpeed = 0;
    this._landingImpactSpeed = 0;
    this._visualFootPos = [...spawnFoot];
    this._lastStepUp = false;
    this._lastContacts = [];
    this._sprintAllowed = true;

    this._syncRig(this._visualFootPos);
  }

  setSprintAllowed(allowed) {
    this._sprintAllowed = Boolean(allowed);
  }

  setRig(rig) {
    this.rig = rig;
    this._syncRig(this._visualFootPos);
  }

  setCapsuleHeight(height) {
    const nextH = Math.max(1.2, Math.min(2.3, Number(height) || this.config.capsuleHeight));
    const prevHalf = this.config.capsuleHeight * 0.5;
    const nextHalf = nextH * 0.5;
    const footY = this.body.position[1] - prevHalf;
    const prevFootY = this.body.prevPosition[1] - prevHalf;
    this.config.capsuleHeight = nextH;
    this.body.shape = createCapsuleShape(this.config.capsuleRadius, nextH);
    this.body.position[1] = footY + nextHalf;
    this.body.prevPosition[1] = prevFootY + nextHalf;
    this._syncRig(this._visualFootPos);
  }

  setCommand(cmd, cameraYaw = 0, firstPerson = false) {
    this._input.moveX = Math.max(-1, Math.min(1, cmd.moveX ?? 0));
    this._input.moveY = Math.max(-1, Math.min(1, cmd.moveY ?? 0));
    const jumpNow = Boolean(cmd.jump);
    if (jumpNow && !this._prevJumpDown) {
      this._jumpBuffer = this.config.jumpBufferTime;
    }
    this._prevJumpDown = jumpNow;
    this._input.jump = jumpNow;
    this._input.sprint = Boolean(cmd.sprint);
    this._input.cameraYaw = cameraYaw;
    this._input.firstPerson = firstPerson;
  }

  getFootPosition(out = [0, 0, 0]) {
    const halfH = this.config.capsuleHeight * 0.5;
    out[0] = this.body.position[0];
    out[1] = this.body.position[1] - halfH;
    out[2] = this.body.position[2];
    return out;
  }

  getVisualFootPosition() {
    return this._visualFootPos;
  }

  teleport(footPosition, yaw = this.facingYaw) {
    const halfH = this.config.capsuleHeight * 0.5;
    this.body.position[0] = footPosition[0];
    this.body.position[1] = footPosition[1] + halfH;
    this.body.position[2] = footPosition[2];
    this.body.prevPosition[0] = this.body.position[0];
    this.body.prevPosition[1] = this.body.position[1];
    this.body.prevPosition[2] = this.body.position[2];
    this.body.velocity[0] = 0;
    this.body.velocity[1] = 0;
    this.body.velocity[2] = 0;
    this.facingYaw = yaw;
    this._visualFootPos = [...footPosition];
    this._syncRig(this._visualFootPos);
  }

  fixedPreStep(dt, gravity) {
    if (this.body.sleeping) return;
    if (this._jumpBuffer > 0) this._jumpBuffer = Math.max(0, this._jumpBuffer - dt);
    if (this._landTimer > 0) this._landTimer = Math.max(0, this._landTimer - dt);
    if (this.grounded) {
      this._coyoteTimer = this.config.coyoteTime;
    } else if (this._coyoteTimer > 0) {
      this._coyoteTimer = Math.max(0, this._coyoteTimer - dt);
    }

    // Camera-relative world movement direction (camera looks along [-sin(yaw), -cos(yaw)])
    const yaw = this._input.cameraYaw;
    const fwdX = -Math.sin(yaw);
    const fwdZ = -Math.cos(yaw);
    const rightX = Math.cos(yaw);
    const rightZ = -Math.sin(yaw);

    let rawX = this._input.moveX;
    let rawY = this._input.moveY; // +1 = forward, -1 = backward
    const mag = Math.hypot(rawX, rawY);
    if (mag > 1) {
      rawX /= mag;
      rawY /= mag;
    }
    const clampedMag = Math.min(1, mag);

    const wishX = fwdX * rawY + rightX * rawX;
    const wishZ = fwdZ * rawY + rightZ * rawX;
    const wishLen = Math.hypot(wishX, wishZ);
    const dirX = wishLen > 1e-4 ? wishX / wishLen : 0;
    const dirZ = wishLen > 1e-4 ? wishZ / wishLen : 0;

    const wantsSprint = this._input.sprint && this._sprintAllowed;
    const topSpeed = (wantsSprint ? this.config.runSpeed : this.config.walkSpeed) * clampedMag;
    const targetVx = dirX * topSpeed;
    const targetVz = dirZ * topSpeed;

    const vx = this.body.velocity[0];
    const vz = this.body.velocity[2];
    const dvx = targetVx - vx;
    const dvz = targetVz - vz;
    const dvLen = Math.hypot(dvx, dvz);

    // Second law (F = m * a): apply controlled Newtonian horizontal propulsion force
    const accelRate = this.grounded
      ? (clampedMag > 0.05 ? this.config.groundAccel : this.config.groundDecel)
      : this.config.airAccel;
    if (dvLen > 1e-4) {
      const maxDeltaV = accelRate * dt;
      const stepDv = Math.min(dvLen, maxDeltaV);
      const ax = (dvx / dvLen) * (stepDv / dt);
      const az = (dvz / dvLen) * (stepDv / dt);
      this.body.applyAcceleration(ax, 0, az);
    }

    // Smooth character rotation
    const prevYaw = this.facingYaw;
    if (this._input.firstPerson) {
      const targetYaw = Math.atan2(fwdX, fwdZ);
      const diff = wrapAngle(targetYaw - this.facingYaw);
      this.facingYaw = wrapAngle(this.facingYaw + diff * Math.min(1, 18 * dt));
    } else if (wishLen > 0.08) {
      const targetYaw = Math.atan2(dirX, dirZ);
      const diff = wrapAngle(targetYaw - this.facingYaw);
      this.facingYaw = wrapAngle(this.facingYaw + diff * Math.min(1, this.config.turnSpeed * dt));
    }
    this._turnDelta = wrapAngle(this.facingYaw - prevYaw) / Math.max(dt, 1e-4);

    // Physical jump impulse (only when grounded or within coyote window)
    if (this._jumpBuffer > 0 && this._coyoteTimer > 0) {
      const gMag = Math.abs(gravity[1]) || 9.81;
      const jumpVel = Math.sqrt(2 * gMag * this.config.jumpHeight);
      if (this.body.velocity[1] < 0) this.body.velocity[1] = 0;
      this.body.applyImpulse(0, this.body.mass * jumpVel, 0);
      this.grounded = false;
      this.body.grounded = false;
      this._coyoteTimer = 0;
      this._jumpBuffer = 0;
      this.state = LOCOMOTION_STATES.JUMP;
    }
  }

  fixedMoveAndCollide(dt, collisionSystem) {
    if (this.body.sleeping) return;
    const wasGrounded = this.grounded;
    if (!wasGrounded && this.body.velocity[1] < 0) {
      this._maxFallSpeed = Math.max(this._maxFallSpeed, Math.abs(this.body.velocity[1]));
    }

    if (collisionSystem) {
      const res = collisionSystem.resolveCapsuleWorld(
        this.body.position,
        this.body.velocity,
        this.body.shape,
        dt,
        {
          wasGrounded,
          maxStepHeight: this.config.maxStepHeight
        }
      );
      this.body.position[0] = res.position[0];
      this.body.position[1] = res.position[1];
      this.body.position[2] = res.position[2];
      this.body.velocity[0] = res.velocity[0];
      this.body.velocity[1] = res.velocity[1];
      this.body.velocity[2] = res.velocity[2];
      this.grounded = res.grounded;
      this.body.grounded = res.grounded;
      this.body.groundNormal = res.groundNormal;
      this.body.groundMaterial = res.groundMaterial;
      this.surfaceType = res.surfaceType;
      this._lastStepUp = res.steppedUp;
      this._lastContacts = res.contacts;
    } else {
      this.body.integratePosition(dt);
      const halfH = this.config.capsuleHeight * 0.5;
      if (this.body.position[1] - halfH <= 0) {
        this.body.position[1] = halfH;
        this.body.velocity[1] = 0;
        this.grounded = true;
      } else {
        this.grounded = false;
      }
      this.body.grounded = this.grounded;
    }

    if (!wasGrounded && this.grounded) {
      this._landTimer = this.config.landingDuration;
      this._landingImpactSpeed = this._maxFallSpeed;
      this._maxFallSpeed = 0;
    } else if (this.grounded) {
      this._landingImpactSpeed = 0;
      this._maxFallSpeed = 0;
    }
  }

  fixedPostStep(dt) {
    if (this.body.sleeping) return;
    const vx = this.body.velocity[0];
    const vz = this.body.velocity[2];
    const hSpeed = Math.hypot(vx, vz);
    const vy = this.body.velocity[1];

    const charFwdX = Math.sin(this.facingYaw);
    const charFwdZ = Math.cos(this.facingYaw);
    const charRightX = Math.cos(this.facingYaw);
    const charRightZ = -Math.sin(this.facingYaw);
    const forwardSpeed = vx * charFwdX + vz * charFwdZ;
    const strafeSpeed = vx * charRightX + vz * charRightZ;

    if (!this.grounded) {
      this.state = vy > 0.25 ? LOCOMOTION_STATES.JUMP : LOCOMOTION_STATES.FALL;
    } else if (this._landTimer > 0 && hSpeed < 0.85) {
      this.state = LOCOMOTION_STATES.LAND;
    } else if (hSpeed > 0.25) {
      if (this._input.firstPerson && Math.abs(strafeSpeed) > Math.abs(forwardSpeed) * 1.15) {
        this.state = strafeSpeed > 0 ? LOCOMOTION_STATES.STRAFE_RIGHT : LOCOMOTION_STATES.STRAFE_LEFT;
      } else if (this._input.firstPerson && forwardSpeed < -0.45) {
        this.state = LOCOMOTION_STATES.WALK_BACKWARD;
      } else if (this._input.sprint && this._sprintAllowed) {
        this.state = hSpeed > 6.4 ? LOCOMOTION_STATES.SPRINT : LOCOMOTION_STATES.RUN;
      } else {
        this.state = hSpeed > 3.1 ? LOCOMOTION_STATES.FAST_WALK : LOCOMOTION_STATES.WALK;
      }
    } else {
      this.state = LOCOMOTION_STATES.IDLE;
    }

    if (this.animator?.update) {
      this.state = this.animator.update(dt, this.state, {
        horizontalSpeed: hSpeed,
        verticalVelocity: vy,
        forwardSpeed,
        strafeSpeed,
        grounded: this.grounded,
        sprint: this._input.sprint && this._sprintAllowed,
        isFirstPerson: this._input.firstPerson,
        landActive: this._landTimer > 0,
        turnDelta: this._turnDelta,
        landingImpactSpeed: this._landingImpactSpeed
      });
    }
    this._landingImpactSpeed = 0;
  }

  updateVisualInterpolation(alpha = 1) {
    if (this.body.sleeping) return;
    const t = Math.max(0, Math.min(1, alpha));
    const halfH = this.config.capsuleHeight * 0.5;
    const p = this.body.position;
    const prev = this.body.prevPosition;
    this._visualFootPos[0] = prev[0] + (p[0] - prev[0]) * t;
    this._visualFootPos[1] = (prev[1] + (p[1] - prev[1]) * t) - halfH;
    this._visualFootPos[2] = prev[2] + (p[2] - prev[2]) * t;
    this._syncRig(this._visualFootPos);
  }

  _syncRig(footPos) {
    this.rig?.updateTransform(footPos, this.facingYaw);
  }
}
