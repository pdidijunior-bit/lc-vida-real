import { SpatialTransform } from '../../../core/WorldSpace.js';

const DIGIT_ATLAS = Object.freeze({
  '0': [0, 0],
  '1': [1, 0],
  '2': [2, 0],
  '3': [3, 0],
  '4': [4, 0],
  '5': [5, 0],
  '6': [6, 0],
  '7': [7, 0],
  '8': [0, 1],
  '9': [1, 1]
});

/**
 * Monumental Urban Block Information Sign ("QUARTEIRÃO 01..21 · TALATONA VILA NOBRE").
 * Installed at strategic open corner margins outside residential lots and road sidewalks,
 * built with twin steel H-columns, concrete & stone plinth, double-sided illuminated cabinet,
 * and shared atlas architectural typography visible from avenue distances.
 */
export class BlockInformationSign {
  static build(engine, materials, block, spot) {
    const g = engine.geometry;
    const m = materials;
    const tf = new SpatialTransform([spot.x, 0, spot.z], [0, spot.rotationY, 0], [1, 1, 1]);
    const chunk = block.chunk ?? 'world';
    let meshCount = 0;

    const emit = (localPos, size, mat, options = {}) => {
      const rot = options.rotation ?? [0, 0, 0];
      const scale = options.isQuad ? [size[0] / 2, size[1] / 2, 1] : [size[0] / 2, size[1] / 2, size[2] / 2];
      engine.addObject({
        geometry: options.geometry ?? g.cube(),
        model: tf.composeChild(localPos, rot, scale),
        material: mat,
        chunk,
        lod: options.lod ?? 'primary'
      });
      meshCount++;
    };

    // 1. Concrete Foundation Pad & Cut-Stone Architectural Podium
    emit([0, 0.12, 0], [2.70, 0.24, 0.86], m.concrete, { lod: 'primary' });
    emit([0, 0.38, 0], [2.44, 0.28, 0.68], m.stone, { lod: 'primary' });

    // 2. Twin Structural Dark-Steel Columns & Stainless Caps
    for (const sx of [-1.06, 1.06]) {
      emit([sx, 1.82, 0], [0.22, 2.60, 0.26], m.darkGrey, { lod: 'primary' });
      emit([sx, 3.16, 0], [0.28, 0.08, 0.32], m.stainlessSteel, { lod: 'medium' });
    }

    // 3. Main Double-Sided Architectural Sign Cabinet + Brushed Frame + Warm Visor LED
    emit([0, 2.08, 0], [1.96, 1.78, 0.22], m.black, { lod: 'primary' });
    emit([0, 3.01, 0], [2.46, 0.10, 0.30], m.stainlessSteel, { lod: 'primary' });
    emit([0, 1.15, 0], [2.04, 0.08, 0.28], m.stainlessSteel, { lod: 'primary' });
    emit([0, 2.93, -0.14], [1.86, 0.04, 0.06], m.ledWarm, { lod: 'medium' });
    emit([0, 2.93, 0.14], [1.86, 0.04, 0.06], m.ledWarm, { lod: 'medium' });

    // 4. Double-Sided Crisp Typography (front -Z and rear +Z)
    const atlasMat = m.signageAtlas ?? m.ledWarm;
    const digits = block.blockNumber.padStart(2, '0').split('');
    const d0 = DIGIT_ATLAS[digits[0]] ?? [0, 0];
    const d1 = DIGIT_ATLAS[digits[1]] ?? [0, 0];

    for (const side of [
      { z: -0.118, rotY: 0 },
      { z: 0.118, rotY: Math.PI }
    ]) {
      // Top estate header: "TALATONA" & "VILA NOBRE"
      emit([0, 2.74, side.z], [1.50, 0.28, 1], atlasMat, {
        geometry: g.atlasQuad(4, 2, 8, 4, 4, 1),
        rotation: [0, side.rotY, 0],
        isQuad: true,
        lod: 'primary'
      });
      emit([0, 2.48, side.z], [1.50, 0.26, 1], atlasMat, {
        geometry: g.atlasQuad(0, 3, 8, 4, 4, 1),
        rotation: [0, side.rotY, 0],
        isQuad: true,
        lod: 'primary'
      });
      // Main block label: "QUARTEIRÃO"
      emit([0, 2.16, side.z], [1.72, 0.34, 1], atlasMat, {
        geometry: g.atlasQuad(0, 2, 8, 4, 4, 1),
        rotation: [0, side.rotY, 0],
        isQuad: true,
        lod: 'primary'
      });
      // Large dual block number digits ("01" .. "21")
      const dir = side.rotY === 0 ? 1 : -1;
      emit([dir * 0.26, 1.64, side.z], [0.48, 0.56, 1], atlasMat, {
        geometry: g.atlasQuad(d0[0], d0[1], 8, 4, 1, 1),
        rotation: [0, side.rotY, 0],
        isQuad: true,
        lod: 'primary'
      });
      emit([-dir * 0.26, 1.64, side.z], [0.48, 0.56, 1], atlasMat, {
        geometry: g.atlasQuad(d1[0], d1[1], 8, 4, 1, 1),
        rotation: [0, side.rotY, 0],
        isQuad: true,
        lod: 'primary'
      });
      // Bottom city seal: "LUANDA"
      emit([0, 1.29, side.z], [0.76, 0.18, 1], atlasMat, {
        geometry: g.atlasQuad(6, 3, 8, 4, 2, 1),
        rotation: [0, side.rotY, 0],
        isQuad: true,
        lod: 'medium'
      });
    }

    return {
      id: spot.id,
      blockId: block.blockId,
      blockNumber: block.blockNumber,
      label: block.label,
      worldPosition: { x: spot.x, y: 0, z: spot.z },
      rotationY: spot.rotationY,
      meshCount
    };
  }
}
