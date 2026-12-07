import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * Cross-drilled ventilated Brake Rotor (spins with wheel hub)
 * and multi-piston Caliper (mounted on steering knuckle, stationary during wheel spin).
 */
export class BrakeAssembly {
  static buildRotor(radius = 0.175) {
    const parts = [];
    // Friction disc plates with inner hat offset toward wheel hub
    parts.push(MeshBuilder.cylinder('x', radius, radius, 0.024, 28, true, [0.018, 0, 0]));
    parts.push(MeshBuilder.cylinder('x', 0.088, 0.082, 0.042, 20, true, [0.032, 0, 0]));
    return MeshBuilder.merge(parts);
  }

  static buildCaliper(radius = 0.175) {
    const parts = [];
    const cy = radius * 0.42;
    const cz = radius * 0.72;
    // Straddling caliper body positioned at rear/upper rotor arc
    parts.push(MeshBuilder.chamferedPrism(0.038, 0.068, 0.048, 0.01, 0.018, cy, cz));
    parts.push(MeshBuilder.box(0.014, 0.042, 0.038, 0.046, cy, cz));
    return MeshBuilder.merge(parts);
  }
}
