import { formatSecurityReason } from '../inventory/ClientGameSession.js';

const CATEGORY_META = Object.freeze({
  key: { glyph: '🔑', label: 'Chave' },
  document: { glyph: '📄', label: 'Documento' },
  consumable: { glyph: '💧', label: 'Consumível' },
  medical: { glyph: '🩺', label: 'Médico' },
  tool: { glyph: '🔧', label: 'Ferramenta' },
  utility: { glyph: '🧰', label: 'Equipamento' }
});

function getItemGlyph(item) {
  return CATEGORY_META[item?.category]?.glyph ?? '📦';
}

function getCategoryLabel(category) {
  return CATEGORY_META[category]?.label ?? 'Item';
}

export class InventoryHUD {
  constructor(session, inputManager, options = {}) {
    this.session = session;
    this.input = inputManager;
    this.onUseEffect = options.onUseEffect ?? null;
    this.onLockToggleRequest = options.onLockToggleRequest ?? null;
    this.onBeforeModalOpen = options.onBeforeModalOpen ?? null;

    this.btnInventory = document.getElementById('btn-inventory');
    this.quickPocketStrip = document.getElementById('hud-quick-pockets');
    this.contextBar = document.getElementById('hud-vehicle-context');
    this.contextLabel = document.getElementById('hud-vehicle-context-label');
    this.btnCtxLock = document.getElementById('btn-ctx-lock');
    this.btnCtxEnter = document.getElementById('btn-ctx-enter');
    this.btnCtxTrunkDoor = document.getElementById('btn-ctx-trunk-door');
    this.btnCtxTrunkOpen = document.getElementById('btn-ctx-trunk-open');

    this.modal = document.getElementById('inventory-modal');
    this.btnClose = document.getElementById('btn-inventory-close');
    this.mainWeightEl = document.getElementById('inv-main-weight');
    this.mainListEl = document.getElementById('inv-main-list');
    this.modalPocketsEl = document.getElementById('inv-modal-pockets');
    this.inspectorEl = document.getElementById('inv-inspector');

    this.trunkPanel = document.getElementById('trunk-cargo-panel');
    this.trunkWeightEl = document.getElementById('inv-trunk-weight');
    this.trunkListEl = document.getElementById('inv-trunk-list');
    this.trunkLockedBox = document.getElementById('trunk-locked-notice');
    this.trunkLockedReasonEl = document.getElementById('trunk-locked-reason');

    this.toastEl = document.getElementById('hud-toast');

    this._selectedItem = null; // { container: 'main'|'pocket'|'trunk', instanceId, slotIndex }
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

    this._listen(window, 'keydown', e => {
      if (e.key === 'Escape' && this.modal && !this.modal.hidden) {
        this.setModalOpen(false);
      }
    });

    this._listen(this.btnCtxLock, 'click', async () => {
      if (this.onLockToggleRequest) {
        await this.onLockToggleRequest();
      }
    });

    this._listen(this.btnCtxEnter, 'click', () => {
      this.input?.requestInteract?.();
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

    // Physical enforcement: if trunk mode was open and player moves away / closes tailgate / locks / enters vehicle, auto-dismiss trunk access immediately!
    if (this.isModalOpen() && this._trunkModeActive && !trunkGate.ok) {
      this._trunkModeActive = false;
      this.showToast(`Porta-malas fechado: ${formatSecurityReason(trunkGate.reason)}`, 'warn');
      this.render();
    }

    const key = `${info.outsideVehicle}|${info.nearVehicle}|${info.nearDriverDoor}|${info.nearRearTrunk}|${info.tailgateOpen}|${info.locked}|${trunkGate.ok}`;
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

  _buildPocketSlotElement(slot, compact = false) {
    const wrap = document.createElement('div');
    wrap.className = `pocket-slot${slot.item ? ' occupied' : ''}${slot.locked ? ' locked' : ''}`;
    if (
      this._selectedItem?.container === 'pocket' &&
      this._selectedItem?.slotIndex === slot.index &&
      slot.item
    ) {
      wrap.classList.add('selected');
    }

    const bodyBtn = document.createElement('button');
    bodyBtn.type = 'button';
    bodyBtn.className = 'pocket-slot-body';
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
    }

    bodyBtn.addEventListener('click', async () => {
      if (!slot.item) return;
      if (compact) {
        if (slot.item.category === 'key') {
          await this.onLockToggleRequest?.();
          return;
        }
        const res = await this.session.useItem({
          source: 'pocket',
          instanceId: slot.item.instanceId,
          slotIndex: slot.index
        });
        if (!res.ok) {
          this.showToast(formatSecurityReason(res.reason), 'warn');
        } else {
          this.onUseEffect?.(res.usedItem, res.consumed);
          this.showToast(res.consumed ? `${slot.item.name} utilizado.` : `${slot.item.name} inspecionado.`, 'ok');
        }
      } else {
        this._selectedItem = {
          container: 'pocket',
          instanceId: slot.item.instanceId,
          slotIndex: slot.index
        };
        this.render();
      }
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

  _buildInventoryRow(item, container) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'inv-item-row';
    if (this._selectedItem?.container === container && this._selectedItem?.instanceId === item.instanceId) {
      btn.classList.add('active');
    }

    const glyph = document.createElement('span');
    glyph.className = 'inv-item-glyph';
    glyph.textContent = getItemGlyph(item);
    btn.appendChild(glyph);

    const info = document.createElement('div');
    info.className = 'inv-item-info';

    const title = document.createElement('div');
    title.className = 'inv-item-title';
    title.textContent = item.quantity > 1 ? `${item.name} ×${item.quantity}` : item.name;
    info.appendChild(title);

    const meta = document.createElement('div');
    meta.className = 'inv-item-meta';
    const totalW = (item.weightKg * (item.quantity || 1)).toFixed(2);
    meta.textContent = `${getCategoryLabel(item.category)} · ${totalW} kg`;
    info.appendChild(meta);

    btn.appendChild(info);

    btn.addEventListener('click', () => {
      this._selectedItem = {
        container,
        instanceId: item.instanceId,
        slotIndex: null
      };
      this.render();
    });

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

  _renderInspector(snap, trunkGate) {
    if (!this.inspectorEl) return;
    this.inspectorEl.replaceChildren();

    const found = this._findSelectedItem(snap);
    if (!found) {
      const empty = document.createElement('div');
      empty.className = 'inv-inspector-empty';
      empty.textContent = 'Selecione um item da mochila, bolso rápido ou porta-malas para inspecionar e transferir.';
      this.inspectorEl.appendChild(empty);
      return;
    }

    const { container, item, slot } = found;

    const head = document.createElement('div');
    head.className = 'inv-inspector-head';
    head.textContent = `${getItemGlyph(item)} ${item.name}`;
    this.inspectorEl.appendChild(head);

    const desc = document.createElement('p');
    desc.className = 'inv-inspector-desc';
    desc.textContent = item.description || '';
    this.inspectorEl.appendChild(desc);

    const stats = document.createElement('div');
    stats.className = 'inv-inspector-stats';
    stats.textContent = `Categoria: ${getCategoryLabel(item.category)} · Peso total: ${(item.weightKg * item.quantity).toFixed(2)} kg · Origem: ${
      container === 'main' ? 'Mochila' : container === 'pocket' ? `Bolso ${slot.index + 1}` : 'Porta-Malas'
    }`;
    this.inspectorEl.appendChild(stats);

    const actions = document.createElement('div');
    actions.className = 'inv-inspector-actions';

    if (container === 'main' || container === 'pocket') {
      const useBtn = document.createElement('button');
      useBtn.type = 'button';
      useBtn.className = 'settings-action-btn settings-action-primary';
      useBtn.textContent = item.category === 'key' ? 'Usar Chave (Trancar / Destrancar)' : 'Usar / Aplicar';
      useBtn.addEventListener('click', async () => {
        if (item.category === 'key') {
          await this.onLockToggleRequest?.();
          return;
        }
        const res = await this.session.useItem({
          source: container,
          instanceId: item.instanceId,
          slotIndex: slot?.index ?? null
        });
        if (!res.ok) {
          this.showToast(formatSecurityReason(res.reason), 'warn');
        } else {
          this.onUseEffect?.(res.usedItem, res.consumed);
          this.showToast(res.consumed ? `${item.name} consumido.` : `${item.name} ativado.`, 'ok');
          if (res.consumed && res.usedItem.quantity <= 1) this._selectedItem = null;
        }
      });
      actions.appendChild(useBtn);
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

  render() {
    const snap = this.session.snapshot;
    if (!snap) return;

    // 1. Always render quick pocket bar on foot
    if (this.quickPocketStrip) {
      this.quickPocketStrip.replaceChildren();
      for (const slot of snap.player.quickPockets.slots) {
        this.quickPocketStrip.appendChild(this._buildPocketSlotElement(slot, true));
      }
    }

    if (!this.isModalOpen()) return;

    const trunkGate = this.session.canOpenTrunkInventory(this._vehicleController, this._playerController);

    // 2. Main Inventory
    if (this.mainWeightEl) {
      this.mainWeightEl.textContent = `${snap.player.carriedWeightKg.toFixed(2)} / ${snap.player.maxWeightKg.toFixed(0)} kg · ${snap.player.mainInventory.items.length}/${snap.player.mainInventory.maxSlots}`;
    }
    if (this.mainListEl) {
      this.mainListEl.replaceChildren();
      for (const item of snap.player.mainInventory.items) {
        this.mainListEl.appendChild(this._buildInventoryRow(item, 'main'));
      }
      if (snap.player.mainInventory.items.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'inv-empty';
        empty.textContent = 'Mochila vazia.';
        this.mainListEl.appendChild(empty);
      }
    }

    // 3. Modal 5-slot Quick Pockets
    if (this.modalPocketsEl) {
      this.modalPocketsEl.replaceChildren();
      for (const slot of snap.player.quickPockets.slots) {
        this.modalPocketsEl.appendChild(this._buildPocketSlotElement(slot, false));
      }
    }

    // 4. Physical-Gated Vehicle Trunk Cargo
    if (this.trunkPanel && this.trunkLockedBox) {
      this.trunkPanel.hidden = !trunkGate.ok;
      this.trunkLockedBox.hidden = trunkGate.ok;
      if (trunkGate.ok) {
        if (this.trunkWeightEl) {
          this.trunkWeightEl.textContent = `${snap.vehicle.trunk.currentWeightKg.toFixed(2)} / ${snap.vehicle.trunk.maxWeightKg.toFixed(0)} kg · ${snap.vehicle.trunk.items.length}/${snap.vehicle.trunk.maxSlots}`;
        }
        if (this.trunkListEl) {
          this.trunkListEl.replaceChildren();
          for (const item of snap.vehicle.trunk.items) {
            this.trunkListEl.appendChild(this._buildInventoryRow(item, 'trunk'));
          }
          if (snap.vehicle.trunk.items.length === 0) {
            const empty = document.createElement('div');
            empty.className = 'inv-empty';
            empty.textContent = 'Porta-malas vazio.';
            this.trunkListEl.appendChild(empty);
          }
        }
      } else if (this.trunkLockedReasonEl) {
        this.trunkLockedReasonEl.textContent = formatSecurityReason(trunkGate.reason);
      }
    }

    // 5. Item Inspector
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
