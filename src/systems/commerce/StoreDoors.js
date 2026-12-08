import { SpatialTransform } from '../../core/WorldSpace.js';
import { PHYSICS_MATERIALS } from '../physics/PhysicsMaterials.js';
import { gameEventBus } from '../../core/EventBus.js';

export const DOOR_STATES = Object.freeze({
  CLOSED: 'CLOSED',
  OPENING: 'OPENING',
  OPEN: 'OPEN',
  CLOSING: 'CLOSING',
  BLOCKED: 'BLOCKED'
});

/**
 * Controla as portas automáticas deslizantes de vidro das lojas, supermercados, bar e snack-bars.
 * - Estados: CLOSED, OPENING, OPEN, CLOSING, BLOCKED
 * - Sensor de proximidade + sistema anti-esmagamento
 * - Colisor dinâmico na abertura da porta (ativado quando fechada, desativado quando aberta >= 45%)
 */
export class StoreDoors {
  constructor(engine, collisionSystem, materials, audioEngine = null) {
    this.engine = engine;
    this.collisionSystem = collisionSystem;
    this.m = materials;
    this.audioEngine = audioEngine;
    this.doors = [];
    this._lastAudioAt = 0;
  }

  registerFromFacility(facility) {
    const specs = facility?.dynamicDoorSpecs;
    if (!specs || !specs.length) return;
    const tf = new SpatialTransform(
      [facility.position.x, facility.position.y ?? 0, facility.position.z],
      [0, facility.rotationY ?? 0, 0],
      [1, 1, 1]
    );
    const g = this.engine?.geometry;
    const cubeGeo = g?.cube?.() ?? null;
    const glassGeo = g?.glassPane?.() ?? null;
    const frameGeo = g?.windowFrame?.(false) ?? cubeGeo;

    for (let i = 0; i < specs.length; i++) {
      const s = specs[i];
      const worldCenter = tf.localToWorld([s.cx, s.y0 + s.activeLeafCenterY, s.z]);
      const colliderId = `${facility.id}_auto_door_${i}`;

      if (this.collisionSystem) {
        this.collisionSystem.addStaticOBB(
          colliderId,
          worldCenter,
          [s.doorGroupW * 0.5, s.doorH * 0.5, 0.16],
          facility.rotationY ?? 0,
          {
            category: 'door',
            material: PHYSICS_MATERIALS.CONCRETE,
            cameraBlocks: false,
            noStepUp: true,
            disabled: false
          }
        );
      }

      const leafW = s.leafW ?? (s.doorGroupW / 2 - 0.02);
      const leafH = s.doorH ?? 3.1;
      const centerY = s.y0 + s.activeLeafCenterY;
      const leafZ = s.z + (s.leafZ ?? 0.02);

      const makeLeafMeshes = (side) => {
        if (!this.engine || !cubeGeo || !this.m) return null;
        const frameMat = s.frameMaterial ?? this.m.aluminum;
        const glassMat = this.m.glass;
        const frameObj = {
          geometry: frameGeo,
          material: frameMat,
          model: new Float32Array(16),
          visible: true,
          cullGroup: { center: worldCenter, radius: s.doorGroupW + 2 },
          maxDistSq: 110 * 110
        };
        const glassObj = {
          geometry: glassGeo ?? cubeGeo,
          material: glassMat,
          model: new Float32Array(16),
          visible: true,
          cullGroup: { center: worldCenter, radius: s.doorGroupW + 2 },
          maxDistSq: 110 * 110
        };
        const handleObj = {
          geometry: cubeGeo,
          material: this.m.stainlessSteel ?? this.m.aluminum,
          model: new Float32Array(16),
          visible: true,
          cullGroup: { center: worldCenter, radius: s.doorGroupW + 2 },
          maxDistSq: 80 * 80
        };
        this.engine.addWorldDynamicObject?.(frameObj);
        this.engine.addWorldDynamicObject?.(glassObj);
        this.engine.addWorldDynamicObject?.(handleObj);
        return { side, frameObj, glassObj, handleObj };
      };

      const door = {
        id: colliderId,
        facilityId: facility.id,
        transform: tf,
        cx: s.cx,
        y0: s.y0,
        z: s.z,
        leafZ,
        centerY,
        leafW,
        leafH,
        doorGroupW: s.doorGroupW,
        slideTravel: leafW * 0.92,
        worldCenter: [worldCenter[0], worldCenter[1], worldCenter[2]],
        worldThresholdY: s.y0,
        colliderId,
        state: DOOR_STATES.CLOSED,
        openFraction: 0,
        holdTimer: 0,
        leftLeaf: makeLeafMeshes(-1),
        rightLeaf: makeLeafMeshes(1),
        _dirty: true
      };

      this._syncLeafMatrices(door);
      this.doors.push(door);
    }
  }

