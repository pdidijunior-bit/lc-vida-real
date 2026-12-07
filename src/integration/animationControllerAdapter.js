import { CharacterAnimator } from '../characters/animations/animations.js';

export const LOCOMOTION_STATES = Object.freeze({
  IDLE: 'idle',
  WALK: 'walk',
  FAST_WALK: 'fastWalk',
  RUN: 'run',
  SPRINT: 'sprint',
  WALK_BACKWARD: 'walkBackward',
  STRAFE_LEFT: 'strafeLeft',
  STRAFE_RIGHT: 'strafeRight',
  JUMP: 'jump',
  FALL: 'fall',
  LAND: 'land'
});

/**
 * Connects CharacterController kinematics to CAIRO 3D's 15-clip keyframed
 * skeletal CharacterAnimator and flushes vertex skinning onto CairoLCEngineAdapter.
 */
export class AnimationControllerAdapter {
  constructor(rigAdapter) {
    this.rigAdapter = rigAdapter;
    this.animator = new CharacterAnimator(rigAdapter.rig);
    this.state = LOCOMOTION_STATES.IDLE;
    this._wasGrounded = true;
    this._lastImpactSpeed = 0;
    this._customPoseCallback = null;
  }

  setRig(rig) {
    this.animator.setRig(rig);
  }

  setCustomPoseCallback(fn) {
    this._customPoseCallback = typeof fn === 'function' ? fn : null;
  }

  triggerLandingImpact(impactSpeed) {
    this.animator.triggerLandingImpact(impactSpeed);
  }

  setPoseOverride(clipName) {
    this.animator.setPoseOverride(clipName);
    this.rigAdapter?.updateSkinning?.();
  }

  getAllClips() {
    return this.animator.getAllClips();
  }

  resolveLocomotionState(controllerState, context = {}) {
    const hSpeed = context.horizontalSpeed ?? 0;
    const vy = context.verticalVelocity ?? 0;
    const grounded = context.grounded ?? true;
    const forwardSpeed = context.forwardSpeed ?? hSpeed;
    const strafeSpeed = context.strafeSpeed ?? 0;
    const isFirstPerson = Boolean(context.isFirstPerson);
    const sprint = Boolean(context.sprint);
    const landActive = Boolean(context.landActive);

    if (!grounded) {
      return vy > 0.25 ? LOCOMOTION_STATES.JUMP : LOCOMOTION_STATES.FALL;
    }

    if (landActive && hSpeed < 0.85) {
      return LOCOMOTION_STATES.LAND;
    }

    if (hSpeed > 0.25) {
      if (isFirstPerson && Math.abs(strafeSpeed) > Math.abs(forwardSpeed) * 1.15) {
        return strafeSpeed > 0 ? LOCOMOTION_STATES.STRAFE_RIGHT : LOCOMOTION_STATES.STRAFE_LEFT;
      }
      if (isFirstPerson && forwardSpeed < -0.45) {
        return LOCOMOTION_STATES.WALK_BACKWARD;
      }
      if (sprint) {
        return hSpeed > 6.4 ? LOCOMOTION_STATES.SPRINT : LOCOMOTION_STATES.RUN;
      }
      if (hSpeed > 3.1) {
        return LOCOMOTION_STATES.FAST_WALK;
      }
      return LOCOMOTION_STATES.WALK;
    }

    if (controllerState && Object.values(LOCOMOTION_STATES).includes(controllerState)) {
      return controllerState;
    }
    return LOCOMOTION_STATES.IDLE;
  }

  update(dt, controllerState, context = {}) {
    const grounded = context.grounded ?? true;
    const vy = context.verticalVelocity ?? 0;
    const hSpeed = context.horizontalSpeed ?? 0;
    const turnDelta = context.turnDelta ?? 0;

    if (this._wasGrounded && !grounded) {
      this._lastImpactSpeed = 0;
    } else if (!grounded && vy < 0) {
      this._lastImpactSpeed = Math.max(this._lastImpactSpeed, Math.abs(vy));
    } else if (!this._wasGrounded && grounded) {
      const impact = context.landingImpactSpeed ?? this._lastImpactSpeed;
      if (impact > 1.2) {
        this.animator.triggerLandingImpact(impact);
      }
      this._lastImpactSpeed = 0;
    }
    this._wasGrounded = grounded;

    if (this._customPoseCallback) {
      this._customPoseCallback(this.rigAdapter?.rig, dt);
      this.rigAdapter?.updateSkinning?.();
      return this.state;
    }

    const state = this.resolveLocomotionState(controllerState, context);
    this.state = state;
    this.animator.update(
      dt,
      state,
      hSpeed,
      turnDelta,
      context.windSpeed ?? 2.0,
      context.windAngle ?? 0.35
    );
    this.rigAdapter?.updateSkinning?.();
    return state;
  }
}
