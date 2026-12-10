import {
  DEFAULT_INTERIOR_CUSTOMIZATION,
  FLOOR_PRESETS,
  TRIM_PRESETS,
  WALL_FINISH_PRESETS,
  WALL_GRADIENT_PRESETS,
  normalizeCustomization
} from '../../world/interiors/shared/CustomizationPresets.js';

export class InteriorCustomizationUI {
  constructor(options = {}) {
    this.interiorRegistry = options.interiorRegistry ?? null;
    this.interiorLoader = options.interiorLoader ?? null;
    this.propertyDoorManager = options.propertyDoorManager ?? null;
    this.session = options.session ?? null;
    this.onToast = options.onToast ?? null;
    this.onBeforeOpen = options.onBeforeOpen ?? null;

    this.btnOpen = document.getElementById('btn-interior-customize');
    this.modal = document.getElementById('interior-custom-modal');
    this.btnClose = document.getElementById('btn-int-custom-close');
    this.titleEl = document.getElementById('int-custom-title');
    this.metaEl = document.getElementById('int-custom-meta');

    this.wallLabelEl = document.getElementById('int-wall-label');
    this.wallSwatchesEl = document.getElementById('int-wall-swatches');
    this.wallHexInput = document.getElementById('int-wall-hex');
    this.wallFinishesEl = document.getElementById('int-wall-finishes');

    this.accentLabelEl = document.getElementById('int-accent-label');
    this.accentSwatchesEl = document.getElementById('int-accent-swatches');
    this.accentHexInput = document.getElementById('int-accent-hex');
    this.wallGradientsEl = document.getElementById('int-wall-gradients');

    this.floorGroundEl = document.getElementById('int-floor-ground');
    this.floorUpperEl = document.getElementById('int-floor-upper');
    this.trimFinishesEl = document.getElementById('int-trim-finishes');

    this.guestNameInput = document.getElementById('int-guest-name');
    this.guestCanCustomCheck = document.getElementById('int-guest-can-custom');
    this.btnAddGuest = document.getElementById('btn-int-add-guest');
    this.guestsListEl = document.getElementById('int-guests-list');
    this.anchorsSummaryEl = document.getElementById('int-anchors-summary');

    this.btnReset = document.getElementById('btn-int-custom-reset');
    this.btnSave = document.getElementById('btn-int-custom-save');

    this._cleanups = [];
    this._bindEvents();
    this.updateAvailability();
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

  _getPlayerId() {
    return this.session?.playerId ?? 'player_kairo_01';
  }

  _getActiveProperty() {
    const active = this.interiorLoader?.getActiveInterior?.();
    if (!active) return null;
    return this.interiorRegistry?.getProperty?.(active.propertyId) ?? active.record ?? null;
  }

  isOpen() {
    return Boolean(this.modal && !this.modal.hidden);
  }

  _bindEvents() {
    this._isolate(this.btnOpen);
    this._isolate(this.modal);

    this._listen(this.btnOpen, 'click', () => {
      this.toggle();
    });

    this._listen(this.btnClose, 'click', () => {
      this.close();
    });

    this._listen(this.modal, 'click', e => {
      if (e.target === this.modal) {
        this.close();
      }
    });

    this._listen(this.wallHexInput, 'input', e => {
      this._applyCustomizationPatch({ wallColorHex: e.target.value });
    });

    this._listen(this.accentHexInput, 'input', e => {
      this._applyCustomizationPatch({ accentColorHex: e.target.value });
    });

    this._listen(this.btnAddGuest, 'click', async () => {
      await this._handleAddGuest();
    });

    this._listen(this.btnReset, 'click', async () => {
      await this._applyCustomizationPatch({ ...DEFAULT_INTERIOR_CUSTOMIZATION }, true);
      this.onToast?.('Padrão arquitetónico restaurado nesta vivenda.', 'ok');
    });

    this._listen(this.btnSave, 'click', () => {
      const prop = this._getActiveProperty();
      if (prop) {
        this.propertyDoorManager?.persistCustomizationLocally?.(prop.propertyId, prop.customization);
        this.session?.savePropertyCustomization?.({
          propertyId: prop.propertyId,
          customization: prop.customization
        });
      }
      this.close();
      this.onToast?.('Personalização da vivenda guardada.', 'ok');
    });
  }

  updateAvailability() {
    const prop = this._getActiveProperty();
    const canEdit = Boolean(prop && this.interiorRegistry?.canCustomize?.(prop.propertyId, this._getPlayerId()));
    if (this.btnOpen) {
      this.btnOpen.hidden = !canEdit;
      this.btnOpen.setAttribute('aria-expanded', String(this.isOpen() && canEdit));
    }
    if (!canEdit && this.isOpen()) {
      this.close();
    }
    return canEdit;
  }

  open() {
    const prop = this._getActiveProperty();
    if (!prop) {
      this.onToast?.('Entre numa vivenda equipada para personalizar o interior.', 'warn');
      return false;
    }
    if (!this.interiorRegistry?.canCustomize?.(prop.propertyId, this._getPlayerId())) {
      this.onToast?.('Sem permissão para personalizar esta propriedade.', 'warn');
      return false;
    }
    this.onBeforeOpen?.();
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    if (this.modal) this.modal.hidden = false;
    if (this.btnOpen) this.btnOpen.setAttribute('aria-expanded', 'true');
    this.render();
    return true;
  }

  close() {
    if (this.modal) this.modal.hidden = true;
    if (this.btnOpen) this.btnOpen.setAttribute('aria-expanded', 'false');
  }

  toggle() {
    if (this.isOpen()) {
      this.close();
      return false;
    }
    return this.open();
  }

  async _applyCustomizationPatch(patch, syncServer = true) {
    const prop = this._getActiveProperty();
    if (!prop || !this.interiorRegistry) return false;
    const playerId = this._getPlayerId();
    const res = this.interiorRegistry.setCustomization(prop.propertyId, playerId, patch);
    if (!res.ok) {
      this.onToast?.('Apenas o proprietário ou convidado autorizado pode personalizar.', 'warn');
      return false;
    }
    this.interiorLoader?.applyLiveCustomization?.(prop.propertyId, res.customization);
    this.propertyDoorManager?.persistCustomizationLocally?.(prop.propertyId, res.customization);
    this.render();
    if (syncServer && this.session?.savePropertyCustomization) {
      this.session.savePropertyCustomization({
        propertyId: prop.propertyId,
        customization: res.customization
      });
    }
    return true;
  }

  async _handleAddGuest() {
    const prop = this._getActiveProperty();
    if (!prop || !this.interiorRegistry) return;
    const rawName = (this.guestNameInput?.value ?? '').trim();
    if (!rawName) {
      this.onToast?.('Indique o nome ou identificador do convidado.', 'warn');
      return;
    }
    const guestId = rawName.toLowerCase().replace(/[^a-z0-9_]+/g, '_').replace(/^_+|_+$/g, '') || 'guest_01';
    const permissions = ['enter', 'door_toggle'];
    if (this.guestCanCustomCheck?.checked) permissions.push('customize');

    const res = this.interiorRegistry.addGuest(prop.propertyId, this._getPlayerId(), guestId, {
      name: rawName,
      permissions
    });
    if (!res.ok) {
      this.onToast?.('Apenas o proprietário pode gerir permissões de acesso.', 'warn');
      return;
    }

    if (this.guestNameInput) this.guestNameInput.value = '';
    if (this.guestCanCustomCheck) this.guestCanCustomCheck.checked = false;
    this.render();

    await this.session?.updatePropertyPermissions?.({
      propertyId: prop.propertyId,
      action: 'add',
      guestId,
      guestName: rawName,
      permissions
    });
    this.onToast?.(`Acesso concedido a ${rawName} para ${prop.propertyId}.`, 'ok');
  }

  async _handleRemoveGuest(guestId) {
    const prop = this._getActiveProperty();
    if (!prop || !this.interiorRegistry) return;
    const res = this.interiorRegistry.removeGuest(prop.propertyId, this._getPlayerId(), guestId);
    if (!res.ok) {
      this.onToast?.('Apenas o proprietário pode revogar permissões.', 'warn');
      return;
    }
    this.render();
    await this.session?.updatePropertyPermissions?.({
      propertyId: prop.propertyId,
      action: 'remove',
      guestId
    });
    this.onToast?.('Permissão de convidado removida.', 'ok');
  }

  _renderSwatches(container, items, activeHex, onPick) {
    if (!container) return;
    container.replaceChildren();
    const normActive = String(activeHex || '').toLowerCase();
    for (const item of items) {
      const hex = (item.hex ?? item.accentHex ?? '#ffffff').toLowerCase();
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `int-swatch-btn${normActive === hex ? ' active' : ''}`;
      btn.style.background = hex;
      btn.title = item.label;
      btn.setAttribute('aria-label', item.label);
      btn.addEventListener('click', () => onPick(item));
      container.appendChild(btn);
    }
  }

  _renderPresetButtons(container, presets, activeId, onPick) {
    if (!container) return;
    container.replaceChildren();
    for (const preset of presets) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `int-preset-btn${preset.id === activeId ? ' active' : ''}`;
      btn.dataset.presetId = preset.id;
      const swatch = document.createElement('span');
      swatch.className = 'int-preset-dot';
      swatch.style.background = preset.hex ?? preset.accentHex ?? '#d4d4d8';
      const label = document.createElement('span');
      label.textContent = preset.label;
      btn.append(swatch, label);
      btn.addEventListener('click', () => onPick(preset));
      container.appendChild(btn);
    }
  }

