/**
 * Architectural Furniture Anchor Slot Manager.
 * Prepares structured room slots for future interior furniture placement without
 * prematurely cluttering the pilot architectural shell.
 */
export class FurnitureSlotSystem {
  constructor(slots = []) {
    this.slots = new Map();
    this.loadSlots(slots);
  }

  loadSlots(slots = []) {
    this.slots.clear();
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      const resolvedId = s?.id ?? s?.slotId;
      if (!resolvedId) continue;
      this.slots.set(resolvedId, {
        id: resolvedId,
        roomId: s.roomId ?? 'general',
        slotType: s.slotType ?? s.category ?? 'generic',
        label: s.label ?? s.slotType ?? s.category ?? resolvedId,
        localPosition: [...(s.localPosition ?? [0, 0, 0])],
        rotationY: Number(s.rotationY ?? 0),
        bounds: {
          width: Number(s.bounds?.width ?? s.bounds?.w ?? 2.0),
          depth: Number(s.bounds?.depth ?? s.bounds?.d ?? 2.0),
          height: Number(s.bounds?.height ?? s.bounds?.h ?? 1.0)
        },
        itemId: s.itemId ?? null
      });
    }
  }

  getAll() {
    return [...this.slots.values()].map(s => ({
      ...s,
      localPosition: [...s.localPosition],
      bounds: { ...s.bounds }
    }));
  }

  getByRoom(roomId) {
    return this.getAll().filter(s => s.roomId === roomId);
  }

  placeFurniture(slotId, itemId, rotationY = null) {
    const slot = this.slots.get(slotId);
    if (!slot) return { ok: false, reason: 'slot_not_found' };
    if (!itemId) return { ok: false, reason: 'invalid_furniture_item' };
    slot.itemId = String(itemId);
    if (Number.isFinite(rotationY)) slot.rotationY = Number(rotationY);
    return { ok: true, slot: { ...slot } };
  }

  rotateFurniture(slotId, deltaYaw = Math.PI / 2) {
    const slot = this.slots.get(slotId);
    if (!slot) return { ok: false, reason: 'slot_not_found' };
    slot.rotationY = Number(((slot.rotationY + deltaYaw) % (Math.PI * 2)).toFixed(4));
    return { ok: true, slot: { ...slot } };
  }

  moveFurniture(slotId, nextLocalPosition) {
    const slot = this.slots.get(slotId);
    if (!slot) return { ok: false, reason: 'slot_not_found' };
    if (!Array.isArray(nextLocalPosition) || nextLocalPosition.length !== 3) {
      return { ok: false, reason: 'invalid_position' };
    }
    slot.localPosition = [
      Number(nextLocalPosition[0]),
      Number(nextLocalPosition[1]),
      Number(nextLocalPosition[2])
    ];
    return { ok: true, slot: { ...slot } };
  }

  removeFurniture(slotId) {
    const slot = this.slots.get(slotId);
    if (!slot) return { ok: false, reason: 'slot_not_found' };
    slot.itemId = null;
    return { ok: true, slot: { ...slot } };
  }

  serialize() {
    return this.getAll();
  }
}
