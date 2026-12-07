import { PHYSICS_MATERIALS, combineMaterials } from './PhysicsMaterials.js';
import { createCapsuleShape } from './CollisionShapes.js';
import { Vec3 } from './Vec3.js';

export class PhysicsBody {
  constructor(options = {}) {
    this.id = options.id ?? `body_${Math.random().toString(36).slice(2, 8)}`;
    this.isStatic = Boolean(options.isStatic);
    this.isKinematic = Boolean(options.isKinematic);
    this.mass = this.isStatic ? 0 : Math.max(0.001, options.mass ?? 75);
    this.invMass = this.isStatic || this.isKinematic ? 0 : 1 / this.mass;

    this.position = [...(options.position ?? [0, 0, 0])];
    this.prevPosition = [...this.position];
    this.velocity = [...(options.velocity ?? [0, 0, 0])];
    this.acceleration = [0, 0, 0];
    this.forceAccum = [0, 0, 0];
    this.impulseAccum = [0, 0, 0];

    this.gravityScale = options.gravityScale ?? 1.0;
    this.linearDamping = options.linearDamping ?? 0.04;
    this.material = options.material ?? PHYSICS_MATERIALS.PLAYER;
    this.shape = options.shape ?? createCapsuleShape(0.34, 1.78);

    this.grounded = false;
    this.groundNormal = [0, 1, 0];
    this.groundMaterial = PHYSICS_MATERIALS.ASPHALT;
    this.sleeping = false;
    this.lastStepForces = [0, 0, 0];
  }

  // Newton's 2nd Law: F = m * a -> accumulate external forces in Newtons (kg*m/s^2)
  applyForce(fx, fy, fz) {
    if (this.isStatic || this.isKinematic) return;
    this.forceAccum[0] += fx;
    this.forceAccum[1] += fy;
    this.forceAccum[2] += fz;
    this.sleeping = false;
  }

  // Convenience acceleration application converted to force: F = m * a
  applyAcceleration(ax, ay, az) {
    if (this.isStatic || this.isKinematic) return;
    this.forceAccum[0] += ax * this.mass;
    this.forceAccum[1] += ay * this.mass;
    this.forceAccum[2] += az * this.mass;
    this.sleeping = false;
  }

  // Instantaneous impulse in kg*m/s: deltaV = J / m
  applyImpulse(jx, jy, jz) {
    if (this.isStatic || this.isKinematic) return;
    this.impulseAccum[0] += jx;
    this.impulseAccum[1] += jy;
    this.impulseAccum[2] += jz;
    this.sleeping = false;
  }

  clearAccumulators() {
    this.forceAccum[0] = 0;
    this.forceAccum[1] = 0;
    this.forceAccum[2] = 0;
    this.impulseAccum[0] = 0;
    this.impulseAccum[1] = 0;
    this.impulseAccum[2] = 0;
  }

  // Semi-implicit Euler integration obeying Newton's 1st & 2nd laws
  integrateForces(dt, gravity) {
    if (this.isStatic || this.isKinematic || this.invMass === 0) return;

    Vec3.copy(this.prevPosition, this.position);

    // Total force = accumulated forces + gravitational weight (m * g * gravityScale)
    const gx = gravity[0] * this.gravityScale * this.mass;
    const gy = gravity[1] * this.gravityScale * this.mass;
    const gz = gravity[2] * this.gravityScale * this.mass;

    const totalFx = this.forceAccum[0] + gx;
    const totalFy = this.forceAccum[1] + gy;
    const totalFz = this.forceAccum[2] + gz;

    this.lastStepForces[0] = totalFx;
    this.lastStepForces[1] = totalFy;
    this.lastStepForces[2] = totalFz;

    // a = F / m
    this.acceleration[0] = totalFx * this.invMass;
    this.acceleration[1] = totalFy * this.invMass;
    this.acceleration[2] = totalFz * this.invMass;

    // v += a * dt + J / m (Newton's 1st law: with F=0 and drag=0, velocity stays constant)
    this.velocity[0] += this.acceleration[0] * dt + this.impulseAccum[0] * this.invMass;
    this.velocity[1] += this.acceleration[1] * dt + this.impulseAccum[1] * this.invMass;
    this.velocity[2] += this.acceleration[2] * dt + this.impulseAccum[2] * this.invMass;

    const airDrag = Math.exp(-this.linearDamping * dt);
    this.velocity[0] *= airDrag;
    this.velocity[2] *= airDrag;

    this.clearAccumulators();
  }

