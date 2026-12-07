import { PhysicsBody } from './PhysicsBody.js';

export class PhysicsWorld {
  constructor(collisionSystem, options = {}) {
    this.collisionSystem = collisionSystem;
    this.gravity = [...(options.gravity ?? [0, -9.81, 0])];
    this.fixedDt = options.fixedDt ?? (1 / 60);
    this.maxAccumulator = options.maxAccumulator ?? 0.15;
    this.maxSubsteps = options.maxSubsteps ?? 6;
    this.accumulator = 0;

    this.bodies = [];
    this.controllers = [];
    this.stats = {
      fixedDt: this.fixedDt,
      substepsLastFrame: 0,
      physicsMs: 0,
      activeBodies: 0,
      totalSubsteps: 0
    };
  }

  addBody(body) {
    if (!this.bodies.includes(body)) this.bodies.push(body);
    return body;
  }

  removeBody(body) {
    const idx = this.bodies.indexOf(body);
    if (idx >= 0) this.bodies.splice(idx, 1);
  }

  addController(controller) {
    if (!this.controllers.includes(controller)) {
      this.controllers.push(controller);
      if (controller.body) this.addBody(controller.body);
    }
    return controller;
  }

  removeController(controller) {
    const idx = this.controllers.indexOf(controller);
    if (idx >= 0) this.controllers.splice(idx, 1);
    if (controller?.body) this.removeBody(controller.body);
  }

  _resolveDynamicPairs() {
    const n = this.bodies.length;
    if (n < 2) return;
    for (let i = 0; i < n; i++) {
      const a = this.bodies[i];
      if (a.isStatic || a.sleeping) continue;
      for (let j = i + 1; j < n; j++) {
        const b = this.bodies[j];
        if (b.isStatic || b.sleeping) continue;
        const ra = a.shape?.radius ?? 0.35;
        const rb = b.shape?.radius ?? 0.35;
        const dx = b.position[0] - a.position[0];
        const dy = b.position[1] - a.position[1];
        const dz = b.position[2] - a.position[2];
        const minDist = ra + rb;
        const distXZ = Math.hypot(dx, dz);
        const halfHA = (a.shape?.height ?? 1.78) * 0.5;
        const halfHB = (b.shape?.height ?? 1.78) * 0.5;
        if (distXZ < minDist && Math.abs(dy) < halfHA + halfHB) {
          const nx = distXZ > 1e-5 ? dx / distXZ : 1;
          const nz = distXZ > 1e-5 ? dz / distXZ : 0;
          PhysicsBody.resolveImpulsePair(a, b, [nx, 0, nz], minDist - distXZ);
        }
      }
    }
  }

  step(fixedDt) {
    for (let i = 0; i < this.controllers.length; i++) {
      this.controllers[i].fixedPreStep?.(fixedDt, this.gravity);
    }

    for (let i = 0; i < this.bodies.length; i++) {
      const body = this.bodies[i];
      if (body.isStatic || body.sleeping) continue;
      body.integrateForces(fixedDt, this.gravity);
    }

    for (let i = 0; i < this.controllers.length; i++) {
      this.controllers[i].fixedMoveAndCollide?.(fixedDt, this.collisionSystem);
    }

    // Standalone dynamic bodies (excluding controller-managed bodies)
    const controlled = new Set(this.controllers.map(c => c.body));
    for (let i = 0; i < this.bodies.length; i++) {
      const body = this.bodies[i];
      if (body.isStatic || body.sleeping || controlled.has(body)) continue;
      if (this.collisionSystem?.resolveBody) {
        this.collisionSystem.resolveBody(body, fixedDt);
      } else {
        body.integratePosition(fixedDt);
      }
    }

    this._resolveDynamicPairs();

    for (let i = 0; i < this.controllers.length; i++) {
      this.controllers[i].fixedPostStep?.(fixedDt);
    }
  }

  update(frameDt) {
    const startMs = performance.now();
    const clampedDt = Math.max(0, Math.min(frameDt, this.maxAccumulator));
    this.accumulator = Math.min(this.accumulator + clampedDt, this.maxAccumulator);

    let substeps = 0;
    while (this.accumulator >= this.fixedDt && substeps < this.maxSubsteps) {
      this.step(this.fixedDt);
      this.accumulator -= this.fixedDt;
      substeps++;
      this.stats.totalSubsteps++;
    }

    const alpha = this.accumulator / this.fixedDt;
    for (let i = 0; i < this.controllers.length; i++) {
      this.controllers[i].updateVisualInterpolation?.(alpha);
    }

    this.stats.substepsLastFrame = substeps;
    this.stats.activeBodies = this.bodies.filter(b => !b.isStatic && !b.sleeping).length;
    this.stats.physicsMs = Number((performance.now() - startMs).toFixed(3));
    return substeps;
  }
}
