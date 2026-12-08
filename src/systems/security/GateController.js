import { SpatialTransform } from '../../core/WorldSpace.js';
import { gameEventBus } from '../../core/EventBus.js';

export const GATE_STATES = Object.freeze({
  LOCKED: 'LOCKED',
  UNLOCKING: 'UNLOCKING',
  OPENING_FIRST: 'OPENING_FIRST',
  OPENING_SECOND: 'OPENING_SECOND',
  OPEN: 'OPEN',
  CLOSING_FIRST: 'CLOSING_FIRST',
  CLOSING_SECOND: 'CLOSING_SECOND',
  BLOCKED: 'BLOCKED'
});

/**
 * Controla EXCLUSIVAMENTE os portões duplos deslizantes de veículos (`gate_veh`) das 412 vivendas.
 * NUNCA altera ou anima `gate_ped` (portão pedestre permanece intacto).
 *
 * Sequência real de movimento:
 * - Abertura: LOCKED -> UNLOCKING -> OPENING_FIRST (folha esquerda) -> OPENING_SECOND (folha direita) -> OPEN
 * - Fecho: OPEN -> CLOSING_FIRST (folha direita) -> CLOSING_SECOND (folha esquerda) -> LOCKED
 * - Segurança anti-esmagamento: detecta jogador e LC200 no vão do portão e transita para BLOCKED
 */
export class GateController {
  constructor(engine, collisionSystem, materials, audioEngine = null) {
    this.engine = engine;
    this.collisionSystem = collisionSystem;
    this.m = materials;
    this.audioEngine = audioEngine;
    this.gates = new Map();
    this._activeGates = new Set();
  }

