import { WorldSpace } from '../../core/WorldSpace.js';

export class WorldHierarchy {
  constructor() {
    this.root = { id: 'LUANDA_CAPITAL', type: 'world', children: new Map(), parent: null };
    this.worldSpace = new WorldSpace();
  }

  getOrCreate(parent, id, type, metadata = {}) {
    if (!parent.children.has(id)) {
      parent.children.set(id, { id, type, metadata, children: new Map(), parent });
    }
    return parent.children.get(id);
  }

  village() {
    return this.getOrCreate(this.root, 'LC_TALATONA_VILA_NOBRE', 'village');
  }

  block(id, metadata = {}) {
    return this.getOrCreate(this.village(), id, 'block', metadata);
  }

  lot(id, blockId, metadata = {}) {
    const block = this.block(blockId);
    return this.getOrCreate(block, id, 'lot', metadata);
  }

  villa(id, lotId, blockId, metadata = {}) {
    const lot = this.lot(lotId, blockId);
    const node = this.getOrCreate(lot, id, 'villa', metadata);
    for (const group of [
      'Foundation',
      'Structure',
      'GroundFloor',
      'UpperFloor',
      'Garage',
      'Windows',
      'Doors',
      'Balcony',
      'Roof',
      'ExteriorFinishes',
      'Exterior',
      'Mailbox',
      'Signage'
    ]) {
      this.getOrCreate(node, group, 'group');
    }
    return node;
  }

  registerCollider(id, position, size, type, tags = []) {
    return this.worldSpace.registerAABB(id, position, size, type, tags);
  }

  validate() {
    return this.worldSpace.validateNoIntersections();
  }
}
