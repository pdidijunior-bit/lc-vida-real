import { WORLD_CONFIG } from '../WorldConfig.js';
import { VillaBuilder } from '../VillaBuilder.js';
import { WEST_VILLA_EXPANSION_SLOTS } from '../planning/UrbanLayout.js';
import { SpatialTransform } from '../../../core/WorldSpace.js';

export class VillaExpansion {
  constructor(engine, materials, hierarchy = null) {
    this.engine = engine;
    this.m = materials;
    this.g = engine.geometry;
    this.hierarchy = hierarchy;
    this.lots = [];
    this.styles = [
      { wall: materials.white, accent: materials.wood, roof: materials.black },
      { wall: materials.cream, accent: materials.terracottaRoof, roof: materials.terracottaRoof },
      { wall: materials.sand, accent: materials.stone, roof: materials.graphite },
      { wall: materials.white, accent: materials.stone, roof: materials.black },
      { wall: materials.grey, accent: materials.wood, roof: materials.graphite }
    ];
  }

  _addArchitecturalVariant(builder, variant) {
    const m = this.m;
    if (variant === 'cantilever') {
      // Sculptural cantilevered roof fin over front upper terrace
      builder._box('Roof', [-4.0, 10.04, -12.6], [18.0, 0.32, 3.2], m.aluminum);
      builder._box('Exterior', [-4.0, 10.29, -14.1], [14.0, 0.14, 0.16], m.ledWarm, { lod: 'detail' });
    } else if (variant === 'terracotta') {
      // Warm terracotta eaves parapet accent
      builder._box('Roof', [-0.4, 9.44, -10.8], [31.8, 0.55, 0.85], m.terracottaRoof);
      builder._box('Roof', [-0.4, 9.44, 14.5], [31.8, 0.55, 0.85], m.terracottaRoof);
    } else if (variant === 'courtyard') {
      // Decorative front garden pergola grounded cleanly atop pedestrian paving (y = 0.06)
      builder._box('Exterior', [-4.4, 3.20, -16.8], [4.6, 0.18, 5.2], m.wood, { lod: 'detail' });
      builder._box('Exterior', [-6.5, 1.60, -19.2], [0.24, 3.08, 0.24], m.stone, { lod: 'detail' });
      builder._box('Exterior', [-2.3, 1.60, -19.2], [0.24, 3.08, 0.24], m.stone, { lod: 'detail' });
    }
  }

  build() {
    this.lots.length = 0;
    const lotW = WORLD_CONFIG.lot.width;   // 55m (preserved full scale!)
    const lotD = WORLD_CONFIG.lot.depth;   // 48m (preserved full scale!)
    const villaW = WORLD_CONFIG.villa.width; // 32m
    const villaD = WORLD_CONFIG.villa.depth; // 26m

    const slots = WEST_VILLA_EXPANSION_SLOTS;
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i];
      const style = this.styles[slot.styleIndex % this.styles.length];
      const builder = new VillaBuilder(
        { x: slot.cx, y: 0, z: slot.cz },
        { width: villaW, depth: villaD, height: WORLD_CONFIG.villa.height },
        {
          id: slot.id,
          rotationY: slot.rotationY,
          style,
          materials: this.m,
          geometry: this.g,
          chunk: 'WEST_EXPANSION'
        }
      );

      builder.buildVilla(401 + i, slot.lotId, { hasStreetExtension: true });
      this._addArchitecturalVariant(builder, slot.variant);

      // Street connection apron bridging the 4m setback cleanly to West Boulevard sidewalk (-1514) with zero overlap at z=-24.0
      builder._box('Exterior', [9.10, 0.02, -26.05], [7.80, 0.08, 4.10], this.m.paving);
      builder._box('Exterior', [-4.40, 0.02, -26.05], [2.80, 0.08, 4.10], this.m.paving);
      builder._box('ExteriorFinishes', [5.14, 0.0275, -26.05], [0.12, 0.095, 4.10], this.m.curb, { lod: 'medium' });
      builder._box('ExteriorFinishes', [13.06, 0.0275, -26.05], [0.12, 0.095, 4.10], this.m.curb, { lod: 'medium' });
      builder._box('ExteriorFinishes', [-5.86, 0.0275, -26.05], [0.12, 0.095, 4.10], this.m.curb, { lod: 'medium' });
      builder._box('ExteriorFinishes', [-2.94, 0.0275, -26.05], [0.12, 0.095, 4.10], this.m.curb, { lod: 'medium' });

      const components = builder.getComponents();
      for (let c = 0; c < components.length; c++) {
        const comp = components[c];
        this.engine.addObject({
          geometry: comp.geometry,
          model: comp.worldMatrix,
          material: comp.material,
          chunk: builder.chunk,
          lod: comp.lod,
          replaceOnInterior: Boolean(comp.replaceOnInterior),
          villaId: comp.villaId ?? builder.id
        });
      }

