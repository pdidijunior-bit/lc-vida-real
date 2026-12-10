import { formatSecurityReason } from '../inventory/ClientGameSession.js';

const CATEGORY_META = Object.freeze({
  key: { glyph: '🔑', label: 'Chave' },
  document: { glyph: '📄', label: 'Documento' },
  consumable: { glyph: '💧', label: 'Consumível' },
  medical: { glyph: '🩺', label: 'Médico' },
  tool: { glyph: '🔧', label: 'Ferramenta' },
  utility: { glyph: '🧰', label: 'Equipamento' }
});

const ITEM_GLYPH_OVERRIDES = Object.freeze({
  repair_kit: '🛠️',
  adrenaline: '💉',
  cigarette: '🚬',
  soda_can: '🥤',
  water_bottle: '💧'
});

function getItemGlyph(item) {
  if (!item) return '📦';
  return ITEM_GLYPH_OVERRIDES[item.itemId] ?? CATEGORY_META[item.category]?.glyph ?? '📦';
}

function getCategoryLabel(category) {
  return CATEGORY_META[category]?.label ?? 'Item';
}

function matchesCategoryFilter(item, filter) {
  if (!item || filter === 'all') return true;
  if (filter === 'other') {
    return item.category !== 'document' && item.category !== 'consumable' && item.category !== 'tool' && item.category !== 'key';
  }
  return item.category === filter;
}

export class InventoryHUD {
  constructor(session, inputManager, options = {}) {
    this.session = session;
    this.input = inputManager;
    this.onUseEffect = options.onUseEffect ?? null;
    this.onLockToggleRequest = options.onLockToggleRequest ?? null;
    this.onPropertyKeyUse = options.onPropertyKeyUse ?? null;
    this.onBeforeModalOpen = options.onBeforeModalOpen ?? null;

    this.btnInventory = document.getElementById('btn-inventory');
    this.quickPocketStrip = document.getElementById('hud-quick-pockets');
    this.quickItemBar = document.getElementById('hud-quick-item-bar');
    this.quickItemNameEl = document.getElementById('hud-qib-name');
    this.quickItemMetaEl = document.getElementById('hud-qib-meta');
    this.btnQibEquip = document.getElementById('btn-qib-equip');
    this.btnQibUse = document.getElementById('btn-qib-use');
    this.btnQibInspect = document.getElementById('btn-qib-inspect');
    this.btnQibDiscard = document.getElementById('btn-qib-discard');
    this.btnQibClose = document.getElementById('btn-qib-close');

    this.contextBar = document.getElementById('hud-vehicle-context');
    this.contextLabel = document.getElementById('hud-vehicle-context-label');
    this.btnCtxLock = document.getElementById('btn-ctx-lock');
    this.btnCtxEnter = document.getElementById('btn-ctx-enter');
    this.btnCtxEnterPassenger = document.getElementById('btn-ctx-enter-passenger');
    this.btnCtxTrunkDoor = document.getElementById('btn-ctx-trunk-door');
    this.btnCtxTrunkOpen = document.getElementById('btn-ctx-trunk-open');

    this.modal = document.getElementById('inventory-modal');
    this.btnClose = document.getElementById('btn-inventory-close');
    this.balanceVlEl = document.getElementById('inv-balance-vl');
    this.categoryTabsEl = document.getElementById('inv-category-tabs');
    this.mainWeightEl = document.getElementById('inv-main-weight');
    this.mainWeightBarEl = document.getElementById('inv-main-weight-bar');
    this.mainListEl = document.getElementById('inv-main-list');
    this.modalPocketsEl = document.getElementById('inv-modal-pockets');
    this.inspectorEl = document.getElementById('inv-inspector');

    this.trunkPanel = document.getElementById('trunk-cargo-panel');
    this.trunkWeightEl = document.getElementById('inv-trunk-weight');
    this.trunkWeightBarEl = document.getElementById('inv-trunk-weight-bar');
    this.trunkListEl = document.getElementById('inv-trunk-list');
    this.trunkLockedBox = document.getElementById('trunk-locked-notice');
    this.trunkLockedReasonEl = document.getElementById('trunk-locked-reason');

    this.deleteConfirmModal = document.getElementById('inv-delete-confirm');
    this.deleteMsgEl = document.getElementById('inv-delete-msg');
    this.btnDelCancel = document.getElementById('btn-inv-del-cancel');
    this.btnDelConfirm = document.getElementById('btn-inv-del-confirm');

    this.toastEl = document.getElementById('hud-toast');

    this._selectedItem = null; // { container: 'main'|'pocket'|'trunk', instanceId, slotIndex }
    this._equippedInstanceId = null;
    this._inspectedInstanceId = null;
    this._activeCategory = 'all';
    this._pendingDelete = null;
    this._dragPayload = null;
    this._trunkModeActive = false;
    this._lastProximityKey = '';
    this._toastTimer = null;
    this._cleanups = [];
    this._vehicleController = null;
    this._playerController = null;

    this._bindEvents();
    this._unsubSession = this.session.onChange(() => {
      this.render();
    });
  }

