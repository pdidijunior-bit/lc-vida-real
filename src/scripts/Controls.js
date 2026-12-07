export class Controls {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.camera = camera;
    this.keys = new Set();
    this.dragging = false;
    this.last = [0, 0];

    this._down = e => {
      this.dragging = true;
      this.last = [e.clientX, e.clientY];
      canvas.setPointerCapture?.(e.pointerId);
    };
    this._move = e => {
      if (!this.dragging) return;
      const dx = e.clientX - this.last[0];
      const dy = e.clientY - this.last[1];
      camera.orbit(dx, dy);
      this.last = [e.clientX, e.clientY];
    };
    this._up = () => {
      this.dragging = false;
    };
    this._wheel = e => {
      e.preventDefault();
      camera.zoom(e.deltaY);
    };
    this.onToggleScaleGrid = null;

    this._keyDown = e => {
      const key = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'shift', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        this.keys.add(key);
      } else if (['1', '2', '3', '4', '5'].includes(key)) {
        camera.setPreset(Number(key));
      } else if (key === 'g') {
        this.onToggleScaleGrid?.();
      }
    };
    this._keyUp = e => this.keys.delete(e.key.toLowerCase());

    canvas.addEventListener('pointerdown', this._down);
    window.addEventListener('pointermove', this._move);
    window.addEventListener('pointerup', this._up);
    canvas.addEventListener('wheel', this._wheel, { passive: false });
    window.addEventListener('keydown', this._keyDown);
    window.addEventListener('keyup', this._keyUp);
  }

  update(dt) {
    const f =
      (this.keys.has('w') || this.keys.has('arrowup') ? -1 : 0) -
      (this.keys.has('s') || this.keys.has('arrowdown') ? -1 : 0);
    const s =
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) -
      (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0);
    const boost = this.keys.has('shift') ? 2.4 : 1;
    const speed = Math.max(45, Math.min(240, this.camera.distance * 0.45)) * boost;

    this.camera.move(
      (Math.sin(this.camera.yaw) * f + Math.cos(this.camera.yaw) * s) * speed,
      (Math.cos(this.camera.yaw) * f - Math.sin(this.camera.yaw) * s) * speed,
      dt
    );
    this.camera.update(dt);
  }

  dispose() {
    this.canvas.removeEventListener('pointerdown', this._down);
    window.removeEventListener('pointermove', this._move);
    window.removeEventListener('pointerup', this._up);
    this.canvas.removeEventListener('wheel', this._wheel);
    window.removeEventListener('keydown', this._keyDown);
    window.removeEventListener('keyup', this._keyUp);
  }
}
