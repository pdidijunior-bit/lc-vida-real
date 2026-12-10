import { WORLD_CONFIG } from './WorldConfig.js';
import { VillaBuilder } from './VillaBuilder.js';

export class Villas {
  constructor(engine, m, hierarchy = null) {
    this.engine = engine;
    this.m = m;
    this.g = engine.geometry;
    this.hierarchy = hierarchy;
    this.count = 0;
    this.lots = [];
    this.styles = [
      { wall: m.white, accent: m.wood, roof: m.black },
      { wall: m.sand, accent: m.stone, roof: m.graphite },
      { wall: m.grey, accent: m.wood, roof: m.black },
      { wall: m.white, accent: m.stone, roof: m.graphite },
      { wall: m.sand, accent: m.wood, roof: m.black }
    ];
  }

  _buildLotAndVilla(cx, cz, n, blockId, side) {
    const lotW = WORLD_CONFIG.lot.width;
    const lotD = WORLD_CONFIG.lot.depth;
    const villaW = WORLD_CONFIG.villa.width;
    const villaD = WORLD_CONFIG.villa.depth;
    const style = this.styles[(n - 1) % this.styles.length];
    const rotationY = side === -1 ? 0 : Math.PI;
    const lotId = `L${String(n).padStart(3, '0')}`;
    const villaId = `V${String(n).padStart(3, '0')}`;

    const builder = new VillaBuilder(
      { x: cx, y: 0, z: cz },
      { width: villaW, depth: villaD, height: WORLD_CONFIG.villa.height },
      {
        id: villaId,
        rotationY,
        style,
        materials: this.m,
        geometry: this.g,
        chunk: blockId
      }
    );

    const components = builder.buildVilla(n, lotId);
    for (let i = 0; i < components.length; i++) {
      const c = components[i];
      this.engine.addObject({
        geometry: c.geometry,
        model: c.worldMatrix,
        material: c.material,
        chunk: builder.chunk,
        lod: c.lod,
        replaceOnInterior: Boolean(c.replaceOnInterior),
        villaId: c.villaId ?? builder.id
      });
    }

    // House footprint world Z range depends on orientation (local Z [-11, +15])
    const zOffsetCenter = side === -1 ? 2 : -2;
    const houseCenterZ = cz + zOffsetCenter;
    const houseMinX = cx - villaW / 2;
    const houseMaxX = cx + villaW / 2;
    const houseMinZ = houseCenterZ - villaD / 2;
    const houseMaxZ = houseCenterZ + villaD / 2;

    const lot = {
      id: n,
      lotId,
      villaId,
      block: blockId,
      cx,
      cz,
      side,
      rotationY,
      width: lotW,
      depth: lotD,
      minX: cx - lotW / 2,
      maxX: cx + lotW / 2,
      minZ: cz - lotD / 2,
      maxZ: cz + lotD / 2,
      houseMinX,
      houseMaxX,
      houseMinZ,
      houseMaxZ,
      mailbox: builder.mailbox,
      garage: {
        cx: cx + (side === -1 ? 9.1 : -9.1),
        cz: cz + (side === -1 ? -7.25 : 7.25),
        width: WORLD_CONFIG.villa.garageWidth,
        depth: WORLD_CONFIG.villa.garageDepth
      }
    };
    this.lots.push(lot);

    if (this.hierarchy) {
      this.hierarchy.villa(villaId, lotId, blockId, { cx, cz, rotationY });
      // Register solid building AABB + perimeter wall colliders
      this.hierarchy.registerCollider(
        `${villaId}_building`,
        { x: cx, y: WORLD_CONFIG.villa.height / 2, z: houseCenterZ },
        { x: villaW / 2, y: WORLD_CONFIG.villa.height / 2, z: villaD / 2 },
        'building',
        ['solid', 'building']
      );
      this.hierarchy.registerCollider(
        `${lotId}_bounds`,
        { x: cx, y: 1, z: cz },
        { x: lotW / 2 - 0.05, y: 1, z: lotD / 2 - 0.05 },
        'lot',
        ['lot', 'allow-contact']
      );
    }
  }

  validateLayout() {
    if (this.lots.length !== WORLD_CONFIG.town.totalVillas) {
      throw new Error(`Esperadas ${WORLD_CONFIG.town.totalVillas} vivendas, obtidas ${this.lots.length}.`);
    }

    for (let i = 0; i < this.lots.length; i++) {
      const a = this.lots[i];
      if (a.width !== WORLD_CONFIG.lot.width || a.depth !== WORLD_CONFIG.lot.depth) {
        throw new Error(`Dimensões inválidas no lote ${a.id}.`);
      }
      if (a.houseMinX < a.minX || a.houseMaxX > a.maxX || a.houseMinZ < a.minZ || a.houseMaxZ > a.maxZ) {
        throw new Error(`Vivenda ${a.id} excede o seu lote.`);
      }
      for (let j = i + 1; j < this.lots.length; j++) {
        const b = this.lots[j];
        if (a.minX < b.maxX && a.maxX > b.minX && a.minZ < b.maxZ && a.maxZ > b.minZ) {
          throw new Error(`Lotes ${a.id} e ${b.id} sobrepostos.`);
        }
      }
    }
    return true;
  }

  build() {
    this.lots.length = 0;
    let n = 0;
    const { cols, rows, lotsPerRow, pitchX, pitchZ, originX, originZ } = WORLD_CONFIG.block;
    const lotW = WORLD_CONFIG.lot.width;
    const lotHalfOffsetZ = WORLD_CONFIG.lot.depth / 2 + WORLD_CONFIG.lot.rearBuffer / 2; // 24 + 2 = 26m

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const blockId = `Q${String(row * cols + col + 1).padStart(2, '0')}`;
        const bx = originX + col * pitchX;
        const bz = originZ + row * pitchZ;

        for (const side of [-1, 1]) {
          for (let i = 0; i < lotsPerRow; i++) {
            const cx = bx + (i - (lotsPerRow - 1) / 2) * lotW;
            const cz = bz + side * lotHalfOffsetZ;
            this._buildLotAndVilla(cx, cz, ++n, blockId, side);
          }
        }
      }
    }

    this.count = n;
    this.validateLayout();
  }
}