  _listen(el, type, fn, opts) {
    if (!el) return;
    el.addEventListener(type, fn, opts);
    this._cleanups.push(() => el.removeEventListener(type, fn, opts));
  }

  _isolate(el) {
    if (!el) return;
    for (const evt of ['pointerdown', 'mousedown', 'touchstart', 'wheel']) {
      this._listen(el, evt, e => e.stopPropagation());
    }
  }

  _bindEvents() {
    this._isolate(this.quickPocketStrip);
    this._isolate(this.quickItemBar);
    this._isolate(this.contextBar);
    this._isolate(this.modal);

    if (this.btnInventory) {
      this._listen(this.btnInventory, 'click', () => {
        this.toggleModal();
      });
    }

    if (this.btnClose) {
      this._listen(this.btnClose, 'click', () => {
        this.setModalOpen(false);
      });
    }

    if (this.modal) {
      this._listen(this.modal, 'click', e => {
        if (e.target === this.modal) this.setModalOpen(false);
      });
    }

    if (this.btnQibEquip) {
      this._listen(this.btnQibEquip, 'click', () => this.equipSelectedItem());
    }
    if (this.btnQibUse) {
      this._listen(this.btnQibUse, 'click', async () => this.useSelectedItem());
    }
    if (this.btnQibInspect) {
      this._listen(this.btnQibInspect, 'click', () => this.inspectSelectedItem());
    }
    if (this.btnQibDiscard) {
      this._listen(this.btnQibDiscard, 'click', () => this.requestDiscardSelectedItem());
    }
    if (this.btnQibClose) {
      this._listen(this.btnQibClose, 'click', () => {
        this._selectedItem = null;
        this.render();
      });
    }

    if (this.categoryTabsEl) {
      const tabs = this.categoryTabsEl.querySelectorAll('[data-inv-cat]');
      tabs.forEach(tab => {
        this._listen(tab, 'click', () => {
          this._activeCategory = tab.dataset.invCat || 'all';
          tabs.forEach(t => t.classList.toggle('active', t === tab));
          this.render();
        });
      });
    }

    this._listen(this.btnDelCancel, 'click', () => {
      this._closeDeleteConfirm();
    });

    this._listen(this.btnDelConfirm, 'click', async () => {
      await this._executePendingDelete();
    });

    if (typeof window !== 'undefined') {
      this._listen(window, 'keydown', e => {
        if (e.key === 'Escape') {
          if (this.deleteConfirmModal && !this.deleteConfirmModal.hidden) {
            this._closeDeleteConfirm();
          } else if (this.modal && !this.modal.hidden) {
            this.setModalOpen(false);
          }
        }
      });
    }

    this._listen(this.btnCtxLock, 'click', async () => {
      if (this.onLockToggleRequest) {
        await this.onLockToggleRequest();
      }
    });

    this._listen(this.btnCtxEnter, 'click', () => {
      this.input?.requestInteract?.();
    });

    this._listen(this.btnCtxEnterPassenger, 'click', () => {
      this.input?.requestPassengerInteract?.();
    });

    this._listen(this.btnCtxTrunkDoor, 'click', () => {
      const vc = this._vehicleController;
      if (!vc) return;
      if (vc.isLocked()) {
        this.showToast('O LC200 está trancado. Destranque com a chave primeiro.', 'warn');
        return;
      }
      vc.interactions?.toggle?.('tailgateUpper');
      vc.interactions?.toggle?.('tailgateLower');
    });

    this._listen(this.btnCtxTrunkOpen, 'click', () => {
      const gate = this.session.canOpenTrunkInventory(this._vehicleController, this._playerController);
      if (!gate.ok) {
        this.showToast(formatSecurityReason(gate.reason), 'warn');
        return;
      }
      this._trunkModeActive = true;
      this.setModalOpen(true);
    });
  }

  selectItem(container, instanceId, slotIndex = null) {
    if (!container || !instanceId) {
      this._selectedItem = null;
      this.render();
      return null;
    }
    this._selectedItem = { container, instanceId, slotIndex };
    this.render();
    return this._selectedItem;
  }

  getSelectedItem() {
    return this._findSelectedItem(this.session.snapshot);
  }

  getEquippedItemId() {
    return this._equippedInstanceId;
  }

  selectQuickSlot(slotIndex) {
    const snap = this.session.snapshot;
    const slot = snap?.player?.quickPockets?.slots?.[slotIndex];
    if (!slot?.item) {
      this._selectedItem = null;
      this.render();
      return false;
    }
    this._selectedItem = {
      container: 'pocket',
      instanceId: slot.item.instanceId,
      slotIndex: slot.index
    };
    this.render();
    return true;
  }

  equipSelectedItem() {
    const found = this._findSelectedItem(this.session.snapshot);
    if (!found) return false;
    const { item } = found;
    if (this._equippedInstanceId === item.instanceId) {
      this._equippedInstanceId = null;
      this.showToast(`${item.name} guardado.`, 'info');
    } else {
      this._equippedInstanceId = item.instanceId;
      this.showToast(`${item.name} equipado na mão.`, 'ok');
    }
    this.render();
    return true;
  }

