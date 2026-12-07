import { CAMERA_MODES } from '../camera/PlayerCamera.js';
import { WorldMapRenderer } from './WorldMapRenderer.js';
import { URBAN_FACILITIES } from '../../world/talatona-vila-nobre/planning/UrbanLayout.js';

const RING_CIRCUMFERENCE = 2 * Math.PI * 17; // 106.814

export class GameHUD {
  constructor(inputManager, options = {}) {
    this.input = inputManager;
    this.onCameraToggle = options.onCameraToggle ?? null;
    this.onDebugToggle = options.onDebugToggle ?? null;
    this.onPointerLock = options.onPointerLock ?? null;
    this.onScaleGridToggle = options.onScaleGridToggle ?? null;
    this.onCameraDistanceChange = options.onCameraDistanceChange ?? null;
    this.onCameraSensitivityChange = options.onCameraSensitivityChange ?? null;
    this.onDrawerOpen = options.onDrawerOpen ?? null;

    this.joystickBase = document.getElementById('hud-joystick');
    this.joystickThumb = document.getElementById('hud-joystick-thumb');
    this.btnJump = document.getElementById('btn-jump');
    this.btnSprint = document.getElementById('btn-sprint');
    this.btnCamera = document.getElementById('btn-camera');
    this.btnDebug = document.getElementById('btn-debug');
    this.btnScaleGrid = document.getElementById('btn-scale-grid');
    this.btnCharacter = document.getElementById('btn-character');
    this.btnCharacterClose = document.getElementById('btn-character-close');
    this.charDrawer = document.getElementById('hud-character-drawer');
    this.charActiveMeta = document.getElementById('char-active-meta');
    this.charGenderList = document.getElementById('char-gender-list');
    this.charSkinLabel = document.getElementById('char-skin-label');
    this.charSkinSwatches = document.getElementById('char-skin-swatches');
    this.charHairColorLabel = document.getElementById('char-haircolor-label');
    this.charHairColorSwatches = document.getElementById('char-haircolor-swatches');
    this.charHairStyleLabel = document.getElementById('char-hairstyle-label');
    this.charHairCategories = document.getElementById('char-hair-categories');
    this.charHairStyles = document.getElementById('char-hair-styles');

    // Settings drawer elements
    this.btnSettings = document.getElementById('btn-settings');
    this.btnSettingsClose = document.getElementById('btn-settings-close');
    this.settingsDrawer = document.getElementById('hud-settings-drawer');
    this.settingsTabs = document.getElementById('settings-tabs');
    this.settingsTelemetry = document.getElementById('settings-telemetry');
    this.settingsVitalsSummary = document.getElementById('settings-vitals-summary');
    this.settingsCharSummary = document.getElementById('settings-char-summary');
    this.settingsCamModeLabel = document.getElementById('settings-cam-mode-label');
    this.btnSettingsCamera = document.getElementById('btn-settings-camera');
    this.rangeCamDistance = document.getElementById('range-cam-distance');
    this.rangeCamDistanceVal = document.getElementById('range-cam-distance-val');
    this.rangeCamSensitivity = document.getElementById('range-cam-sensitivity');
    this.rangeCamSensitivityVal = document.getElementById('range-cam-sensitivity-val');
    this.btnOpenMap = document.getElementById('btn-open-map');
    this.btnOpenStudio = document.getElementById('btn-open-studio');

    // Minimap & Vitals elements
    this.btnMinimap = document.getElementById('btn-minimap');
    this.minimapCanvas = document.getElementById('hud-minimap');
    this.minimapCtx = this.minimapCanvas?.getContext?.('2d') ?? null;
    this.minimapCoords = document.getElementById('hud-minimap-coords');

    this._vitalRefs = {};
    for (const key of ['health', 'hunger', 'stamina', 'stress', 'intoxication']) {
      const card = document.querySelector(`.vital-ring-card[data-vital="${key}"]`);
      if (card) {
        this._vitalRefs[key] = {
          card,
          ring: card.querySelector('.vital-progress'),
          valueEl: card.querySelector('.vital-value')
        };
      }
    }

    // World Map Modal elements
    this.mapModal = document.getElementById('world-map-modal');
    this.mapCanvas = document.getElementById('world-map-canvas');
    this.mapCtx = this.mapCanvas?.getContext?.('2d') ?? null;
    this.mapCoords = document.getElementById('world-map-coords');
    this.mapDirectory = document.getElementById('world-map-directory');
    this.mapCount = document.getElementById('world-map-count');
    this.btnMapClose = document.getElementById('btn-map-close');
    this.btnMapZoomIn = document.getElementById('btn-map-zoom-in');
    this.btnMapZoomOut = document.getElementById('btn-map-zoom-out');
    this.btnMapCenter = document.getElementById('btn-map-center');
    this.btnMapReset = document.getElementById('btn-map-reset');

    this.customization = null;
    this._selectedHairCategory = 'Todos';
    this._unsubCustom = null;

    this.btnPointerLock = document.getElementById('btn-pointer-lock');
    this.cameraLabel = document.getElementById('hud-camera-label');

    this._joyPointerId = null;
    this._joyCenter = [0, 0];
    this._joyMaxRadius = 42;
    this._cleanups = [];

    // Cached state to skip redundant DOM writes
    this._lastVitals = {};
    this._lastMinimapAt = 0;
    this._lastDiagAt = 0;
    this._lastFoot = [0, 0, 0];
    this._lastYaw = 0;
    this._mapView = { centerX: 0, centerZ: 0, zoom: 1.0 };
    this._selectedFacilityId = null;
    this._mapDragPointerId = null;
    this._mapLastPtr = [0, 0];

    this._bindJoystick();
    this._bindButtons();
    this._bindSettings();
    this._bindWorldMap();
  }

