import { StoreDoors } from './StoreDoors.js';
import { StoreNPC } from './StoreNPC.js';

/**
 * Orquestra todas as 10 instalações comerciais, supermercados, bar e snack-bars:
 * portas automáticas, atendentes NPC e gatilho de compra [E].
 */
export class StoreManager {
  constructor(engine, collisionSystem, materials, audioEngine = null) {
    this.engine = engine;
    this.collisionSystem = collisionSystem;
    this.materials = materials;
    this.audioEngine = audioEngine;
    this.doors = new StoreDoors(engine, collisionSystem, materials, audioEngine);
    this.npcs = new StoreNPC(engine);
    this.nearbyAttendant = null;
  }

  registerFacilities(facilities = []) {
    for (let i = 0; i < facilities.length; i++) {
      const f = facilities[i];
      if (!f?.interactiveStore) continue;
      this.doors.registerFromFacility(f);
      this.npcs.registerFromFacility(f);
    }
  }

  update(dt, playerController, modalOpen = false, insideInterior = false) {
    const playerPos = playerController?.getFootPosition?.() ?? null;
    if (!insideInterior) {
      this.doors.update(dt, playerPos);
    }
    this.npcs.update(dt, playerPos, modalOpen, insideInterior);
    this.nearbyAttendant = !insideInterior && playerPos ? this.npcs.getNearestAttendant(playerPos, 4.6) : null;
  }

  getActivePrompt() {
    if (!this.nearbyAttendant) return null;
    const { attendant } = this.nearbyAttendant;
    return {
      kind: 'store',
      key: 'E',
      label: `Falar com Atendente · ${attendant.facilityName}`,
      attendant
    };
  }

  dispose() {
    this.doors.dispose();
    this.npcs.dispose();
  }
}
