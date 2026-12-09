import { VehicleNode } from '../../../core/VehicleNode.js';
import { MeshBuilder } from '../../../core/MeshBuilder.js';

/**
 * High-Detail Under-Hood 3UR-FE 5.7L DOHC V8 Engine Bay Assembly:
 * - Cast-aluminum V8 block + dual 45-deg cylinder banks & valve covers
 * - Sculpted acoustic top engine cover with V8 badge
 * - Intake airbox, throttle body, coolant hoses, radiator core & shroud
 * - AGM starter battery, coolant overflow tank, brake master cylinder/booster
 * - Animated cooling fan + crankshaft & alternator pulleys + serpentine belt
 */
export class EngineBayVisual {
  static build(vehicle, mats, cache) {
    const alu = mats.engineAluminum;
    const dark = mats.claddingBlack;
    const steel = mats.chassisSteel;
    const red = mats.engineCoverRed;
    const hose = mats.rubberHose;
    const chrome = mats.chrome;

    const engineNode = new VehicleNode('engine_3urfe_block');
    engineNode.setPosition(0, 0.84, 1.56);
    vehicle.chassisNode.addChild(engineNode);

    const add = (key, buildFn, material, pos = [0, 0, 0], rot = [0, 0, 0], lod = 'medium', maxDistSq = 3600) =>
      vehicle.createPart({
        name: `eng_${key}`,
        parentNode: engineNode,
        geometry: cache.getGeometry(`lc200_eng_${key}`, buildFn),
        material,
        position: pos,
        rotation: rot,
        lod,
        maxDistSq
      });

    // Main V8 crankcase block & oil sump
    add('crankcase', () => MeshBuilder.chamferedPrism(0.18, 0.16, 0.34, 0.02), alu, [0, -0.04, 0]);
    add('oil_pan', () => MeshBuilder.box(0.15, 0.06, 0.28), steel, [0, -0.22, -0.02]);

    // Left (+X) and Right (-X) angled DOHC V8 cylinder banks & valve covers
    for (const side of [-1, 1]) {
      add(`bank_${side}`, () => MeshBuilder.chamferedPrism(0.11, 0.12, 0.32, 0.02), alu, [side * 0.21, 0.08, 0], [0, 0, -side * 0.58]);
      add(`valvecover_${side}`, () => MeshBuilder.chamferedPrism(0.10, 0.04, 0.31, 0.015), dark, [side * 0.26, 0.17, 0], [0, 0, -side * 0.58]);
      // Exhaust manifold headers
      add(`header_${side}`, () => MeshBuilder.cylinder('z', 0.032, 0.028, 0.44, 8), steel, [side * 0.30, 0.02, -0.02]);
    }

    // Center intake manifold plenum & sculpted V8 acoustic beauty cover
    add('plenum', () => MeshBuilder.chamferedPrism(0.14, 0.075, 0.28, 0.02), alu, [0, 0.16, 0.02]);
    add('beauty_cover', () => MeshBuilder.chamferedPrism(0.22, 0.032, 0.30, 0.018), dark, [0, 0.26, 0.0]);
    add('cover_accent', () => MeshBuilder.box(0.11, 0.012, 0.18), red, [0, 0.292, 0.02], [0, 0, 0], 'detail', 1600);
    add('oil_cap', () => MeshBuilder.cylinder('y', 0.026, 0.026, 0.022, 12), chrome, [0.16, 0.23, 0.22], [0, 0, 0], 'detail', 1600);

    // Cold-air intake duct, airbox (-X right fender side), and throttle body
    add('airbox', () => MeshBuilder.chamferedPrism(0.12, 0.10, 0.14, 0.02), dark, [-0.46, 0.14, 0.28]);
    add('intake_pipe', () => MeshBuilder.cylinder('x', 0.044, 0.042, 0.38, 12), hose, [-0.24, 0.20, 0.32], [0, -0.2, 0]);

    // Front-mounted AGM battery (+X left side), brake booster & coolant reservoir
    add('battery', () => MeshBuilder.chamferedPrism(0.13, 0.10, 0.10, 0.012), dark, [0.49, 0.14, 0.18]);
    add('battery_term', () => MeshBuilder.box(0.08, 0.015, 0.015), red, [0.49, 0.245, 0.15], [0, 0, 0], 'detail', 1600);
    add('brake_booster', () => MeshBuilder.cylinder('z', 0.12, 0.12, 0.07, 16), dark, [0.42, 0.18, -0.52]);
    add('coolant_tank', () => MeshBuilder.chamferedPrism(0.075, 0.08, 0.09, 0.015), mats.alloyRim, [-0.46, 0.18, -0.28], [0, 0, 0], 'detail', 1600);

    // Front Radiator Core, Fan Shroud & Coolant Hoses (Z_local = +0.58 => Z = 2.14)
    add('radiator', () => MeshBuilder.box(0.46, 0.22, 0.032), alu, [0, 0.06, 0.58]);
    add('rad_hose_top', () => MeshBuilder.cylinder('z', 0.022, 0.022, 0.24, 10), hose, [0.12, 0.20, 0.45], [0.18, 0, 0]);
    add('belt_loop', () => MeshBuilder.box(0.16, 0.14, 0.016), hose, [0, 0.04, 0.35], [0, 0, 0], 'detail', 1600);

    // Animated Pulleys + Cooling Fan Blades
    const fanNode = new VehicleNode('eng_cooling_fan');
    fanNode.setPosition(0, 0.05, 0.42);
    engineNode.addChild(fanNode);

    vehicle.createPart({
      name: 'eng_fan_hub',
      parentNode: fanNode,
      geometry: cache.getGeometry('lc200_fan_hub', () => MeshBuilder.cylinder('z', 0.048, 0.048, 0.028, 14)),
      material: alu,
      lod: 'detail',
      maxDistSq: 1600
    });
    for (let b = 0; b < 6; b++) {
      const a = (b * Math.PI * 2) / 6;
      vehicle.createPart({
        name: `eng_fan_blade_${b}`,
        parentNode: fanNode,
        geometry: cache.getGeometry('lc200_fan_blade', () => MeshBuilder.box(0.025, 0.085, 0.008)),
        material: dark,
        position: [Math.cos(a) * 0.10, Math.sin(a) * 0.10, 0],
        rotation: [0, 0.35, a + Math.PI * 0.5],
        lod: 'detail',
        maxDistSq: 1600
      });
    }

    const crankPulley = new VehicleNode('eng_crank_pulley');
    crankPulley.setPosition(0, -0.09, 0.365);
    engineNode.addChild(crankPulley);
    vehicle.createPart({
      name: 'eng_crank_pulley_disc',
      parentNode: crankPulley,
      geometry: cache.getGeometry('lc200_pulley', () => MeshBuilder.cylinder('z', 0.056, 0.056, 0.022, 14)),
      material: steel,
      lod: 'detail',
      maxDistSq: 1600
    });

    let fanAngle = 0;
    let vibPhase = 0;
    return {
      update(dt, rpm, engineRunning, cranking = false) {
        if (rpm > 10) {
          const radPerSec = (rpm / 60) * Math.PI * 2 * 0.35;
          fanAngle = (fanAngle + radPerSec * dt) % (Math.PI * 2);
          fanNode.setRotation(0, 0, fanAngle);
          crankPulley.setRotation(0, 0, fanAngle * 1.4);
        }
        if (engineRunning || cranking) {
          vibPhase += dt * (cranking ? 30 : Math.min(95, 28 + rpm * 0.012));
          const amp = cranking ? 0.0068 : Math.min(0.0024, 0.0009 + (rpm / 6000) * 0.0015);
          engineNode.setRotation(0, 0, Math.sin(vibPhase) * amp);
        } else {
          engineNode.setRotation(0, 0, 0);
        }
      }
    };
  }
}