  _listen(el, type, fn, opts) {
    if (!el) return;
    el.addEventListener(type, fn, opts);
    this._cleanups.push(() => el.removeEventListener(type, fn, opts));
  }

  _isolateEvents(el) {
    if (!el) return;
    for (const evt of ['pointerdown', 'mousedown', 'touchstart', 'wheel']) {
      this._listen(el, evt, e => e.stopPropagation());
    }
  }

  _setCharacterDrawerOpen(open) {
    if (!this.charDrawer) return;
    this.charDrawer.hidden = !open;
    this.btnCharacter?.classList.toggle('active', open);
    this.btnCharacter?.setAttribute('aria-expanded', String(open));
    if (open) {
      this._setSettingsDrawerOpen(false);
      this.onDrawerOpen?.();
    }
  }

  _setSettingsDrawerOpen(open) {
    if (!this.settingsDrawer) return;
    this.settingsDrawer.hidden = !open;
    this.btnSettings?.classList.toggle('active', open);
    this.btnSettings?.setAttribute('aria-expanded', String(open));
    if (open) {
      this._setCharacterDrawerOpen(false);
      this.onDrawerOpen?.();
    }
  }

  closeDrawers() {
    this._setCharacterDrawerOpen(false);
    this._setSettingsDrawerOpen(false);
    if (this.mapModal && !this.mapModal.hidden) {
      this.mapModal.hidden = true;
    }
  }

  toggleWorldMap(force) {
    if (!this.mapModal) return false;
    const open = typeof force === 'boolean' ? force : this.mapModal.hidden;
    this.mapModal.hidden = !open;
    if (open) {
      this._setCharacterDrawerOpen(false);
      this._setSettingsDrawerOpen(false);
      this.onDrawerOpen?.();
      this._drawFullMapNow();
    }
    return open;
  }

