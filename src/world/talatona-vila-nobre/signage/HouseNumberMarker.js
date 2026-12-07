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
 * Architectural Street-Facing Residential House Number Marker ("001".."412").
 * Built with grounded stone plinth, brushed-steel & matte anodized column,
 * warm architectural accent strip, and crisp atlas-mapped 3D digits facing the street.
 */
export class HouseNumberMarker {
  static build(engine, materials, record) {
    const g = engine.geometry;
    const m = materials;
    const tf = new SpatialTransform(
      [record.markerWorldPosition.x, 0, record.markerWorldPosition.z],
      [0, record.rotationY, 0],
      [1, 1, 1]
    );
    const chunk = record.chunk ?? 'world';
    let meshCount = 0;

    const emit = (localPos, size, mat, options = {}) => {
      const rot = options.rotation ?? [0, 0, 0];
      const scale = options.isQuad ? [size[0] / 2, size[1] / 2, 1] : [size[0] / 2, size[1] / 2, size[2] / 2];
      engine.addObject({
        geometry: options.geometry ?? g.cube(),
        model: tf.composeChild(localPos, rot, scale),
        material: mat,
        chunk,
        lod: options.lod ?? 'medium'
      });
      meshCount++;
    };

    // 1. Grounded architectural stone footing plinth (Y: 0 .. 0.14)
    emit([0, 0.07, 0], [0.86, 0.14, 0.44], m.stone, { lod: 'medium' });

    // 2. Main matte anodized steel monolith body (Y: 0.14 .. 1.32)
    emit([0, 0.73, 0], [0.74, 1.18, 0.24], m.darkGrey, { lod: 'medium' });

    // 3. Brushed stainless top cap & subtle lateral framing ribs
    emit([0, 1.345, 0], [0.80, 0.05, 0.28], m.stainlessSteel, { lod: 'medium' });
    emit([-0.385, 0.73, 0], [0.03, 1.18, 0.26], m.aluminum, { lod: 'detail' });
    emit([0.385, 0.73, 0], [0.03, 1.18, 0.26], m.aluminum, { lod: 'detail' });

    // 4. Recessed architectural faceplate & warm night accent trim strip
    emit([0, 0.94, -0.125], [0.68, 0.62, 0.025], m.black, { lod: 'medium' });
    emit([0, 1.27, -0.135], [0.64, 0.035, 0.025], m.ledWarm, { lod: 'medium' });

    // 5. Atlas-mapped crisp architectural typography on front (-Z) face
    // Note: in right-handed local space facing -Z, viewer's screen-left is +X, right is -X.
    const atlasMat = m.signageAtlas ?? m.ledWarm;
    // "CASA" micro label above digits
    emit([0, 1.13, -0.142], [0.34, 0.15, 1], atlasMat, {
      geometry: g.atlasQuad(2, 1, 8, 4, 1, 1),
      isQuad: true,
      lod: 'medium'
    });

    // Three large high-contrast digits ("001" .. "412")
    const digits = record.houseNumber.split('');
    const xOffsets = [0.20, 0.0, -0.20];
    for (let i = 0; i < digits.length && i < 3; i++) {
      const coords = DIGIT_ATLAS[digits[i]] ?? [0, 0];
      emit([xOffsets[i], 0.86, -0.142], [0.20, 0.30, 1], atlasMat, {
        geometry: g.atlasQuad(coords[0], coords[1], 8, 4, 1, 1),
        isQuad: true,
        lod: 'medium'
      });
    }

    return {
      id: record.markerId,
      villaId: record.villaId,
      lotId: record.lotId,
      blockId: record.blockId,
      houseNumber: record.houseNumber,
      worldPosition: record.markerWorldPosition,
      rotationY: record.rotationY,
      meshCount
    };
  }
}
