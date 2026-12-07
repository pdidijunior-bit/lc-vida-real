import { SHAPE_TYPES } from './CollisionShapes.js';

export class PhysicsDebug {
  constructor(engine, physicsWorld, collisionSystem, controller) {
    this.engine = engine;
    this.physicsWorld = physicsWorld;
    this.collisionSystem = collisionSystem;
    this.controller = controller;
    this.enabled = false;

    this.panel = typeof document !== 'undefined' ? document.getElementById('physics-debug-panel') : null;
    this._lines = [];
    this._fpsSmooth = 60;
    this._lastUpdate = 0;
  }

  setEnabled(value) {
    this.enabled = Boolean(value);
    if (!this.enabled) {
      this.engine.setDebugLines(null);
      if (this.panel) this.panel.hidden = true;
    } else if (this.panel) {
      this.panel.hidden = false;
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  _pushLine(x1, y1, z1, x2, y2, z2, r, g, b) {
    this._lines.push(x1, y1, z1, r, g, b, x2, y2, z2, r, g, b);
  }

  _pushBox(minX, minY, minZ, maxX, maxY, maxZ, r, g, b) {
    // Bottom rectangle
    this._pushLine(minX, minY, minZ, maxX, minY, minZ, r, g, b);
    this._pushLine(maxX, minY, minZ, maxX, minY, maxZ, r, g, b);
    this._pushLine(maxX, minY, maxZ, minX, minY, maxZ, r, g, b);
    this._pushLine(minX, minY, maxZ, minX, minY, minZ, r, g, b);
    // Top rectangle
    this._pushLine(minX, maxY, minZ, maxX, maxY, minZ, r, g, b);
    this._pushLine(maxX, maxY, minZ, maxX, maxY, maxZ, r, g, b);
    this._pushLine(maxX, maxY, maxZ, minX, maxY, maxZ, r, g, b);
    this._pushLine(minX, maxY, maxZ, minX, maxY, minZ, r, g, b);
    // Vertical edges
    this._pushLine(minX, minY, minZ, minX, maxY, minZ, r, g, b);
    this._pushLine(maxX, minY, minZ, maxX, maxY, minZ, r, g, b);
    this._pushLine(maxX, minY, maxZ, maxX, maxY, maxZ, r, g, b);
    this._pushLine(minX, minY, maxZ, minX, maxY, maxZ, r, g, b);
  }

  _pushOBB(col, r, g, b) {
    const he = col.halfExtents;
    const c = col.cos, s = col.sin;
    const cx = col.center[0], cy = col.center[1], cz = col.center[2];
    const pts = [];
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const lx = sx * he[0], ly = sy * he[1], lz = sz * he[2];
          pts.push([cx + lx * c + lz * s, cy + ly, cz - lx * s + lz * c]);
        }
      }
    }
    const edges = [
      [0, 1], [1, 3], [3, 2], [2, 0],
      [4, 5], [5, 7], [7, 6], [6, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ];
    for (let i = 0; i < edges.length; i++) {
      const a = pts[edges[i][0]];
      const d = pts[edges[i][1]];
      this._pushLine(a[0], a[1], a[2], d[0], d[1], d[2], r, g, b);
    }
  }

  _pushRing(cx, cy, cz, radius, segments, r, g, b) {
    for (let i = 0; i < segments; i++) {
      const a0 = (i / segments) * Math.PI * 2;
      const a1 = ((i + 1) / segments) * Math.PI * 2;
      this._pushLine(
        cx + Math.cos(a0) * radius, cy, cz + Math.sin(a0) * radius,
        cx + Math.cos(a1) * radius, cy, cz + Math.sin(a1) * radius,
        r, g, b
      );
    }
  }