  _bindJoystick() {
    const base = this.joystickBase;
    const thumb = this.joystickThumb;
    if (!base || !thumb) return;

    const updateStick = (clientX, clientY) => {
      const dx = clientX - this._joyCenter[0];
      const dy = clientY - this._joyCenter[1];
      const dist = Math.hypot(dx, dy);
      const maxR = this._joyMaxRadius;
      const clamped = Math.min(dist, maxR);
      const nx = dist > 1e-4 ? dx / dist : 0;
      const ny = dist > 1e-4 ? dy / dist : 0;
      const px = nx * clamped;
      const py = ny * clamped;
      thumb.style.transform = `translate3d(${px}px, ${py}px, 0)`;

      const deadzone = 0.12;
      const normMag = clamped / maxR;
      if (normMag < deadzone) {
        this.input.setVirtualMove(0, 0);
      } else {
        const scaled = (normMag - deadzone) / (1 - deadzone);
        this.input.setVirtualMove(nx * scaled, -ny * scaled);
      }
    };

    const resetStick = () => {
      this._joyPointerId = null;
      base.classList.remove('active');
      thumb.style.transform = 'translate3d(0px, 0px, 0)';
      this.input.setVirtualMove(0, 0);
    };

    this._listen(base, 'pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      if (this._joyPointerId !== null) return;
      const rect = base.getBoundingClientRect();
      this._joyCenter[0] = rect.left + rect.width * 0.5;
      this._joyCenter[1] = rect.top + rect.height * 0.5;
      this._joyMaxRadius = Math.max(28, rect.width * 0.36);
      this._joyPointerId = e.pointerId;
      base.classList.add('active');
      base.setPointerCapture?.(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });

    this._listen(window, 'pointermove', e => {
      if (e.pointerId !== this._joyPointerId) return;
      updateStick(e.clientX, e.clientY);
    });

    this._listen(window, 'pointerup', e => {
      if (e.pointerId === this._joyPointerId) resetStick();
    });

    this._listen(window, 'pointercancel', e => {
      if (e.pointerId === this._joyPointerId) resetStick();
    });
  }

  _bindButtons() {
    if (this.btnJump) {
      this._listen(this.btnJump, 'pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        this.btnJump.classList.add('pressed');
        this.input.setVirtualJump(true);
      });
      const releaseJump = e => {
        e?.stopPropagation?.();
        this.btnJump.classList.remove('pressed');
        this.input.setVirtualJump(false);
      };
      this._listen(this.btnJump, 'pointerup', releaseJump);
      this._listen(this.btnJump, 'pointercancel', releaseJump);
      this._listen(this.btnJump, 'pointerleave', releaseJump);
    }