  inspectSelectedItem() {
    const found = this._findSelectedItem(this.session.snapshot);
    if (!found) return null;
    const { item } = found;
    this._inspectedInstanceId =
      this._inspectedInstanceId === item.instanceId ? null : item.instanceId;
    const extra = item.propertyId
      ? ` · Propriedade: ${item.propertyId}`
      : item.vehicleId
        ? ` · Veículo: ${item.vehicleId}`
        : '';
    this.showToast(`${item.name}: ${item.description}${extra}`, 'info');
    this.render();
    return item;
  }

  async useSelectedItem() {
    const found = this._findSelectedItem(this.session.snapshot);
    if (!found) return { ok: false, reason: 'no_item_selected' };
    const { container, item, slot } = found;

    if (item.category === 'key') {
      if (item.propertyId) {
        if (this.onPropertyKeyUse) {
          return await this.onPropertyKeyUse(item);
        }
        return { ok: false, reason: 'property_handler_missing' };
      }
      if (this.onLockToggleRequest) {
        await this.onLockToggleRequest(item);
        return { ok: true };
      }
      return { ok: false, reason: 'vehicle_handler_missing' };
    }

    if (container !== 'main' && container !== 'pocket') {
      this.showToast('Mova o item do porta-malas para a mochila ou bolso antes de utilizar.', 'warn');
      return { ok: false, reason: 'invalid_container' };
    }

    const res = await this.session.useItem({
      source: container,
      instanceId: item.instanceId,
      slotIndex: slot?.index ?? null
    });
    if (!res.ok) {
      this.showToast(formatSecurityReason(res.reason), 'warn');
      return res;
    }
    this.onUseEffect?.(res.usedItem, res.consumed);
    this.showToast(res.consumed ? `${item.name} utilizado.` : `${item.name} ativado.`, 'ok');
    if (res.consumed && (item.quantity ?? 1) <= 1) {
      if (this._equippedInstanceId === item.instanceId) this._equippedInstanceId = null;
      this._selectedItem = null;
    }
    this.render();
    return res;
  }

  requestDiscardSelectedItem() {
    const found = this._findSelectedItem(this.session.snapshot);
    if (!found) return false;
    if (found.container === 'pocket' && found.slot?.locked) {
      this.showToast('Desbloqueie o bolso rápido primeiro (🔒) para descartar.', 'warn');
      return false;
    }
    this._openDeleteConfirm(found);
    return true;
  }

  // Compatibility entry point: selecting slot 0-4 NEVER auto-consumes on single trigger;
  // it selects the slot so the user explicitly chooses Equipar / Utilizar / Inspecionar / Descartar.
  async triggerQuickSlot(slotIndex) {
    return this.selectQuickSlot(slotIndex);
  }

  _openDeleteConfirm(target) {
    if (!this.deleteConfirmModal) return;
    this._pendingDelete = target;
    if (this.deleteMsgEl) {
      this.deleteMsgEl.textContent = `Eliminar "${target.item.name}" (${target.item.quantity}×) permanentemente? Esta ação não pode ser anulada.`;
    }
    this.deleteConfirmModal.hidden = false;
  }

  _closeDeleteConfirm() {
    this._pendingDelete = null;
    if (this.deleteConfirmModal) this.deleteConfirmModal.hidden = true;
  }

  async _executePendingDelete() {
    const target = this._pendingDelete;
    this._closeDeleteConfirm();
    if (!target) return;
    const physicalContext = target.container === 'trunk'
      ? this.session.getTrunkPhysicalContext(this._vehicleController, this._playerController)
      : null;
    const res = await this.session.deleteInventoryItem({
      source: target.container,
      instanceId: target.item.instanceId,
      slotIndex: target.slot?.index ?? null,
      physicalContext
    });
    if (!res.ok) {
      this.showToast(formatSecurityReason(res.reason), 'warn');
    } else {
      if (this._equippedInstanceId === target.item.instanceId) this._equippedInstanceId = null;
      this._selectedItem = null;
      this.showToast(`${target.item.name} eliminado.`, 'info');
      this.render();
    }
  }

