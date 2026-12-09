export const DEFAULT_KEY_MAP = Object.freeze({
  forward: ['w', 'arrowup'],
  backward: ['s', 'arrowdown'],
  left: ['a', 'arrowleft'],
  right: ['d', 'arrowright'],
  jump: [' ', 'space'],
  sprint: ['shift'],
  clutch: ['c'],
  shiftUp: ['q'],
  shiftDown: ['z'],
  toggleCamera: ['v'],
  toggleDebug: ['f3', 'p'],
  toggleScaleGrid: ['g'],
  toggleMap: ['m'],
  interact: ['e', 'f'],
  passengerInteract: ['t'],
  doorsInteract: ['r'],
  horn: ['h'],
  lights: ['l'],
  highBeam: ['k'],
  leftSignal: ['['],
  rightSignal: [']'],
  hazard: ['x'],
  ignition: ['i'],
  diffLock: ['u'],
  toggleInventory: ['b']
});

export class InputManager {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.keyMap = { ...DEFAULT_KEY_MAP, ...(options.keyMap ?? {}) };
    this.keys = new Set();

    this._virtualMove = [0, 0];
    this._virtualThrottle = 0;
    this._virtualBrake = 0;
    this._virtualClutch = 0;
    this._virtualJump = false;
    this._virtualSprintToggle = false;
    this._virtualSprintHold = false;
    this._cameraDelta = [0, 0];
    this._zoomDelta = 0;
    this._pendingToggleCamera = false;
    this._pendingToggleDebug = false;
    this._pendingToggleScaleGrid = false;
    this._pendingToggleMap = false;
    this._pendingInteract = false;
    this._pendingPassengerInteract = false;
    this._pendingDoorsInteract = false;
    this._pendingLights = false;
    this._pendingHighBeam = false;
    this._pendingLeftSignal = false;
    this._pendingRightSignal = false;
    this._pendingHazard = false;
    this._pendingIgnition = false;
    this._pendingDiffLock = false;
    this._pendingToggleInventory = false;
    this._pendingShiftUp = false;
    this._pendingShiftDown = false;
    this._pendingDirectGear = null;
    this._pendingQuickSlot = -1;
    this._pendingCanvasTap = null;

    this._cameraPointerId = null;
    this._lastPointer = [0, 0];
    this._pointerStart = [0, 0, 0];
    this.pointerLocked = false;
    this.touchLookSensitivity = options.touchLookSensitivity ?? 1.25;

