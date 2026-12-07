import { SpatialTransform } from '../../../core/WorldSpace.js';
import { WORLD_CONFIG } from '../WorldConfig.js';

/**
 * Central Residential Address & Urban Block Registry for Talatona Vila Nobre.
 * Indexes 100% of residences (400 original + 12 West Boulevard expansion = 412)
 * and all 21 residential blocks (Q01..Q21) with deterministic 1:1 linkage to
 * villaId, lotId, blockId, mailboxId, and 3D street markerId.
 */
export class ResidentialAddressRegistry {
  constructor(lots = []) {
    this.residences = [];
    this.blocks = [];
    this.byHouseNumber = new Map();
    this.byVillaId = new Map();
    this.byLotId = new Map();
    this.byBlockId = new Map();

    if (lots.length) {
      this.registerAll(lots);
    }
  }

  static normalizeBlockMeta(lot) {
    if (lot.block === 'WEST_EXPANSION') {
      return {
        blockId: 'Q21',
        blockNumber: '21',
        chunk: 'WEST_EXPANSION',
        label: 'QUARTEIRÃO 21',
        subtitle: 'ALAMEDA OESTE · TALATONA VILA NOBRE'
      };
    }
    const raw = String(lot.block ?? 'Q01');
    const num = raw.replace(/^Q/i, '').padStart(2, '0');
    return {
      blockId: `Q${num}`,
      blockNumber: num,
      chunk: raw,
      label: `QUARTEIRÃO ${num}`,
      subtitle: 'TALATONA VILA NOBRE'
    };
  }

  registerAll(lots = []) {
    this.residences.length = 0;
    this.blocks.length = 0;
    this.byHouseNumber.clear();
    this.byVillaId.clear();
    this.byLotId.clear();
    this.byBlockId.clear();

    const blockMap = new Map();

    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      const numericId = Number.isFinite(lot.id) ? lot.id : i + 1;
      const houseNumber = String(numericId).padStart(3, '0');
      const blockMeta = ResidentialAddressRegistry.normalizeBlockMeta(lot);

      if (this.byHouseNumber.has(houseNumber)) {
        throw new Error(`Número residencial duplicado no registo: ${houseNumber}`);
      }
      if (this.byVillaId.has(lot.villaId)) {
        throw new Error(`VillaId duplicado no registo: ${lot.villaId}`);
      }
      if (this.byLotId.has(lot.lotId)) {
        throw new Error(`LotId duplicado no registo: ${lot.lotId}`);
      }

      const tf = new SpatialTransform([lot.cx, 0, lot.cz], [0, lot.rotationY ?? 0, 0]);
      // Local marker position sits outside front wall (-23.85), left of mailbox (-6.75..-6.60) & pedestrian gate (-5.8..-3.0)
      const markerLocal = [-8.40, 0, -24.55];
      const markerWorld = tf.localToWorld(markerLocal);
      const facing = tf.localToWorld([0, 0, -1]);
      const fx = facing[0] - lot.cx;
      const fz = facing[2] - lot.cz;
      const fl = Math.hypot(fx, fz) || 1;

      const record = Object.freeze({
        id: numericId,
        houseNumber,
        villaId: lot.villaId,
        lotId: lot.lotId,
        blockId: blockMeta.blockId,
        blockNumber: blockMeta.blockNumber,
        chunk: blockMeta.chunk,
        mailboxId: lot.mailbox?.id ?? `mailbox_${lot.villaId}`,
        mailboxHouseNumber: lot.mailbox?.houseNumber ?? houseNumber,
        markerId: `marker_${lot.villaId}`,
        rotationY: lot.rotationY ?? 0,
        lotCenter: Object.freeze({ x: lot.cx, y: 0, z: lot.cz }),
        lotBounds: Object.freeze({
          minX: lot.minX,
          maxX: lot.maxX,
          minZ: lot.minZ,
          maxZ: lot.maxZ
        }),
        facingVector: Object.freeze({
          x: Number((fx / fl).toFixed(4)),
          y: 0,
          z: Number((fz / fl).toFixed(4))
        }),
        markerLocalPosition: Object.freeze({ x: markerLocal[0], y: 0, z: markerLocal[2] }),
        markerWorldPosition: Object.freeze({
          x: Number(markerWorld[0].toFixed(2)),
          y: 0,
          z: Number(markerWorld[2].toFixed(2))
        })
      });

      this.residences.push(record);
      this.byHouseNumber.set(houseNumber, record);
      this.byVillaId.set(record.villaId, record);
      this.byLotId.set(record.lotId, record);

      if (!blockMap.has(blockMeta.blockId)) {
        blockMap.set(blockMeta.blockId, {
          blockId: blockMeta.blockId,
          blockNumber: blockMeta.blockNumber,
          chunk: blockMeta.chunk,
          label: blockMeta.label,
          subtitle: blockMeta.subtitle,
          residences: [],
          minX: Infinity,
          maxX: -Infinity,
          minZ: Infinity,
          maxZ: -Infinity
        });
      }
      const blk = blockMap.get(blockMeta.blockId);
      blk.residences.push(record);
      if (lot.minX < blk.minX) blk.minX = lot.minX;
      if (lot.maxX > blk.maxX) blk.maxX = lot.maxX;
      if (lot.minZ < blk.minZ) blk.minZ = lot.minZ;
      if (lot.maxZ > blk.maxZ) blk.maxZ = lot.maxZ;
    }