  integratePosition(dt) {
    if (this.isStatic) return;
    this.position[0] += this.velocity[0] * dt;
    this.position[1] += this.velocity[1] * dt;
    this.position[2] += this.velocity[2] * dt;
  }

  // Newton's 3rd Law: equal and opposite collision impulse between two dynamic/static bodies
  static resolveImpulsePair(bodyA, bodyB, normal, penetration = 0) {
    const invA = bodyA.invMass;
    const invB = bodyB.invMass;
    const invSum = invA + invB;
    if (invSum <= 0) return 0;

    // Positional correction to prevent sinking
    if (penetration > 0.001) {
      const corr = (Math.max(0, penetration - 0.001) * 0.8) / invSum;
      if (invA > 0) {
        bodyA.position[0] -= normal[0] * corr * invA;
        bodyA.position[1] -= normal[1] * corr * invA;
        bodyA.position[2] -= normal[2] * corr * invA;
      }
      if (invB > 0) {
        bodyB.position[0] += normal[0] * corr * invB;
        bodyB.position[1] += normal[1] * corr * invB;
        bodyB.position[2] += normal[2] * corr * invB;
      }
    }

    // Relative velocity along contact normal (pointing from A to B)
    const rvx = bodyB.velocity[0] - bodyA.velocity[0];
    const rvy = bodyB.velocity[1] - bodyA.velocity[1];
    const rvz = bodyB.velocity[2] - bodyA.velocity[2];
    const velAlongNormal = rvx * normal[0] + rvy * normal[1] + rvz * normal[2];
    if (velAlongNormal > 0) return 0;

    const mat = combineMaterials(bodyA.material, bodyB.material);
    const j = (-(1 + mat.restitution) * velAlongNormal) / invSum;

    // Equal and opposite impulse (-j*n on A, +j*n on B)
    const ix = j * normal[0];
    const iy = j * normal[1];
    const iz = j * normal[2];
    if (invA > 0) {
      bodyA.velocity[0] -= ix * invA;
      bodyA.velocity[1] -= iy * invA;
      bodyA.velocity[2] -= iz * invA;
    }
    if (invB > 0) {
      bodyB.velocity[0] += ix * invB;
      bodyB.velocity[1] += iy * invB;
      bodyB.velocity[2] += iz * invB;
    }

    // Tangential Coulomb friction impulse
    const nrvx = bodyB.velocity[0] - bodyA.velocity[0];
    const nrvy = bodyB.velocity[1] - bodyA.velocity[1];
    const nrvz = bodyB.velocity[2] - bodyA.velocity[2];
    const vn = nrvx * normal[0] + nrvy * normal[1] + nrvz * normal[2];
    let tx = nrvx - normal[0] * vn;
    let ty = nrvy - normal[1] * vn;
    let tz = nrvz - normal[2] * vn;
    const tLen = Math.hypot(tx, ty, tz);
    if (tLen > 1e-5) {
      tx /= tLen; ty /= tLen; tz /= tLen;
      let jt = -(nrvx * tx + nrvy * ty + nrvz * tz) / invSum;
      const maxFriction = j * mat.friction;
      jt = Math.max(-maxFriction, Math.min(maxFriction, jt));
      if (invA > 0) {
        bodyA.velocity[0] -= tx * jt * invA;
        bodyA.velocity[1] -= ty * jt * invA;
        bodyA.velocity[2] -= tz * jt * invA;
      }
      if (invB > 0) {
        bodyB.velocity[0] += tx * jt * invB;
        bodyB.velocity[1] += ty * jt * invB;
        bodyB.velocity[2] += tz * jt * invB;
      }
    }
    return j;
  }
}