  registerLots(lots = []) {
    const cubeGeo = this.engine?.geometry?.cube?.() ?? null;
    const mat = this.m?.darkGrey ?? null;

    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      const propId = lot.villaId ?? lot.lotId ?? `L${i}`;
      const tf = new SpatialTransform([lot.cx, 0, lot.cz], [0, lot.rotationY ?? 0, 0], [1, 1, 1]);
      const worldCenter = tf.localToWorld([9.1, 0.95, -23.80]);
      const keypadWorld = tf.localToWorld([4.55, 1.15, -24.25]);

      let leftObj = null;
      let rightObj = null;
      if (this.engine && cubeGeo && mat) {
        leftObj = {
          geometry: cubeGeo,
          material: mat,
          model: new Float32Array(16),
          visible: true,
          cullGroup: { center: worldCenter, radius: 7.5 },
          maxDistSq: 120 * 120
        };
        rightObj = {
          geometry: cubeGeo,
          material: mat,
          model: new Float32Array(16),
          visible: true,
          cullGroup: { center: worldCenter, radius: 7.5 },
          maxDistSq: 120 * 120
        };
        this.engine.addWorldDynamicObject?.(leftObj);
        this.engine.addWorldDynamicObject?.(rightObj);
      }

      const gate = {
        propertyId: propId,
        lot,
        transform: tf,
        rotationY: lot.rotationY ?? 0,
        worldCenter,
        keypadWorld,
        leftColliderId: `${propId}_gate_veh_l`,
        rightColliderId: `${propId}_gate_veh_r`,
        state: GATE_STATES.LOCKED,
        leftOpenFrac: 0,
        rightOpenFrac: 0,
        unlockTimer: 0,
        autoCloseTimer: 0,
        slideDistance: 3.92,
        leftObj,
        rightObj
      };

      this._syncLeafTransforms(gate);
      this.gates.set(propId, gate);
    }
  }

  _syncLeafTransforms(gate) {
    const tf = gate.transform;
    const lz = -23.80;
    const leftX = 7.10 - gate.leftOpenFrac * gate.slideDistance;
    const rightX = 11.10 + gate.rightOpenFrac * gate.slideDistance;

    if (gate.leftObj) {
      gate.leftObj.model.set(tf.composeChild([leftX, 0.95, lz], [0, 0, 0], [1.99, 0.90, 0.04]));
    }
    if (gate.rightObj) {
      gate.rightObj.model.set(tf.composeChild([rightX, 0.95, lz], [0, 0, 0], [1.99, 0.90, 0.04]));
    }
    if (this.collisionSystem) {
      this.collisionSystem.setColliderEnabled(gate.leftColliderId, gate.leftOpenFrac < 0.72);
      this.collisionSystem.setColliderEnabled(gate.rightColliderId, gate.rightOpenFrac < 0.72);
    }
  }

  getGate(propertyId) {
    return this.gates.get(propertyId) ?? null;
  }

  openGate(propertyId) {
    const gate = this.gates.get(propertyId);
    if (!gate) return false;
    if (gate.state === GATE_STATES.OPEN) {
      gate.autoCloseTimer = 7.0;
      return true;
    }
    if (gate.state === GATE_STATES.LOCKED || gate.state === GATE_STATES.CLOSING_FIRST || gate.state === GATE_STATES.CLOSING_SECOND || gate.state === GATE_STATES.BLOCKED) {
      gate.state = GATE_STATES.UNLOCKING;
      gate.unlockTimer = 0.25;
      this._activeGates.add(gate);
      this.audioEngine?.playGateMotor?.();
    }
    return true;
  }

  closeGate(propertyId) {
    const gate = this.gates.get(propertyId);
    if (!gate) return false;
    if (gate.state === GATE_STATES.OPEN || gate.state === GATE_STATES.OPENING_FIRST || gate.state === GATE_STATES.OPENING_SECOND) {
      gate.state = gate.rightOpenFrac > 0.01 ? GATE_STATES.CLOSING_FIRST : GATE_STATES.CLOSING_SECOND;
      this._activeGates.add(gate);
      this.audioEngine?.playGateMotor?.();
    }
    return true;
  }

  _hasObstacleInCorridor(gate, playerPos, vehiclePos) {
    const invCheck = (wx, wz, marginX, marginZ) => {
      const dx = wx - gate.worldCenter[0];
      const dz = wz - gate.worldCenter[2];
      const c = Math.cos(-gate.rotationY);
      const s = Math.sin(-gate.rotationY);
      const lx = dx * c + dz * s;
      const lz = -dx * s + dz * c;
      return Math.abs(lx) <= (4.2 + marginX) && Math.abs(lz) <= (1.2 + marginZ);
    };
    if (playerPos && invCheck(playerPos[0], playerPos[2], 0.45, 0.45)) return true;
    if (vehiclePos && invCheck(vehiclePos[0], vehiclePos[2], 1.4, 2.7)) return true;
    return false;
  }

  update(dt, playerPos = null, vehiclePos = null) {
    if (this._activeGates.size === 0) return;
    const leafSpeed = 0.72; // ~1.4s por folha

    for (const gate of this._activeGates) {
      const prevState = gate.state;
      const prevL = gate.leftOpenFrac;
      const prevR = gate.rightOpenFrac;

      switch (gate.state) {
        case GATE_STATES.UNLOCKING:
          gate.unlockTimer -= dt;
          if (gate.unlockTimer <= 0) {
            gate.state = GATE_STATES.OPENING_FIRST;
          }
          break;

        case GATE_STATES.OPENING_FIRST:
          gate.leftOpenFrac = Math.min(1, gate.leftOpenFrac + leafSpeed * dt);
          if (gate.leftOpenFrac >= 0.999) {
            gate.leftOpenFrac = 1;
            gate.state = GATE_STATES.OPENING_SECOND;
          }
          break;

        case GATE_STATES.OPENING_SECOND:
          gate.rightOpenFrac = Math.min(1, gate.rightOpenFrac + leafSpeed * dt);
          if (gate.rightOpenFrac >= 0.999) {
            gate.rightOpenFrac = 1;
            gate.state = GATE_STATES.OPEN;
            gate.autoCloseTimer = 7.5;
          }
          break;

        case GATE_STATES.OPEN:
          if (this._hasObstacleInCorridor(gate, playerPos, vehiclePos)) {
            gate.autoCloseTimer = 5.0;
          } else {
            gate.autoCloseTimer -= dt;
            if (gate.autoCloseTimer <= 0) {
              gate.state = GATE_STATES.CLOSING_FIRST;
              this.audioEngine?.playGateMotor?.();
            }
          }
          break;

        case GATE_STATES.CLOSING_FIRST:
          if (this._hasObstacleInCorridor(gate, playerPos, vehiclePos)) {
            gate.state = GATE_STATES.BLOCKED;
          } else {
            gate.rightOpenFrac = Math.max(0, gate.rightOpenFrac - leafSpeed * dt);
            if (gate.rightOpenFrac <= 0.001) {
              gate.rightOpenFrac = 0;
              gate.state = GATE_STATES.CLOSING_SECOND;
            }
          }
          break;

        case GATE_STATES.CLOSING_SECOND:
          if (this._hasObstacleInCorridor(gate, playerPos, vehiclePos)) {
            gate.state = GATE_STATES.BLOCKED;
          } else {
            gate.leftOpenFrac = Math.max(0, gate.leftOpenFrac - leafSpeed * dt);
            if (gate.leftOpenFrac <= 0.001) {
              gate.leftOpenFrac = 0;
              gate.state = GATE_STATES.LOCKED;
              this._activeGates.delete(gate);
            }
          }
          break;

        case GATE_STATES.BLOCKED:
          // Anti-esmagamento: reabre automaticamente para segurança de jogador/veículo
          gate.state = GATE_STATES.OPENING_FIRST;
          this.audioEngine?.playGateMotor?.();
          break;
      }

      if (Math.abs(gate.leftOpenFrac - prevL) > 1e-5 || Math.abs(gate.rightOpenFrac - prevR) > 1e-5) {
        this._syncLeafTransforms(gate);
      }

      if (gate.state !== prevState) {
        gameEventBus.emit('property:gate:state', {
          propertyId: gate.propertyId,
          state: gate.state
        });
      }
    }
  }

  dispose() {
    for (const gate of this.gates.values()) {
      if (gate.leftObj) this.engine?.removeWorldDynamicObject?.(gate.leftObj);
      if (gate.rightObj) this.engine?.removeWorldDynamicObject?.(gate.rightObj);
    }
    this.gates.clear();
    this._activeGates.clear();
  }
}