    // Build deterministic sorted block catalog (Q01..Q21) with strategic entrance sign anchors
    const sortedBlocks = [...blockMap.values()].sort((a, b) => Number(a.blockNumber) - Number(b.blockNumber));
    for (const blk of sortedBlocks) {
      const cx = (blk.minX + blk.maxX) / 2;
      const cz = (blk.minZ + blk.maxZ) / 2;
      const signSpots = blk.blockId === 'Q21'
        ? [
            // North & South boulevard entrances of West Expansion Q21 (outside lots & road sidewalks)
            { id: `${blk.blockId}_SIGN_N`, x: -1521.0, z: -524.0, rotationY: -Math.PI / 2 },
            { id: `${blk.blockId}_SIGN_S`, x: -1521.0, z: 524.0, rotationY: -Math.PI / 2 }
          ]
        : [
            // NW and SE open verge entrances clear of lots (>3m), sidewalks (>3m), and intersection signals
            { id: `${blk.blockId}_SIGN_NW`, x: blk.minX + 1.5, z: blk.minZ - 4.5, rotationY: Math.PI / 6 },
            { id: `${blk.blockId}_SIGN_SE`, x: blk.maxX - 1.5, z: blk.maxZ + 4.5, rotationY: -5 * Math.PI / 6 }
          ];

      const blockEntry = Object.freeze({
        blockId: blk.blockId,
        blockNumber: blk.blockNumber,
        chunk: blk.chunk,
        label: blk.label,
        subtitle: blk.subtitle,
        center: Object.freeze({ x: Number(cx.toFixed(2)), z: Number(cz.toFixed(2)) }),
        bounds: Object.freeze({
          minX: blk.minX,
          maxX: blk.maxX,
          minZ: blk.minZ,
          maxZ: blk.maxZ
        }),
        houseNumbers: Object.freeze(blk.residences.map(r => r.houseNumber)),
        residenceCount: blk.residences.length,
        signSpots: Object.freeze(signSpots)
      });

      this.blocks.push(blockEntry);
      this.byBlockId.set(blockEntry.blockId, blockEntry);
    }

    return this;
  }

  getByHouseNumber(houseNumber) {
    return this.byHouseNumber.get(String(houseNumber).padStart(3, '0')) ?? null;
  }

  getByVillaId(villaId) {
    return this.byVillaId.get(villaId) ?? null;
  }

  getByLotId(lotId) {
    return this.byLotId.get(lotId) ?? null;
  }

  getBlock(blockId) {
    return this.byBlockId.get(blockId) ?? null;
  }

  getAllResidences() {
    return this.residences;
  }

  getAllBlocks() {
    return this.blocks;
  }

  getStats() {
    return {
      totalResidences: this.residences.length,
      totalBlocks: this.blocks.length,
      expectedOriginalResidences: WORLD_CONFIG.town.totalVillas
    };
  }
}
