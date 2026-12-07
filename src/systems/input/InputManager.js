export const DEFAULT_KEY_MAP = Object.freeze({
  forward: ['w', 'arrowup'],
  backward: ['s', 'arrowdown'],
  left: ['a', 'arrowleft'],
  right: ['d', 'arrowright'],
  jump: [' ', 'space'],
  sprint: ['shift'],
  toggleCamera: ['v'],
  toggleDebug: ['f3', 'p'],
  toggleScaleGrid: ['g'],
  toggleMap: ['m']
});

export class InputManager {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.keyMap = { ...DEFAULT_KEY_MAP, ...(options.keyMap ?? {}) };
    this.keys = new Set();

    this._virtualMove = [0, 0];
    this._virtualJump = false;
    this._virtualSprintToggle = false;
    this._virtualSprintHold = false;
    this._cameraDelta = [0, 0];
    this._zoomDelta = 0;
    this._pendingToggleCamera = false;
    this._pendingToggleDebug = false;
    this._pendingToggleScaleGrid = false;
    this._pendingToggleMap = false;

    this._cameraPointerId = null;
    this._lastPointer = [0, 0];
    this.pointerLocked = false;
    this.touchLookSensitivity = options.touchLookSensitivity ?? 1.25;

    this._isTextInputFocused = () => {
      const el = document.activeElement;
      if (!el) return false;
      const tag = el.tagName?.toLowerCase();
      return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
    };

    this._matches = (key, list) => list.includes(key);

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
        this._matches(key, this.keyMap.sprint)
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
    };

    this._onPointerDown = e => {
      if (e.target !== this.canvas) return;
      if (this._cameraPointerId !== null) return;
      this._cameraPointerId = e.pointerId;
      this._lastPointer[0] = e.clientX;
      this._lastPointer[1] = e.clientY;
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
    let moveY = kbY + this._virtualMove[1];
    const mag = Math.hypot(moveX, moveY);
    if (mag > 1) {
      moveX /= mag;
      moveY /= mag;
    }

    const command = {
      moveX,
      moveY,
      jump: this._anyKeyDown(this.keyMap.jump) || this._virtualJump,
      sprint: this._anyKeyDown(this.keyMap.sprint) || this._virtualSprintHold || this._virtualSprintToggle,
      cameraX: this._cameraDelta[0],
      cameraY: this._cameraDelta[1],
      zoomDelta: this._zoomDelta,
      changeCamera: this._pendingToggleCamera,
      toggleDebug: this._pendingToggleDebug,
      toggleScaleGrid: this._pendingToggleScaleGrid,
      toggleMap: this._pendingToggleMap
    };

    this._cameraDelta[0] = 0;
    this._cameraDelta[1] = 0;
    this._zoomDelta = 0;
    this._pendingToggleCamera = false;
    this._pendingToggleDebug = false;
    this._pendingToggleScaleGrid = false;
    this._pendingToggleMap = false;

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
