import { TireMarksSystem } from './TireMarksSystem.js';
import { VehicleDustSystem } from './VehicleDustSystem.js';
import { ExhaustEffects } from './ExhaustEffects.js';

/**
 * Coordinates pooled Tire Marks, Loose-Terrain Dust Plumes, and Exhaust Vapor Effects.
 */
export class VehicleEffectsManager {
  constructor(engine) {
    this.tireMarks = new TireMarksSystem(engine);
    this.dust = new VehicleDustSystem(engine);
    this.exhaust = new ExhaustEffects(engine);
  }

  update(dt, vehicle, physics) {
    this.tireMarks.update(dt, vehicle, physics);
    this.dust.update(dt, physics);
    this.exhaust.update(dt, vehicle, physics);
  }

  dispose() {
    this.tireMarks.dispose();
    this.dust.dispose();
    this.exhaust.dispose();
  }
}