    this._isTextInputFocused = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
    };

    this._matches = (key, list) => list && list.includes(key);

    this._onKeyDown = e => {
      if (this._isTextInputFocused()) return;
      const key = e.key === ' ' ? ' ' : e.key.toLowerCase();

      if (this._matches(key, this.keyMap.jump)) {
        e.preventDefault();
        this.keys.add(key);
        return;
      }
      if (
        this._matches(key, this.keyMap.forward) ||
        this._matches(key, this.keyMap.backward) ||
        this._matches(key, this.keyMap.left) ||
        this._matches(key, this.keyMap.right) ||
        this._matches(key, this.keyMap.sprint) ||
        this._matches(key, this.keyMap.clutch) ||
        this._matches(key, this.keyMap.horn)
      ) {
        this.keys.add(key);
        return;
      }
      if (e.repeat) return;
      if (this._matches(key, this.keyMap.toggleCamera)) {
        this._pendingToggleCamera = true;
      } else if (this._matches(key, this.keyMap.toggleDebug) || e.code === 'F3') {
        e.preventDefault();
        this._pendingToggleDebug = true;
      } else if (this._matches(key, this.keyMap.toggleScaleGrid)) {
        this._pendingToggleScaleGrid = true;
      } else if (this._matches(key, this.keyMap.toggleMap)) {
        this._pendingToggleMap = true;
      } else if (this._matches(key, this.keyMap.interact)) {
        this._pendingInteract = true;
      } else if (this._matches(key, this.keyMap.passengerInteract)) {
        this._pendingPassengerInteract = true;
      } else if (this._matches(key, this.keyMap.doorsInteract)) {
        this._pendingDoorsInteract = true;
      } else if (this._matches(key, this.keyMap.lights)) {
        this._pendingLights = true;
      } else if (this._matches(key, this.keyMap.highBeam)) {
        this._pendingHighBeam = true;
      } else if (this._matches(key, this.keyMap.leftSignal)) {
        this._pendingLeftSignal = true;
      } else if (this._matches(key, this.keyMap.rightSignal)) {
        this._pendingRightSignal = true;
      } else if (this._matches(key, this.keyMap.hazard)) {
        this._pendingHazard = true;
      } else if (this._matches(key, this.keyMap.ignition)) {
        this._pendingIgnition = true;
      } else if (this._matches(key, this.keyMap.diffLock)) {
        this._pendingDiffLock = true;
      } else if (this._matches(key, this.keyMap.toggleInventory)) {
        this._pendingToggleInventory = true;
      } else if (this._matches(key, this.keyMap.shiftUp)) {
        this._pendingShiftUp = true;
      } else if (this._matches(key, this.keyMap.shiftDown)) {
        this._pendingShiftDown = true;
      } else if (key === '1' || key === '2' || key === '3' || key === '4' || key === '5') {
        this._pendingQuickSlot = Number(key) - 1;
        this._pendingDirectGear = key;
      } else if (key === '6') {
        this._pendingDirectGear = '6';
      } else if (key === 'n' || key === '0') {
        this._pendingDirectGear = 'N';
      } else if (key === '-' || key === 'backspace') {
        this._pendingDirectGear = 'R';
      }
    };

    this._onKeyUp = e => {
      const key = e.key === ' ' ? ' ' : e.key.toLowerCase();
      this.keys.delete(key);
    };

    this._onBlur = () => {
      this.keys.clear();
      this._cameraPointerId = null;
      this._virtualJump = false;
      this._virtualSprintHold = false;
      this._virtualThrottle = 0;
      this._virtualBrake = 0;
      this._virtualClutch = 0;
      this._virtualMove[0] = 0;
      this._virtualMove[1] = 0;
      this._pendingPassengerInteract = false;
      this._pendingDirectGear = null;
    };

    this._onPointerDown = e => {
      if (e.target !== this.canvas) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this._cameraPointerId !== null) return;
      this._cameraPointerId = e.pointerId;
      this._lastPointer[0] = e.clientX;
      this._lastPointer[1] = e.clientY;
      this._pointerStart[0] = e.clientX;
      this._pointerStart[1] = e.clientY;
      this._pointerStart[2] = performance.now();
      this.canvas.setPointerCapture?.(e.pointerId);
    };

    this._onPointerMove = e => {
      if (this.pointerLocked) {
        this._cameraDelta[0] += e.movementX || 0;
        this._cameraDelta[1] += e.movementY || 0;
        return;
      }
      if (e.pointerId !== this._cameraPointerId) return;
      const dx = e.clientX - this._lastPointer[0];
      const dy = e.clientY - this._lastPointer[1];
      const mult = e.pointerType === 'touch' ? this.touchLookSensitivity : 1.0;
      this._cameraDelta[0] += dx * mult;
      this._cameraDelta[1] += dy * mult;
      this._lastPointer[0] = e.clientX;
      this._lastPointer[1] = e.clientY;
    };

    this._onPointerUp = e => {
      if (e.pointerId === this._cameraPointerId) {
        this._cameraPointerId = null;
        if (e.type === 'pointerup' && !this.pointerLocked) {
          const moved = Math.hypot(e.clientX - this._pointerStart[0], e.clientY - this._pointerStart[1]);
          const elapsed = performance.now() - this._pointerStart[2];
          if (moved < 6 && elapsed < 320) {
            this._pendingCanvasTap = { clientX: e.clientX, clientY: e.clientY };
          }
        }
      }
    };

    this._onWheel = e => {
      e.preventDefault();
      this._zoomDelta += e.deltaY;
    };

    this._onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    if (canvas) {
      canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
      window.addEventListener('pointercancel', this._onPointerUp);
      canvas.addEventListener('wheel', this._onWheel, { passive: false });
    }
  }

  setVirtualMove(x, y) {
    this._virtualMove[0] = Math.max(-1, Math.min(1, x));
    this._virtualMove[1] = Math.max(-1, Math.min(1, y));
  }

  setVirtualSteer(x) {
    this._virtualMove[0] = Math.max(-1, Math.min(1, x));
  }

  setVirtualThrottle(val) {
    this._virtualThrottle = Math.max(0, Math.min(1, val));
  }

  setVirtualBrake(val) {
    this._virtualBrake = Math.max(0, Math.min(1, val));
  }

  setVirtualClutch(val) {
    this._virtualClutch = Math.max(0, Math.min(1, val));
  }

  setVirtualJump(down) {
    this._virtualJump = Boolean(down);
  }

  setVirtualSprintHold(down) {
    this._virtualSprintHold = Boolean(down);
  }

  toggleVirtualSprint() {
    this._virtualSprintToggle = !this._virtualSprintToggle;
    return this._virtualSprintToggle;
  }

  requestCameraToggle() {
    this._pendingToggleCamera = true;
  }

  requestDebugToggle() {
    this._pendingToggleDebug = true;
  }

  requestMapToggle() {
    this._pendingToggleMap = true;
  }

  requestInteract() {
    this._pendingInteract = true;
  }

  requestPassengerInteract() {
    this._pendingPassengerInteract = true;
  }

  requestDirectGear(slot) {
    this._pendingDirectGear = slot ?? null;
  }

  requestDoorsInteract() {
    this._pendingDoorsInteract = true;
  }

  requestShiftUp() {
    this._pendingShiftUp = true;
  }

  requestShiftDown() {
    this._pendingShiftDown = true;
  }

  requestPointerLock() {
    if (!this.canvas?.requestPointerLock) return false;
    try {
      if (document.pointerLockElement === this.canvas) {
        document.exitPointerLock?.();
      } else {
        this.canvas.requestPointerLock();
      }
      return true;
    } catch {
      return false;
    }
  }

  _anyKeyDown(list) {
    if (!list) return false;
    for (let i = 0; i < list.length; i++) {
      if (this.keys.has(list[i])) return true;
    }
    return false;
  }

  consumeCommands() {
    const kbY =
      (this._anyKeyDown(this.keyMap.forward) ? 1 : 0) -
      (this._anyKeyDown(this.keyMap.backward) ? 1 : 0);
    const kbX =
      (this._anyKeyDown(this.keyMap.right) ? 1 : 0) -
      (this._anyKeyDown(this.keyMap.left) ? 1 : 0);

    let moveX = kbX + this._virtualMove[0];
    let moveY = kbY + this._virtualMove[1] + this._virtualThrottle - this._virtualBrake;
    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    const kbThrottle = this._anyKeyDown(this.keyMap.forward) ? 1 : 0;
    const kbBrake = this._anyKeyDown(this.keyMap.backward) ? 1 : 0;
    const kbClutch = this._anyKeyDown(this.keyMap.clutch) ? 1 : 0;

    const steerAxis = Math.max(-1, Math.min(1, kbX + this._virtualMove[0]));

    const command = {
      moveX,
      moveY,
      steerAxis,
      throttle: Math.max(0, Math.min(1, Math.max(kbThrottle, this._virtualThrottle, Math.max(0, this._virtualMove[1])))),
      brake: Math.max(0, Math.min(1, Math.max(kbBrake, this._virtualBrake, Math.max(0, -this._virtualMove[1])))),
      clutch: Math.max(0, Math.min(1, Math.max(kbClutch, this._virtualClutch))),
      jump: this._anyKeyDown(this.keyMap.jump) || this._virtualJump,
      sprint: this._anyKeyDown(this.keyMap.sprint) || this._virtualSprintHold || this._virtualSprintToggle,
      horn: this._anyKeyDown(this.keyMap.horn),
      cameraX: this._cameraDelta[0],
      cameraY: this._cameraDelta[1],
      zoomDelta: this._zoomDelta,
      changeCamera: this._pendingToggleCamera,
      toggleDebug: this._pendingToggleDebug,
      toggleScaleGrid: this._pendingToggleScaleGrid,
      toggleMap: this._pendingToggleMap,
      interact: this._pendingInteract,
      passengerInteract: this._pendingPassengerInteract,
      doorsInteract: this._pendingDoorsInteract,
      toggleLights: this._pendingLights,
      toggleHighBeam: this._pendingHighBeam,
      toggleLeftSignal: this._pendingLeftSignal,
      toggleRightSignal: this._pendingRightSignal,
      toggleHazard: this._pendingHazard,
      toggleIgnition: this._pendingIgnition,
      toggleDiffLock: this._pendingDiffLock,
      toggleInventory: this._pendingToggleInventory,
      shiftUp: this._pendingShiftUp,
      shiftDown: this._pendingShiftDown,
      directGear: this._pendingDirectGear,
      quickSlot: this._pendingQuickSlot,
      canvasTap: this._pendingCanvasTap
    };

    this._cameraDelta[0] = 0;
    this._cameraDelta[1] = 0;
    this._zoomDelta = 0;
    this._pendingToggleCamera = false;
    this._pendingToggleDebug = false;
    this._pendingToggleScaleGrid = false;
    this._pendingToggleMap = false;
    this._pendingInteract = false;
    this._pendingPassengerInteract = false;
    this._pendingDoorsInteract = false;
    this._pendingLights = false;
    this._pendingHighBeam = false;
    this._pendingLeftSignal = false;
    this._pendingRightSignal = false;
    this._pendingHazard = false;
    this._pendingIgnition = false;
    this._pendingDiffLock = false;
    this._pendingToggleInventory = false;
    this._pendingShiftUp = false;
    this._pendingShiftDown = false;
    this._pendingDirectGear = null;
    this._pendingQuickSlot = -1;
    this._pendingCanvasTap = null;

    return command;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    if (this.canvas) {
      this.canvas.removeEventListener('pointerdown', this._onPointerDown);
      window.removeEventListener('pointermove', this._onPointerMove);
      window.removeEventListener('pointerup', this._onPointerUp);
      window.removeEventListener('pointercancel', this._onPointerUp);
      this.canvas.removeEventListener('wheel', this._onWheel);
    }
  }
}