      // Compute exact world AABB under rotY = -Math.PI/2 (local -Z faces +X)
      const tf = new SpatialTransform([slot.cx, 0, slot.cz], [0, slot.rotationY, 0]);
      const pMin = tf.localToWorld([-lotW / 2, 0, -lotD / 2]);
      const pMax = tf.localToWorld([lotW / 2, 0, lotD / 2]);
      const minX = Math.min(pMin[0], pMax[0]);
      const maxX = Math.max(pMin[0], pMax[0]);
      const minZ = Math.min(pMin[2], pMax[2]);
      const maxZ = Math.max(pMin[2], pMax[2]);

      const hMin = tf.localToWorld([-villaW / 2, 0, -11]);
      const hMax = tf.localToWorld([villaW / 2, 0, 15]);
      const houseMinX = Math.min(hMin[0], hMax[0]);
      const houseMaxX = Math.max(hMin[0], hMax[0]);
      const houseMinZ = Math.min(hMin[2], hMax[2]);
      const houseMaxZ = Math.max(hMin[2], hMax[2]);
      const houseCenterX = (houseMinX + houseMaxX) / 2;
      const houseCenterZ = (houseMinZ + houseMaxZ) / 2;

      const d1Min = tf.localToWorld([9.1 - 4.4, 0, -28.0]);
      const d1Max = tf.localToWorld([9.1 + 4.4, 0, -11.5]);
      const w1Min = tf.localToWorld([-4.4 - 2.0, 0, -28.0]);
      const w1Max = tf.localToWorld([-4.4 + 2.0, 0, -11.5]);

      const exclusionBoxes = [
        { type: 'building', minX: houseMinX - 0.8, maxX: houseMaxX + 0.8, minZ: houseMinZ - 2.6, maxZ: houseMaxZ + 2.6 },
        { type: 'paving', minX: Math.min(d1Min[0], d1Max[0]), maxX: Math.max(d1Min[0], d1Max[0]), minZ: Math.min(d1Min[2], d1Max[2]), maxZ: Math.max(d1Min[2], d1Max[2]) },
        { type: 'paving', minX: Math.min(w1Min[0], w1Max[0]), maxX: Math.max(w1Min[0], w1Max[0]), minZ: Math.min(w1Min[2], w1Max[2]), maxZ: Math.max(w1Min[2], w1Max[2]) },
        { type: 'wall', minX: minX - 0.6, maxX: minX + 0.8, minZ, maxZ },
        { type: 'wall', minX: maxX - 0.8, maxX: maxX + 0.6, minZ, maxZ },
        { type: 'wall', minX, maxX, minZ: minZ - 0.6, maxZ: minZ + 0.8 },
        { type: 'wall', minX, maxX, minZ: maxZ - 0.8, maxZ: maxZ + 0.6 }
      ];

      const garageWorld = tf.localToWorld([9.1, 0, -7.25]);
      this.lots.push({
        id: 401 + i,
        lotId: slot.lotId,
        villaId: slot.id,
        block: 'WEST_EXPANSION',
        cx: slot.cx,
        cz: slot.cz,
        rotationY: slot.rotationY,
        width: lotW,
        depth: lotD,
        minX,
        maxX,
        minZ,
        maxZ,
        houseMinX,
        houseMaxX,
        houseMinZ,
        houseMaxZ,
        mailbox: builder.mailbox,
        garage: {
          cx: garageWorld[0],
          cz: garageWorld[2],
          width: WORLD_CONFIG.villa.garageWidth,
          depth: WORLD_CONFIG.villa.garageDepth
        },
        exclusionBoxes
      });

      if (this.hierarchy) {
        this.hierarchy.villa(slot.id, slot.lotId, 'WEST_EXPANSION', {
          cx: slot.cx,
          cz: slot.cz,
          rotationY: slot.rotationY,
          variant: slot.variant
        });
        this.hierarchy.registerCollider(
          `${slot.id}_building`,
          { x: houseCenterX, y: WORLD_CONFIG.villa.height / 2, z: houseCenterZ },
          { x: (houseMaxX - houseMinX) / 2, y: WORLD_CONFIG.villa.height / 2, z: (houseMaxZ - houseMinZ) / 2 },
          'building',
          ['solid', 'building']
        );
        this.hierarchy.registerCollider(
          `${slot.lotId}_bounds`,
          { x: slot.cx, y: 1, z: slot.cz },
          { x: (maxX - minX) / 2 - 0.05, y: 1, z: (maxZ - minZ) / 2 - 0.05 },
          'lot',
          ['lot', 'allow-contact']
        );
      }
    }

    return this.lots;
  }
}