    if (this.btnSprint) {
      this._listen(this.btnSprint, 'pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        const active = this.input.toggleVirtualSprint();
        this.btnSprint.classList.toggle('active', active);
        this.btnSprint.setAttribute('aria-pressed', String(active));
      });
    }

    if (this.btnCamera) {
      this._listen(this.btnCamera, 'pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        this.input.requestCameraToggle();
        this.onCameraToggle?.();
      });
    }

    if (this.btnCharacter && this.charDrawer) {
      this._listen(this.btnCharacter, 'pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        this._setCharacterDrawerOpen(this.charDrawer.hidden);
      });

      if (this.btnCharacterClose) {
        this._listen(this.btnCharacterClose, 'pointerdown', e => {
          e.preventDefault();
          e.stopPropagation();
          this._setCharacterDrawerOpen(false);
        });
      }

      this._isolateEvents(this.charDrawer);
    }

    if (this.btnMinimap) {
      this._listen(this.btnMinimap, 'pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        this.toggleWorldMap(true);
      });
    }
  }

  _bindSettings() {
    if (this.btnSettings && this.settingsDrawer) {
      this._listen(this.btnSettings, 'pointerdown', e => {
        e.preventDefault();
        e.stopPropagation();
        this._setSettingsDrawerOpen(this.settingsDrawer.hidden);
      });
      if (this.btnSettingsClose) {
        this._listen(this.btnSettingsClose, 'pointerdown', e => {
          e.preventDefault();
          e.stopPropagation();
          this._setSettingsDrawerOpen(false);
        });
      }
      this._isolateEvents(this.settingsDrawer);
    }

    if (this.settingsTabs && this.settingsDrawer) {
      const tabs = this.settingsTabs.querySelectorAll('[data-settings-tab]');
      const panels = this.settingsDrawer.querySelectorAll('[data-settings-panel]');
      tabs.forEach(tab => {
        this._listen(tab, 'click', () => {
          const target = tab.getAttribute('data-settings-tab');
          tabs.forEach(t => {
            const active = t === tab;
            t.classList.toggle('active', active);
            t.setAttribute('aria-selected', String(active));
          });
          panels.forEach(p => {
            const match = p.getAttribute('data-settings-panel') === target;
            p.hidden = !match;
            p.classList.toggle('active', match);
          });
        });
      });
    }

    if (this.btnPointerLock) {
      this._listen(this.btnPointerLock, 'click', () => {
        this.input.requestPointerLock();
        this.onPointerLock?.();
      });
    }

    if (this.btnDebug) {
      this._listen(this.btnDebug, 'click', () => {
        this.input.requestDebugToggle();
        this.onDebugToggle?.();
      });
    }

    if (this.btnScaleGrid) {
      this._listen(this.btnScaleGrid, 'click', () => {
        this.onScaleGridToggle?.();
      });
    }

    if (this.btnOpenMap) {
      this._listen(this.btnOpenMap, 'click', () => {
        this.toggleWorldMap(true);
      });
    }

    if (this.btnOpenStudio) {
      this._listen(this.btnOpenStudio, 'click', () => {
        this._setCharacterDrawerOpen(true);
      });
    }

    if (this.btnSettingsCamera) {
      this._listen(this.btnSettingsCamera, 'click', () => {
        this.input.requestCameraToggle();
        this.onCameraToggle?.();
      });
    }

    if (this.rangeCamDistance) {
      this._listen(this.rangeCamDistance, 'input', () => {
        const val = Number(this.rangeCamDistance.value);
        if (this.rangeCamDistanceVal) {
          this.rangeCamDistanceVal.textContent = `${val.toFixed(1)} m`;
        }
        this.onCameraDistanceChange?.(val);
      });
    }

    if (this.rangeCamSensitivity) {
      this._listen(this.rangeCamSensitivity, 'input', () => {
        const mult = Number(this.rangeCamSensitivity.value);
        if (this.rangeCamSensitivityVal) {
          this.rangeCamSensitivityVal.textContent = `${mult.toFixed(2)}×`;
        }
        this.onCameraSensitivityChange?.(mult);
      });
    }
  }

  _bindWorldMap() {
    if (!this.mapModal) return;
    this._isolateEvents(this.mapModal);

    if (this.btnMapClose) {
      this._listen(this.btnMapClose, 'click', () => this.toggleWorldMap(false));
    }

    this._listen(this.mapModal, 'click', e => {
      if (e.target === this.mapModal) this.toggleWorldMap(false);
    });

    this._listen(window, 'keydown', e => {
      if (e.key === 'Escape' && !this.mapModal.hidden) {
        this.toggleWorldMap(false);
      }
    });

    if (this.btnMapZoomIn) {
      this._listen(this.btnMapZoomIn, 'click', () => {
        this._mapView.zoom = Math.min(4.5, this._mapView.zoom * 1.25);
        this._drawFullMapNow();
      });
    }

    if (this.btnMapZoomOut) {
      this._listen(this.btnMapZoomOut, 'click', () => {
        this._mapView.zoom = Math.max(0.8, this._mapView.zoom / 1.25);
        this._drawFullMapNow();
      });
    }

    if (this.btnMapCenter) {
      this._listen(this.btnMapCenter, 'click', () => {
        this._mapView.centerX = this._lastFoot[0];
        this._mapView.centerZ = this._lastFoot[2];
        if (this._mapView.zoom < 1.8) this._mapView.zoom = 2.0;
        this._drawFullMapNow();
      });
    }

    if (this.btnMapReset) {
      this._listen(this.btnMapReset, 'click', () => {
        this._mapView = { centerX: 0, centerZ: 0, zoom: 1.0 };
        this._selectedFacilityId = null;
        this._refreshMapDirectorySelection();
        this._drawFullMapNow();
      });
    }

    if (this.mapCanvas) {
      this._listen(this.mapCanvas, 'wheel', e => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
        this._mapView.zoom = Math.max(0.8, Math.min(4.5, this._mapView.zoom * factor));
        this._drawFullMapNow();
      }, { passive: false });

      this._listen(this.mapCanvas, 'pointerdown', e => {
        this._mapDragPointerId = e.pointerId;
        this._mapLastPtr[0] = e.clientX;
        this._mapLastPtr[1] = e.clientY;
        this.mapCanvas.setPointerCapture?.(e.pointerId);
      });

      this._listen(window, 'pointermove', e => {
        if (e.pointerId !== this._mapDragPointerId) return;
        const dx = e.clientX - this._mapLastPtr[0];
        const dy = e.clientY - this._mapLastPtr[1];
        this._mapLastPtr[0] = e.clientX;
        this._mapLastPtr[1] = e.clientY;
        const metersPerPx = 3640 / (Math.max(300, this.mapCanvas.width) * this._mapView.zoom);
        this._mapView.centerX -= dx * metersPerPx;
        this._mapView.centerZ -= dy * metersPerPx;
        this._drawFullMapNow();
      });

      this._listen(window, 'pointerup', e => {
        if (e.pointerId === this._mapDragPointerId) this._mapDragPointerId = null;
      });
    }

    this._populateMapDirectory();
  }

  _populateMapDirectory() {
    if (!this.mapDirectory) return;
    if (this.mapCount) this.mapCount.textContent = String(URBAN_FACILITIES.length);
    this.mapDirectory.innerHTML = '';
    for (const f of URBAN_FACILITIES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'map-dir-item';
      btn.dataset.facilityId = f.id;
      btn.innerHTML = `
        <div class="map-dir-name">${f.name}</div>
        <div class="map-dir-meta">${f.zone} · X ${Math.round(f.position.x)}, Z ${Math.round(f.position.z)}</div>
      `;
      btn.addEventListener('click', () => {
        this._selectedFacilityId = f.id;
        this._mapView.centerX = f.position.x;
        this._mapView.centerZ = f.position.z;
        this._mapView.zoom = Math.max(2.0, this._mapView.zoom);
        this._refreshMapDirectorySelection();
        this._drawFullMapNow();
      });
      this.mapDirectory.appendChild(btn);
    }
  }

  _refreshMapDirectorySelection() {
    if (!this.mapDirectory) return;
    const items = this.mapDirectory.querySelectorAll('.map-dir-item');
    items.forEach(el => {
      el.classList.toggle('active', el.dataset.facilityId === this._selectedFacilityId);
    });
  }

  _drawFullMapNow() {
    if (!this.mapCtx || !this.mapCanvas) return;
    const rect = this.mapCanvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || this.mapCanvas.width));
    const h = Math.max(240, Math.round(rect.height || this.mapCanvas.height));
    if (this.mapCanvas.width !== w || this.mapCanvas.height !== h) {
      this.mapCanvas.width = w;
      this.mapCanvas.height = h;
    }
    WorldMapRenderer.drawFullMap(
      this.mapCtx,
      w,
      h,
      this._lastFoot[0],
      this._lastFoot[2],
      this._lastYaw,
      this._mapView,
      { selectedFacilityId: this._selectedFacilityId }
    );
    if (this.mapCoords) {
      this.mapCoords.textContent = `Jogador: X ${this._lastFoot[0].toFixed(1)} m, Z ${this._lastFoot[2].toFixed(1)} m`;
    }
  }

  setCustomization(customization) {
    this._unsubCustom?.();
    this.customization = customization ?? null;
    if (!this.customization) return;
    this._renderCustomizationStudio();
    this._unsubCustom = this.customization.onChange(() => {
      this._renderCustomizationStudio();
    });
  }

  _renderCustomizationStudio() {
    if (!this.customization) return;
    const catalog = this.customization.getCatalog();
    const state = this.customization.getState();

    if (this.charActiveMeta) {
      const activeGender = catalog.genders.find(g => g.id === state.gender);
      const heightText = activeGender ? `${activeGender.heightMeters.toFixed(2).replace('.', ',')} m` : '1,78 m';
      this.charActiveMeta.textContent = `${state.name} · ${heightText} · ${state.triangles.toLocaleString('pt-PT')} tris`;
    }

    if (this.settingsCharSummary) {
      const activeSkin = catalog.skinTones.find(s => s.id === state.skinTone);
      const activeColor = catalog.hairColors.find(c => c.id === state.hairColor);
      const styles = catalog.getHairStylesForGender(state.gender);
      const activeStyle = styles.find(s => s.id === state.hairStyle);
      this.settingsCharSummary.innerHTML =
        `<div><strong>Personagem:</strong> ${state.name} (${state.gender === 'female' ? 'Feminino' : 'Masculino'})</div>` +
        `<div><strong>Pele:</strong> ${activeSkin?.label ?? state.skinTone}</div>` +
        `<div><strong>Cabelo:</strong> ${activeStyle?.label ?? state.hairStyle} · ${activeColor?.label ?? state.hairColor}</div>`;
    }

    if (this.charGenderList) {
      this.charGenderList.innerHTML = '';
      for (const g of catalog.genders) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `char-gender-btn${state.gender === g.id ? ' active' : ''}`;
        btn.textContent = g.label;
        btn.setAttribute('aria-checked', String(state.gender === g.id));
        btn.addEventListener('click', () => {
          this._selectedHairCategory = 'Todos';
          this.customization.setGender(g.id);
        });
        this.charGenderList.appendChild(btn);
      }
    }

    if (this.charSkinSwatches) {
      const activeSkin = catalog.skinTones.find(s => s.id === state.skinTone);
      if (this.charSkinLabel) this.charSkinLabel.textContent = activeSkin?.label ?? '';
      this.charSkinSwatches.innerHTML = '';
      for (const tone of catalog.skinTones) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `char-swatch${state.skinTone === tone.id ? ' active' : ''}`;
        btn.style.background = tone.swatchHex;
        btn.title = tone.label;
        btn.setAttribute('aria-label', tone.label);
        btn.addEventListener('click', () => this.customization.setSkinTone(tone.id));
        this.charSkinSwatches.appendChild(btn);
      }
    }

    if (this.charHairColorSwatches) {
      const activeColor = catalog.hairColors.find(c => c.id === state.hairColor);
      if (this.charHairColorLabel) this.charHairColorLabel.textContent = activeColor?.label ?? '';
      this.charHairColorSwatches.innerHTML = '';
      for (const col of catalog.hairColors) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `char-swatch${state.hairColor === col.id ? ' active' : ''}`;
        btn.style.background = col.swatchHex;
        btn.title = col.label;
        btn.setAttribute('aria-label', col.label);
        btn.addEventListener('click', () => this.customization.setHairColor(col.id));
        this.charHairColorSwatches.appendChild(btn);
      }
    }

    const rawCategories = catalog.hairCategoriesByGender[state.gender] ?? [];
    const categories = ['Todos', ...rawCategories];
    if (!categories.includes(this._selectedHairCategory)) {
      this._selectedHairCategory = 'Todos';
    }

    if (this.charHairCategories) {
      this.charHairCategories.innerHTML = '';
      for (const cat of categories) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `char-cat-btn${this._selectedHairCategory === cat ? ' active' : ''}`;
        btn.textContent = cat;
        btn.addEventListener('click', () => {
          this._selectedHairCategory = cat;
          this._renderCustomizationStudio();
        });
        this.charHairCategories.appendChild(btn);
      }
    }

    if (this.charHairStyles) {
      const styles = catalog.getHairStylesForGender(state.gender);
      const activeStyle = styles.find(s => s.id === state.hairStyle);
      if (this.charHairStyleLabel) this.charHairStyleLabel.textContent = activeStyle?.label ?? '';
      const filtered = this._selectedHairCategory === 'Todos'
        ? styles
        : styles.filter(s => s.category === this._selectedHairCategory);

      this.charHairStyles.innerHTML = '';
      for (const st of filtered) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `char-style-btn${state.hairStyle === st.id ? ' active' : ''}`;
        btn.textContent = st.label;
        btn.title = st.label;
        btn.addEventListener('click', () => this.customization.setHairStyle(st.id));
        this.charHairStyles.appendChild(btn);
      }
    }
  }

  _updateVitalRings(snap) {
    if (!snap) return;
    const keys = ['health', 'hunger', 'stamina', 'stress', 'intoxication'];
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const val = Math.max(0, Math.min(100, Math.round(snap[k] ?? 0)));
      if (this._lastVitals[k] === val && k !== 'intoxication') continue;
      this._lastVitals[k] = val;

      const ref = this._vitalRefs[k];
      if (!ref) continue;
      const offset = RING_CIRCUMFERENCE * (1 - val / 100);
      if (ref.ring) ref.ring.style.strokeDashoffset = offset.toFixed(2);
      if (ref.valueEl) ref.valueEl.textContent = String(val);

      if (k === 'health' || k === 'stamina') {
        ref.card.classList.toggle('warning', val <= 20);
      }
      if (k === 'intoxication') {
        ref.card.title = `Intoxicação: ${val}% (${snap.intoxicationTier} · Álcool ${snap.alcoholLevel}% · Substâncias ${snap.narcoticLevel}%)`;
      } else if (k === 'health') {
        ref.card.title = `Saúde: ${val}%`;
      } else if (k === 'hunger') {
        ref.card.title = `Fome / Nutrição: ${val}%`;
      } else if (k === 'stamina') {
        ref.card.title = `Energia / Stamina: ${val}%${snap.sprintLocked ? ' (Fadiga)' : ''}`;
      } else if (k === 'stress') {
        ref.card.title = `Stress: ${val}%`;
      }
    }

    if (this.settingsVitalsSummary && !this.settingsDrawer?.hidden) {
      this.settingsVitalsSummary.innerHTML =
        `<div><strong>Estado:</strong> Saúde ${snap.health}% · Fome ${snap.hunger}% · Energia ${snap.stamina}%</div>` +
        `<div><strong>Stress / Intox.:</strong> Stress ${snap.stress}% · Intoxicação ${snap.intoxication}% (${snap.intoxicationTier})</div>`;
    }
  }

  updateLiveHUD({ controller, playerState, engine, scene, physicsDebug } = {}) {
    if (controller) {
      const foot = controller.getVisualFootPosition?.() ?? controller.getFootPosition?.() ?? [0, 0, 0];
      this._lastFoot[0] = foot[0];
      this._lastFoot[1] = foot[1];
      this._lastFoot[2] = foot[2];
      this._lastYaw = controller.facingYaw ?? 0;
    }

    if (playerState) {
      this._updateVitalRings(playerState.getSnapshot());
    }

    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this._lastMinimapAt >= 75) {
      this._lastMinimapAt = now;
      if (this.minimapCtx && this.minimapCanvas) {
        WorldMapRenderer.drawMinimap(
          this.minimapCtx,
          this.minimapCanvas.width,
          this._lastFoot[0],
          this._lastFoot[2],
          this._lastYaw
        );
      }
      if (this.minimapCoords) {
        this.minimapCoords.textContent = `${Math.round(this._lastFoot[0])}, ${Math.round(this._lastFoot[2])} m`;
      }
      if (this.mapModal && !this.mapModal.hidden) {
        this._drawFullMapNow();
      }
    }

    if (this.settingsTelemetry && !this.settingsDrawer?.hidden && now - this._lastDiagAt >= 180) {
      this._lastDiagAt = now;
      const stats = engine?.renderer?.stats ?? {};
      const fps = physicsDebug ? Math.round(physicsDebug._fpsSmooth || 60) : Math.round(engine?.fps || 60);
      const colCount = scene?.collidersSummary?.staticCount ?? 0;
      const boostStats = engine?.renderer?.getBoostStats?.();
      const vehDiag = scene?.vehicleManager?.getDiagnostics?.();
      const vehLine = vehDiag
        ? `\nLC200 V8: ${vehDiag.speedKmh} km/h · ${vehDiag.rpm} RPM · Caixa ${vehDiag.gear} · Estado ${vehDiag.playerVehicleState}`
        : '';
      this.settingsTelemetry.textContent =
        `FPS: ${fps} | Draw Calls: ${stats.drawCalls ?? 0} | Triângulos: ${(stats.triangles ?? 0).toLocaleString('pt-PT')}\n` +
        `Colisores Estáticos: ${colCount} | Estado: ${controller?.state ?? 'idle'} (${controller?.surfaceType ?? 'ground'})\n` +
        `Posição Real: X ${this._lastFoot[0].toFixed(2)}, Y ${this._lastFoot[1].toFixed(2)}, Z ${this._lastFoot[2].toFixed(2)} m\n` +
        `Ultra Boost: ${boostStats ? `${boostStats.visibleWorldSectors}/${boostStats.totalWorldSectors} setores` : 'Ativo'}${vehLine}`;
    }
  }

  syncCameraMode(mode) {
    const label = mode === CAMERA_MODES.FIRST_PERSON ? '1ª Pessoa' : '3ª Pessoa';
    if (this.cameraLabel) this.cameraLabel.textContent = label;
    if (this.settingsCamModeLabel) this.settingsCamModeLabel.textContent = label;
    if (this.btnCamera) {
      this.btnCamera.setAttribute('aria-label', `Alternar câmara (${label})`);
    }
  }

  syncCameraDistance(distance) {
    if (this.rangeCamDistance && document.activeElement !== this.rangeCamDistance) {
      this.rangeCamDistance.value = String(Number(distance).toFixed(1));
    }
    if (this.rangeCamDistanceVal) {
      this.rangeCamDistanceVal.textContent = `${Number(distance).toFixed(1)} m`;
    }
  }

  syncDebugState(enabled) {
    if (this.btnDebug) {
      this.btnDebug.classList.toggle('active', Boolean(enabled));
      this.btnDebug.setAttribute('aria-pressed', String(Boolean(enabled)));
    }
  }

  syncScaleGridState(enabled) {
    if (this.btnScaleGrid) {
      this.btnScaleGrid.classList.toggle('active', Boolean(enabled));
      this.btnScaleGrid.setAttribute('aria-pressed', String(Boolean(enabled)));
    }
  }

  syncPointerLock(locked) {
    if (this.btnPointerLock) {
      this.btnPointerLock.classList.toggle('active', Boolean(locked));
      this.btnPointerLock.setAttribute('aria-pressed', String(Boolean(locked)));
    }
  }

  dispose() {
    this._unsubCustom?.();
    this._unsubCustom = null;
    for (let i = 0; i < this._cleanups.length; i++) {
      this._cleanups[i]();
    }
    this._cleanups.length = 0;
  }
}