  _pushCapsule(x, footY, z, radius, height, r, g, b) {
    const segs = 12;
    const y0 = footY + radius;
    const y1 = footY + height - radius;
    this._pushRing(x, footY + 0.02, z, radius, segs, r, g, b);
    this._pushRing(x, y0, z, radius, segs, r, g, b);
    this._pushRing(x, (y0 + y1) * 0.5, z, radius, segs, r, g, b);
    this._pushRing(x, y1, z, radius, segs, r, g, b);
    this._pushRing(x, footY + height, z, radius * 0.7, segs, r, g, b);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const ox = Math.cos(a) * radius;
      const oz = Math.sin(a) * radius;
      this._pushLine(x + ox, y0, z + oz, x + ox, y1, z + oz, r, g, b);
    }
  }

  update(dt) {
    if (!this.enabled || !this.controller) return;
    if (dt > 0.0001) {
      const instFps = 1 / dt;
      this._fpsSmooth = this._fpsSmooth * 0.9 + instFps * 0.1;
    }

    this._lines.length = 0;
    const foot = this.controller.getVisualFootPosition();
    const shape = this.controller.body.shape;
    const radius = shape.radius;
    const height = shape.height;

    // 1. Character capsule (bright green when grounded, amber in air)
    const capColor = this.controller.grounded ? [0.15, 0.96, 0.45] : [0.98, 0.75, 0.18];
    this._pushCapsule(foot[0], foot[1], foot[2], radius, height, capColor[0], capColor[1], capColor[2]);

    // 2. Facing direction vector (yellow)
    const fx = Math.sin(this.controller.facingYaw);
    const fz = Math.cos(this.controller.facingYaw);
    this._pushLine(foot[0], foot[1] + 0.9, foot[2], foot[0] + fx * 1.3, foot[1] + 0.9, foot[2] + fz * 1.3, 1.0, 0.88, 0.2);

    // 3. Velocity vector (cyan)
    const v = this.controller.body.velocity;
    this._pushLine(
      foot[0], foot[1] + 1.0, foot[2],
      foot[0] + v[0] * 0.35, foot[1] + 1.0 + v[1] * 0.35, foot[2] + v[2] * 0.35,
      0.15, 0.88, 1.0
    );

    // 4. Gravity vector (magenta)
    const g = this.physicsWorld.gravity;
    this._pushLine(
      foot[0], foot[1] + 1.15, foot[2],
      foot[0] + g[0] * 0.08, foot[1] + 1.15 + g[1] * 0.08, foot[2] + g[2] * 0.08,
      0.95, 0.32, 0.88
    );

    // 5. Nearby environment colliders within 38m radius
    const range = 38;
    const nearby = this.collisionSystem.queryNearbyStatic(
      foot[0] - range, foot[0] + range,
      foot[2] - range, foot[2] + range
    );
    for (let i = 0; i < nearby.length; i++) {
      const col = nearby[i];
      if (col.kind === SHAPE_TYPES.OBB) {
        this._pushOBB(col, 0.95, 0.45, 0.20);
      } else if (col.kind === SHAPE_TYPES.CAPSULE) {
        this._pushCapsule(col.x, col.yMin, col.z, col.radius, col.yMax - col.yMin, 0.95, 0.58, 0.25);
      } else {
        this._pushBox(col.min[0], col.min[1], col.min[2], col.max[0], col.max[1], col.max[2], 0.92, 0.32, 0.28);
      }
    }

    this.engine.setDebugLines(new Float32Array(this._lines));

    // Update DOM text telemetry at ~10Hz
    const now = typeof performance !== 'undefined' ? performance.now() : 0;
    if (this.panel && now - this._lastUpdate > 100) {
      this._lastUpdate = now;
      const hSpeed = Math.hypot(v[0], v[2]).toFixed(2);
      const pwStats = this.physicsWorld.stats;
      this.panel.textContent =
        `FPS: ${Math.round(this._fpsSmooth)} | Física: ${pwStats.physicsMs.toFixed(2)} ms (${pwStats.substepsLastFrame} passos)\n` +
        `Estado: ${this.controller.state} | Chão: ${this.controller.grounded ? 'Sim' : 'Não'} (${this.controller.surfaceType})\n` +
        `Pos: ${foot[0].toFixed(2)}, ${foot[1].toFixed(2)}, ${foot[2].toFixed(2)} m\n` +
        `Vel: ${hSpeed} m/s (vy ${v[1].toFixed(2)}) | Colisores próx.: ${nearby.length}`;
    }
  }
}