  render() {
    if (!this.modal || this.modal.hidden) return;
    const prop = this._getActiveProperty();
    const active = this.interiorLoader?.getActiveInterior?.();
    if (!prop) return;

    const custom = normalizeCustomization(prop.customization ?? DEFAULT_INTERIOR_CUSTOMIZATION);
    if (this.titleEl) {
      this.titleEl.textContent = `Personalização Interior · ${prop.propertyId} (Casa ${prop.houseNumber})`;
    }
    if (this.metaEl) {
      this.metaEl.textContent = `Proprietário: ${prop.ownerName} · Lote ${prop.lotId} · Alterações aplicadas em tempo real`;
    }

    const wallPreset = WALL_FINISH_PRESETS.find(p => p.id === custom.wallFinishId);
    const gradPreset = WALL_GRADIENT_PRESETS.find(p => p.id === custom.wallGradientId);
    if (this.wallLabelEl) this.wallLabelEl.textContent = wallPreset?.label ?? custom.wallColorHex;
    if (this.accentLabelEl) this.accentLabelEl.textContent = gradPreset?.label ?? custom.accentColorHex;
    if (this.wallHexInput) this.wallHexInput.value = custom.wallColorHex;
    if (this.accentHexInput) this.accentHexInput.value = custom.accentColorHex;

    this._renderSwatches(this.wallSwatchesEl, WALL_FINISH_PRESETS, custom.wallColorHex, p => {
      this._applyCustomizationPatch({ wallFinishId: p.id, wallColorHex: p.hex });
    });
    this._renderPresetButtons(this.wallFinishesEl, WALL_FINISH_PRESETS, custom.wallFinishId, p => {
      this._applyCustomizationPatch({ wallFinishId: p.id, wallColorHex: p.hex });
    });

    this._renderSwatches(this.accentSwatchesEl, WALL_GRADIENT_PRESETS, custom.accentColorHex, p => {
      this._applyCustomizationPatch({ wallGradientId: p.id, accentColorHex: p.accentHex });
    });
    this._renderPresetButtons(this.wallGradientsEl, WALL_GRADIENT_PRESETS, custom.wallGradientId, p => {
      this._applyCustomizationPatch({ wallGradientId: p.id, accentColorHex: p.accentHex });
    });

    this._renderPresetButtons(this.floorGroundEl, FLOOR_PRESETS, custom.floorGroundId, p => {
      this._applyCustomizationPatch({ floorGroundId: p.id });
    });
    this._renderPresetButtons(this.floorUpperEl, FLOOR_PRESETS, custom.floorUpperId, p => {
      this._applyCustomizationPatch({ floorUpperId: p.id });
    });
    this._renderPresetButtons(this.trimFinishesEl, TRIM_PRESETS, custom.trimFinishId, p => {
      this._applyCustomizationPatch({ trimFinishId: p.id });
    });

    if (this.guestsListEl) {
      this.guestsListEl.replaceChildren();
      const guests = prop.guests ?? [];
      if (!guests.length) {
        const empty = document.createElement('div');
        empty.className = 'int-guest-empty';
        empty.textContent = 'Nenhum convidado autorizado. Apenas o proprietário possui chave.';
        this.guestsListEl.appendChild(empty);
      } else {
        const isOwner = prop.ownerId === this._getPlayerId();
        for (const g of guests) {
          const row = document.createElement('div');
          row.className = 'int-guest-row';
          const info = document.createElement('div');
          info.className = 'int-guest-info';
          const nameEl = document.createElement('strong');
          nameEl.textContent = g.name || g.id;
          const permEl = document.createElement('span');
          permEl.textContent = g.permissions?.includes('customize')
            ? 'Entrar · Portas · Personalizar'
            : 'Entrar · Abrir Portas';
          info.append(nameEl, permEl);
          row.appendChild(info);

          if (isOwner) {
            const rmBtn = document.createElement('button');
            rmBtn.type = 'button';
            rmBtn.className = 'hud-ctx-btn hud-qib-danger';
            rmBtn.textContent = 'Revogar';
            rmBtn.addEventListener('click', () => this._handleRemoveGuest(g.id));
            row.appendChild(rmBtn);
          }
          this.guestsListEl.appendChild(row);
        }
      }
    }

    if (this.anchorsSummaryEl) {
      const slots = active?.furnitureSystem?.getAll?.() ?? prop.furnitureSlots ?? [];
      const roomCount = active?.rooms?.length ?? 18;
      this.anchorsSummaryEl.innerHTML =
        `<div><strong>Divisões construídas:</strong> ${roomCount} compartimentos (2 pisos)</div>` +
        `<div><strong>Âncoras preparadas:</strong> ${slots.length} zonas modulares para mobília futura</div>` +
        `<div><strong>Estado atual:</strong> Estrutura de luxo pronta (sem mobília solta)</div>`;
    }
  }

  dispose() {
    for (let i = 0; i < this._cleanups.length; i++) {
      this._cleanups[i]();
    }
    this._cleanups.length = 0;
  }
}