  _syncLeafMatrices(door) {
    const tf = door.transform;
    const offset = door.openFraction * door.slideTravel;
    for (const leaf of [door.leftLeaf, door.rightLeaf]) {
      if (!leaf) continue;
      const baseLx = door.cx + leaf.side * (door.leafW / 2 + 0.01);
      const lx = baseLx + leaf.side * offset;
      leaf.frameObj.model.set(
        tf.composeChild([lx, door.centerY, door.leafZ], [0, 0, 0], [door.leafW * 0.5, door.leafH * 0.5, 0.035])
      );
      leaf.glassObj.model.set(
        tf.composeChild([lx, door.centerY + 0.06, door.leafZ], [0, 0, 0], [door.leafW * 0.44, Math.max(0.25, door.leafH * 0.44), 0.5])
      );
      const pullX = lx - leaf.side * (door.leafW * 0.34);
      leaf.handleObj.model.set(
        tf.composeChild([pullX, door.y0 + 1.25, door.leafZ - 0.055], [0, 0, 0], [0.025, 0.34, 0.03])
      );
    }
  }

  _playSlideCue() {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this._lastAudioAt < 650) return;
    this._lastAudioAt = now;
    this.audioEngine?.playDoorSlide?.();
  }

  update(dt, playerPos) {
    if (!this.doors.length) return;
    const px = playerPos?.[0] ?? 99999;
    const py = playerPos?.[1] ?? 0;
    const pz = playerPos?.[2] ?? 99999;
    const speed = 1.95;

    for (let i = 0; i < this.doors.length; i++) {
      const door = this.doors[i];
      const dx = px - door.worldCenter[0];
      const dz = pz - door.worldCenter[2];
      const distSq = dx * dx + dz * dz;
      const dy = Math.abs(py - door.worldThresholdY);

      const playerNear = dy < 2.8 && distSq <= 3.9 * 3.9;
      const obstacleInside = dy < 2.6 && distSq <= 1.7 * 1.7;

      const prevState = door.state;
      const prevFrac = door.openFraction;

      switch (door.state) {
        case DOOR_STATES.CLOSED:
          if (playerNear) {
            door.state = DOOR_STATES.OPENING;
            this._playSlideCue();
          }
          break;

        case DOOR_STATES.OPENING:
          door.openFraction = Math.min(1, door.openFraction + speed * dt);
          if (door.openFraction >= 0.999) {
            door.openFraction = 1;
            door.state = DOOR_STATES.OPEN;
            door.holdTimer = 1.8;
          }
          break;

        case DOOR_STATES.OPEN:
          if (playerNear || obstacleInside) {
            door.holdTimer = 1.8;
          } else {
            door.holdTimer -= dt;
            if (door.holdTimer <= 0) {
              door.state = DOOR_STATES.CLOSING;
              this._playSlideCue();
            }
          }
          break;

        case DOOR_STATES.CLOSING:
          if (obstacleInside || playerNear) {
            door.state = DOOR_STATES.BLOCKED;
            this._playSlideCue();
          } else {
            door.openFraction = Math.max(0, door.openFraction - speed * dt);
            if (door.openFraction <= 0.001) {
              door.openFraction = 0;
              door.state = DOOR_STATES.CLOSED;
            }
          }
          break;

        case DOOR_STATES.BLOCKED:
          // Anti-esmagamento: reabre automaticamente para liberar passagem segura
          door.state = DOOR_STATES.OPENING;
          break;
      }

      if (Math.abs(door.openFraction - prevFrac) > 1e-5) {
        this._syncLeafMatrices(door);
      }

      if (this.collisionSystem) {
        const shouldBlock = door.openFraction < 0.45;
        this.collisionSystem.setColliderEnabled(door.colliderId, shouldBlock);
      }

      if (door.state !== prevState) {
        gameEventBus.emit('store:door:state', {
          doorId: door.id,
          facilityId: door.facilityId,
          state: door.state
        });
      }
    }
  }

  getDoorStatesSnapshot() {
    return this.doors.map(d => ({
      id: d.id,
      facilityId: d.facilityId,
      state: d.state,
      openFraction: Number(d.openFraction.toFixed(2))
    }));
  }

  dispose() {
    for (const d of this.doors) {
      for (const leaf of [d.leftLeaf, d.rightLeaf]) {
        if (!leaf) continue;
        this.engine?.removeWorldDynamicObject?.(leaf.frameObj);
        this.engine?.removeWorldDynamicObject?.(leaf.glassObj);
        this.engine?.removeWorldDynamicObject?.(leaf.handleObj);
      }
    }
    this.doors.length = 0;
  }
}