  showToast(message, tone = 'info') {
    if (!this.toastEl || !message) return;
    this.toastEl.textContent = message;
    this.toastEl.dataset.tone = tone;
    this.toastEl.hidden = false;
    if (this._toastTimer) clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => {
      if (this.toastEl) this.toastEl.hidden = true;
    }, 2800);
  }

  isModalOpen() {
    return Boolean(this.modal && !this.modal.hidden);
  }

  setModalOpen(open, { trunkMode = false } = {}) {
    if (!this.modal) return;
    if (open) {
      this.onBeforeModalOpen?.();
      if (trunkMode) this._trunkModeActive = true;
    } else {
      this._trunkModeActive = false;
      this._closeDeleteConfirm();
    }
    this.modal.hidden = !open;
    this.btnInventory?.classList.toggle('active', open);
    this.btnInventory?.setAttribute('aria-expanded', String(open));
    if (open) {
      this.render();
    }
  }

  toggleModal() {
    this.setModalOpen(!this.isModalOpen());
  }

  updateContext(vehicleController, playerController) {
    this._vehicleController = vehicleController ?? null;
    this._playerController = playerController ?? null;

    if (!vehicleController || !playerController) {
      if (this.contextBar) this.contextBar.hidden = true;
      return;
    }

    const info = this.session.getVehicleProximityInfo(vehicleController, playerController);
    const trunkGate = this.session.canOpenTrunkInventory(vehicleController, playerController);

    if (this.isModalOpen() && this._trunkModeActive && !trunkGate.ok) {
      this._trunkModeActive = false;
      this.showToast(`Porta-malas fechado: ${formatSecurityReason(trunkGate.reason)}`, 'warn');
      this.render();
    }

    const key = `${info.outsideVehicle}|${info.nearVehicle}|${info.nearDriverDoor}|${info.nearPassengerDoor}|${info.nearRearTrunk}|${info.tailgateOpen}|${info.locked}|${trunkGate.ok}`;
    if (key !== this._lastProximityKey) {
      this._lastProximityKey = key;
      if (this.contextBar) {
        const showCtx = info.outsideVehicle && info.nearVehicle;
        this.contextBar.hidden = !showCtx;
        if (showCtx) {
          if (this.contextLabel) {
            this.contextLabel.textContent = info.locked
              ? `LC200 V8 · Trancado (${info.distanceToCenterM.toFixed(1)} m)`
              : `LC200 V8 · Destrancado (${info.distanceToCenterM.toFixed(1)} m)`;
          }
          if (this.btnCtxLock) {
            this.btnCtxLock.textContent = info.locked ? 'Destrancar' : 'Trancar';
            this.btnCtxLock.classList.toggle('active', info.locked);
          }
          if (this.btnCtxEnter) {
            this.btnCtxEnter.hidden = !info.nearDriverDoor || info.locked;
          }
          if (this.btnCtxEnterPassenger) {
            this.btnCtxEnterPassenger.hidden = !info.nearPassengerDoor || info.locked;
          }
          if (this.btnCtxTrunkDoor) {
            this.btnCtxTrunkDoor.hidden = !info.nearRearTrunk || info.locked;
            this.btnCtxTrunkDoor.textContent = info.tailgateOpen ? 'Fechar Tampa (R)' : 'Abrir Tampa (R)';
          }
          if (this.btnCtxTrunkOpen) {
            this.btnCtxTrunkOpen.hidden = !trunkGate.ok;
          }
        }
      }
      if (this.isModalOpen()) {
        this.render();
      }
    }
  }

  async _handleDrop(targetContainer, targetSlotIndex) {
    const drag = this._dragPayload;
    this._dragPayload = null;
    if (!drag || !drag.instanceId) return;
    if (drag.container === targetContainer && drag.slotIndex === targetSlotIndex) return;

    const physicalContext = drag.container === 'trunk' || targetContainer === 'trunk'
      ? this.session.getTrunkPhysicalContext(this._vehicleController, this._playerController)
      : null;

    const res = await this.session.reorderInventorySlot({
      from: drag.container,
      to: targetContainer,
      instanceId: drag.instanceId,
      fromSlotIndex: drag.slotIndex,
      targetSlotIndex,
      physicalContext
    });
    if (!res.ok) {
      this.showToast(formatSecurityReason(res.reason), 'warn');
    } else {
      this._selectedItem = { container: targetContainer, instanceId: drag.instanceId, slotIndex: targetSlotIndex };
      this.render();
    }
  }

  _attachDragHandlers(el, container, slotIndex, item) {
    if (item) {
      el.draggable = true;
      el.addEventListener('dragstart', e => {
        this._dragPayload = { container, slotIndex, instanceId: item.instanceId };
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', item.instanceId);
        }
      });
    }
    el.addEventListener('dragover', e => {
      if (!this._dragPayload) return;
      e.preventDefault();
      el.classList.add('drag-over');
    });
    el.addEventListener('dragleave', () => {
      el.classList.remove('drag-over');
    });
    el.addEventListener('drop', async e => {
      e.preventDefault();
      el.classList.remove('drag-over');
      await this._handleDrop(container, slotIndex);
    });
  }

  _buildPocketSlotElement(slot, compact = false) {
    const isEquipped = Boolean(slot.item && this._equippedInstanceId === slot.item.instanceId);
    const wrap = document.createElement('div');
    wrap.className = `pocket-slot${slot.item ? ' occupied' : ''}${slot.locked ? ' locked' : ''}${isEquipped ? ' equipped' : ''}`;
    if (
      this._selectedItem?.container === 'pocket' &&
      this._selectedItem?.slotIndex === slot.index &&
      slot.item
    ) {
      wrap.classList.add('selected');
    }

    if (!compact) {
      this._attachDragHandlers(wrap, 'pocket', slot.index, slot.item);
    }

    const bodyBtn = document.createElement('button');
    bodyBtn.type = 'button';
    bodyBtn.className = 'pocket-slot-body';
    bodyBtn.dataset.pocketIndex = String(slot.index);
    bodyBtn.title = slot.item
      ? `${slot.item.name} (${slot.item.weightKg.toFixed(2)} kg)${slot.locked ? ' · Bloqueado' : ''}`
      : `Bolso rápido ${slot.index + 1} (vazio)`;

    const idxSpan = document.createElement('span');
    idxSpan.className = 'pocket-slot-num';
    idxSpan.textContent = String(slot.index + 1);
    bodyBtn.appendChild(idxSpan);

    const glyphSpan = document.createElement('span');
    glyphSpan.className = 'pocket-slot-glyph';
    glyphSpan.textContent = slot.item ? getItemGlyph(slot.item) : '·';
    bodyBtn.appendChild(glyphSpan);

    if (slot.item) {
      const nameSpan = document.createElement('span');
      nameSpan.className = 'pocket-slot-name';
      nameSpan.textContent = compact ? slot.item.name.split(' ')[0] : slot.item.name;
      bodyBtn.appendChild(nameSpan);

      if (slot.item.quantity > 1) {
        const qtySpan = document.createElement('span');
        qtySpan.className = 'pocket-slot-qty';
        qtySpan.textContent = `×${slot.item.quantity}`;
        bodyBtn.appendChild(qtySpan);
      }

      if (isEquipped) {
        const eqSpan = document.createElement('span');
        eqSpan.className = 'inv-equipped-tag';
        eqSpan.textContent = 'EQ';
        bodyBtn.appendChild(eqSpan);
      }
    }

    // Strict Click-to-Select: clicking any pocket slot ONLY selects & highlights it.
    bodyBtn.addEventListener('click', () => {
      if (!slot.item) {
        this._selectedItem = null;
        this.render();
        return;
      }
      this.selectItem('pocket', slot.item.instanceId, slot.index);
    });

    wrap.appendChild(bodyBtn);

    const lockBtn = document.createElement('button');
    lockBtn.type = 'button';
    lockBtn.className = `pocket-lock-btn${slot.locked ? ' locked' : ''}`;
    lockBtn.dataset.pocketLock = String(slot.index);
    lockBtn.title = slot.locked ? 'Desbloquear slot rápido' : 'Bloquear slot rápido (impede remoção/substituição)';
    lockBtn.setAttribute('aria-pressed', String(slot.locked));
    lockBtn.textContent = slot.locked ? '🔒' : '🔓';
    lockBtn.addEventListener('click', async e => {
      e.stopPropagation();
      const res = await this.session.togglePocketLock(slot.index);
      if (!res.ok) {
        this.showToast(formatSecurityReason(res.reason), 'warn');
      } else {
        this.showToast(
          res.locked ? `Bolso ${slot.index + 1} bloqueado (🔒).` : `Bolso ${slot.index + 1} desbloqueado (🔓).`,
          'info'
        );
      }
    });
    wrap.appendChild(lockBtn);

    return wrap;
  }

  _buildGridSlot(item, container, slotIndex, dimmed = false) {
    const isEquipped = Boolean(item && this._equippedInstanceId === item.instanceId);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `inv-grid-slot${item ? ' occupied' : ''}${dimmed ? ' dimmed' : ''}${isEquipped ? ' equipped' : ''}`;
    if (item && this._selectedItem?.container === container && this._selectedItem?.instanceId === item.instanceId) {
      btn.classList.add('active');
    }

    this._attachDragHandlers(btn, container, slotIndex, item);

    if (item) {
      const totalW = (item.weightKg * (item.quantity || 1)).toFixed(2);
      btn.title = `${item.name} ×${item.quantity} · ${totalW} kg`;

      const glyph = document.createElement('span');
      glyph.className = 'inv-slot-glyph';
      glyph.textContent = getItemGlyph(item);
      btn.appendChild(glyph);

      const name = document.createElement('span');
      name.className = 'inv-slot-name';
      name.textContent = item.name;
      btn.appendChild(name);

      const weight = document.createElement('span');
      weight.className = 'inv-slot-weight';
      weight.textContent = `${totalW} kg`;
      btn.appendChild(weight);

      if (item.quantity > 1) {
        const qty = document.createElement('span');
        qty.className = 'inv-slot-qty';
        qty.textContent = `×${item.quantity}`;
        btn.appendChild(qty);
      }

      if (isEquipped) {
        const eq = document.createElement('span');
        eq.className = 'inv-equipped-tag';
        eq.textContent = 'EQUIP.';
        btn.appendChild(eq);
      }

      btn.addEventListener('click', () => {
        this.selectItem(container, item.instanceId, slotIndex);
      });
    } else {
      btn.title = `Slot ${slotIndex + 1} (vazio)`;
    }

    return btn;
  }

  _findSelectedItem(snap) {
    if (!this._selectedItem || !snap) return null;
    const { container, instanceId, slotIndex } = this._selectedItem;
    if (container === 'main') {
      const item = snap.player.mainInventory.items.find(i => i.instanceId === instanceId);
      return item ? { container, item, slot: null } : null;
    }
    if (container === 'pocket') {
      const slot = snap.player.quickPockets.slots[slotIndex] ?? snap.player.quickPockets.slots.find(s => s.item?.instanceId === instanceId);
      return slot?.item ? { container, item: slot.item, slot } : null;
    }
    if (container === 'trunk') {
      const item = snap.vehicle.trunk.items.find(i => i.instanceId === instanceId);
      return item ? { container, item, slot: null } : null;
    }
    return null;
  }

  _renderQuickItemBar(snap) {
    if (!this.quickItemBar) return;
    const found = this._findSelectedItem(snap);
    if (!found || found.container !== 'pocket') {
      this.quickItemBar.hidden = true;
      return;
    }
    const { item, slot } = found;
    this.quickItemBar.hidden = false;
    const isEquipped = this._equippedInstanceId === item.instanceId;

    if (this.quickItemNameEl) {
      this.quickItemNameEl.textContent = `${getItemGlyph(item)} ${item.name}${isEquipped ? ' (Equipado)' : ''}`;
    }
    if (this.quickItemMetaEl) {
      this.quickItemMetaEl.textContent = `Bolso ${slot.index + 1} · ${getCategoryLabel(item.category)} · ${item.weightKg.toFixed(2)} kg`;
    }
    if (this.btnQibEquip) {
      this.btnQibEquip.textContent = isEquipped ? 'Desequipar' : 'Equipar';
    }
    if (this.btnQibUse) {
      this.btnQibUse.textContent = item.category === 'key'
        ? (item.propertyId ? 'Usar na Fechadura' : 'Trancar / Destrancar')
        : 'Utilizar';
    }
    if (this.btnQibDiscard) {
      this.btnQibDiscard.disabled = Boolean(slot?.locked);
    }
  }

  _renderInspector(snap, trunkGate) {
    if (!this.inspectorEl) return;
    this.inspectorEl.replaceChildren();

    const found = this._findSelectedItem(snap);
    if (!found) {
      const empty = document.createElement('div');
      empty.className = 'inv-inspector-empty';
      empty.textContent = 'Selecione um item para ver ações (Equipar, Utilizar, Inspecionar, Descartar) ou arraste entre mochila (4×5), bolsos rápidos (1–5) e porta-malas (5×4).';
      this.inspectorEl.appendChild(empty);
      return;
    }

    const { container, item, slot } = found;
    const isEquipped = this._equippedInstanceId === item.instanceId;
    const isInspected = this._inspectedInstanceId === item.instanceId;

    const head = document.createElement('div');
    head.className = 'inv-inspector-head';
    head.textContent = `${getItemGlyph(item)} ${item.name}${isEquipped ? ' · [Equipado]' : ''}`;
    this.inspectorEl.appendChild(head);

    const desc = document.createElement('p');
    desc.className = 'inv-inspector-desc';
    desc.textContent = item.description || '';
    this.inspectorEl.appendChild(desc);

    const stats = document.createElement('div');
    stats.className = 'inv-inspector-stats';
    stats.textContent = `Categoria: ${getCategoryLabel(item.category)} · Qtd: ${item.quantity} · Peso: ${(item.weightKg * item.quantity).toFixed(2)} kg · Origem: ${
      container === 'main' ? 'Mochila' : container === 'pocket' ? `Bolso ${slot.index + 1}` : 'Porta-Malas'
    }`;
    this.inspectorEl.appendChild(stats);

    if (isInspected) {
      const detailBox = document.createElement('div');
      detailBox.className = 'inv-inspect-detail-box';
      const scopeInfo = item.propertyId
        ? `Propriedade associada: ${item.propertyId} (Código ${item.keyCode})`
        : item.vehicleId
          ? `Veículo associado: ${item.vehicleId} (Código ${item.keyCode})`
          : `ID Catálogo: ${item.itemId} · Pilha máx.: ${item.maxStack}`;
      detailBox.textContent = `Inspeção técnica: Peso unitário ${item.weightKg.toFixed(2)} kg · ${scopeInfo}`;
      this.inspectorEl.appendChild(detailBox);
    }

    const actions = document.createElement('div');
    actions.className = 'inv-inspector-actions';

    // Explicit 4-action grid: Equipar / Utilizar / Inspecionar / Descartar
    const explicitGrid = document.createElement('div');
    explicitGrid.className = 'inv-inspector-action-grid';

    const equipBtn = document.createElement('button');
    equipBtn.type = 'button';
    equipBtn.dataset.invAction = 'equip';
    equipBtn.className = `settings-action-btn${isEquipped ? ' active' : ''}`;
    equipBtn.textContent = isEquipped ? 'Desequipar' : 'Equipar';
    equipBtn.addEventListener('click', () => this.equipSelectedItem());
    explicitGrid.appendChild(equipBtn);

    const useBtn = document.createElement('button');
    useBtn.type = 'button';
    useBtn.dataset.invAction = 'use';
    useBtn.className = 'settings-action-btn settings-action-primary';
    useBtn.style.marginTop = '0';
    useBtn.textContent = item.category === 'key'
      ? (item.propertyId ? 'Usar na Fechadura' : 'Usar Chave SUV')
      : item.itemId === 'repair_kit'
        ? 'Reparar LC200'
        : 'Utilizar';
    useBtn.disabled = container === 'trunk';
    useBtn.addEventListener('click', async () => this.useSelectedItem());
    explicitGrid.appendChild(useBtn);

    const inspectBtn = document.createElement('button');
    inspectBtn.type = 'button';
    inspectBtn.dataset.invAction = 'inspect';
    inspectBtn.className = `settings-action-btn${isInspected ? ' active' : ''}`;
    inspectBtn.textContent = 'Inspecionar';
    inspectBtn.addEventListener('click', () => this.inspectSelectedItem());
    explicitGrid.appendChild(inspectBtn);

    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.dataset.invAction = 'discard';
    deleteBtn.className = 'settings-action-btn inv-danger-btn';
    deleteBtn.textContent = 'Descartar';
    deleteBtn.disabled = container === 'pocket' && Boolean(slot?.locked);
    if (container === 'pocket' && slot?.locked) {
      deleteBtn.title = 'Desbloqueie o bolso rápido primeiro (🔒)';
    }
    deleteBtn.addEventListener('click', () => this.requestDiscardSelectedItem());
    explicitGrid.appendChild(deleteBtn);

    actions.appendChild(explicitGrid);

    if ((container === 'main' || container === 'trunk') && item.quantity > 1) {
      const splitRow = document.createElement('div');
      splitRow.className = 'inv-split-row';
      const splitInput = document.createElement('input');
      splitInput.type = 'number';
      splitInput.className = 'inv-split-input';
      splitInput.min = '1';
      splitInput.max = String(item.quantity - 1);
      splitInput.value = String(Math.max(1, Math.floor(item.quantity / 2)));

      const splitBtn = document.createElement('button');
      splitBtn.type = 'button';
      splitBtn.className = 'settings-action-btn';
      splitBtn.textContent = 'Dividir Pilha';
      splitBtn.addEventListener('click', async () => {
        const qty = Number(splitInput.value);
        const physicalContext = container === 'trunk'
          ? this.session.getTrunkPhysicalContext(this._vehicleController, this._playerController)
          : null;
        const res = await this.session.splitInventoryItem({
          source: container,
          instanceId: item.instanceId,
          splitQuantity: qty,
          physicalContext
        });
        if (!res.ok) {
          this.showToast(formatSecurityReason(res.reason), 'warn');
        } else {
          this.showToast(`Pilha dividida (${qty}× separado).`, 'ok');
        }
      });
      splitRow.append(splitInput, splitBtn);
      actions.appendChild(splitRow);
    }

    if (container !== 'pocket') {
      const toPocketBtn = document.createElement('button');
      toPocketBtn.type = 'button';
      toPocketBtn.className = 'settings-action-btn';
      toPocketBtn.textContent = 'Mover para Bolso Rápido';
      toPocketBtn.addEventListener('click', async () => {
        const physicalContext = container === 'trunk'
          ? this.session.getTrunkPhysicalContext(this._vehicleController, this._playerController)
          : null;
        const res = await this.session.transferItem({
          from: container,
          to: 'pocket',
          instanceId: item.instanceId,
          physicalContext
        });
        if (!res.ok) {
          this.showToast(formatSecurityReason(res.reason), 'warn');
        } else {
          this._selectedItem = null;
          this.showToast(`${item.name} movido para bolso rápido.`, 'ok');
        }
      });
      actions.appendChild(toPocketBtn);
    }

    if (container !== 'main') {
      const toMainBtn = document.createElement('button');
      toMainBtn.type = 'button';
      toMainBtn.className = 'settings-action-btn';
      toMainBtn.textContent = 'Mover para Mochila';
      if (container === 'pocket' && slot?.locked) {
        toMainBtn.disabled = true;
        toMainBtn.title = 'Desbloqueie o bolso rápido primeiro (🔒)';
      }
      toMainBtn.addEventListener('click', async () => {
        const physicalContext = container === 'trunk'
          ? this.session.getTrunkPhysicalContext(this._vehicleController, this._playerController)
          : null;
        const res = await this.session.transferItem({
          from: container,
          to: 'main',
          instanceId: item.instanceId,
          fromSlotIndex: slot?.index ?? null,
          physicalContext
        });
        if (!res.ok) {
          this.showToast(formatSecurityReason(res.reason), 'warn');
        } else {
          this._selectedItem = { container: 'main', instanceId: item.instanceId, slotIndex: null };
          this.showToast(`${item.name} guardado na mochila.`, 'ok');
        }
      });
      actions.appendChild(toMainBtn);
    }

    if (container !== 'trunk') {
      const toTrunkBtn = document.createElement('button');
      toTrunkBtn.type = 'button';
      toTrunkBtn.className = 'settings-action-btn';
      toTrunkBtn.textContent = 'Guardar no Porta-Malas';
      toTrunkBtn.disabled = !trunkGate.ok || (container === 'pocket' && Boolean(slot?.locked));
      if (!trunkGate.ok) {
        toTrunkBtn.title = formatSecurityReason(trunkGate.reason);
      } else if (container === 'pocket' && slot?.locked) {
        toTrunkBtn.title = 'Desbloqueie o bolso rápido primeiro (🔒)';
      }
      toTrunkBtn.addEventListener('click', async () => {
        const physicalContext = this.session.getTrunkPhysicalContext(this._vehicleController, this._playerController);
        const res = await this.session.transferItem({
          from: container,
          to: 'trunk',
          instanceId: item.instanceId,
          fromSlotIndex: slot?.index ?? null,
          physicalContext
        });
        if (!res.ok) {
          this.showToast(formatSecurityReason(res.reason), 'warn');
        } else {
          this._selectedItem = { container: 'trunk', instanceId: item.instanceId, slotIndex: null };
          this.showToast(`${item.name} colocado no porta-malas.`, 'ok');
        }
      });
      actions.appendChild(toTrunkBtn);
    }

    this.inspectorEl.appendChild(actions);
  }

  _renderContainerGrid(listEl, items, maxSlots, container) {
    if (!listEl) return;
    listEl.replaceChildren();
    const bySlot = new Map();
    const fallbackQueue = [];
    for (const item of items) {
      if (Number.isInteger(item.slotIndex) && item.slotIndex >= 0 && item.slotIndex < maxSlots && !bySlot.has(item.slotIndex)) {
        bySlot.set(item.slotIndex, item);
      } else {
        fallbackQueue.push(item);
      }
    }
    for (let s = 0; s < maxSlots; s++) {
      let item = bySlot.get(s) ?? null;
      if (!item && fallbackQueue.length > 0) {
        item = fallbackQueue.shift();
      }
      const dimmed = Boolean(item && !matchesCategoryFilter(item, this._activeCategory));
      listEl.appendChild(this._buildGridSlot(item, container, s, dimmed));
    }
  }

  render() {
    const snap = this.session.snapshot;
    if (!snap) return;

    if (this.quickPocketStrip) {
      this.quickPocketStrip.replaceChildren();
      for (const slot of snap.player.quickPockets.slots) {
        this.quickPocketStrip.appendChild(this._buildPocketSlotElement(slot, true));
      }
    }
    this._renderQuickItemBar(snap);

    if (!this.isModalOpen()) return;

    const trunkGate = this.session.canOpenTrunkInventory(this._vehicleController, this._playerController);

    if (this.balanceVlEl) {
      this.balanceVlEl.textContent = `${Number(snap.player.balanceVL ?? 0).toLocaleString('pt-PT')} VL`;
    }

    if (this.mainWeightEl) {
      this.mainWeightEl.textContent = `${snap.player.carriedWeightKg.toFixed(2)} / ${snap.player.maxWeightKg.toFixed(0)} kg · ${snap.player.mainInventory.items.length}/${snap.player.mainInventory.maxSlots}`;
    }
    if (this.mainWeightBarEl) {
      const pct = Math.max(0, Math.min(100, (snap.player.carriedWeightKg / Math.max(1, snap.player.maxWeightKg)) * 100));
      this.mainWeightBarEl.style.width = `${pct.toFixed(1)}%`;
    }
    this._renderContainerGrid(this.mainListEl, snap.player.mainInventory.items, snap.player.mainInventory.maxSlots, 'main');

    if (this.modalPocketsEl) {
      this.modalPocketsEl.replaceChildren();
      for (const slot of snap.player.quickPockets.slots) {
        this.modalPocketsEl.appendChild(this._buildPocketSlotElement(slot, false));
      }
    }

    if (this.trunkPanel && this.trunkLockedBox) {
      this.trunkPanel.hidden = !trunkGate.ok;
      this.trunkLockedBox.hidden = trunkGate.ok;
      if (trunkGate.ok) {
        if (this.trunkWeightEl) {
          this.trunkWeightEl.textContent = `${snap.vehicle.trunk.currentWeightKg.toFixed(2)} / ${snap.vehicle.trunk.maxWeightKg.toFixed(0)} kg · ${snap.vehicle.trunk.items.length}/${snap.vehicle.trunk.maxSlots}`;
        }
        if (this.trunkWeightBarEl) {
          const pct = Math.max(0, Math.min(100, (snap.vehicle.trunk.currentWeightKg / Math.max(1, snap.vehicle.trunk.maxWeightKg)) * 100));
          this.trunkWeightBarEl.style.width = `${pct.toFixed(1)}%`;
        }
        this._renderContainerGrid(this.trunkListEl, snap.vehicle.trunk.items, snap.vehicle.trunk.maxSlots, 'trunk');
      } else if (this.trunkLockedReasonEl) {
        this.trunkLockedReasonEl.textContent = formatSecurityReason(trunkGate.reason);
      }
    }

    this._renderInspector(snap, trunkGate);
  }

  dispose() {
    this._unsubSession?.();
    if (this._toastTimer) clearTimeout(this._toastTimer);
    for (let i = 0; i < this._cleanups.length; i++) {
      this._cleanups[i]();
    }
    this._cleanups.length = 0;
  }
}
