const LIGHT_LABELS = Object.freeze({
  off: 'OFF',
  drl: 'DRL',
  low: 'MÉDIOS',
  high: 'MÁXIMOS'
});

const ENGINE_LABELS = Object.freeze({
  off: 'DESLIGADO',
  accessory: 'ACESSÓRIO',
  cranking: 'ARRANQUE',
  running: 'V8 ATIVO',
  fault: 'AVARIA'
});

// Pixel positions matching index.html .veh-hgate-board slots (156 x 64)
const HGATE_KNOB_POS = Object.freeze({
  R: { left: 7, top: 2 },
  '1': { left: 45, top: 2 },
  '3': { left: 85, top: 2 },
  '5': { left: 123, top: 2 },
  N: { left: 65, top: 21 },
  '2': { left: 45, top: 40 },
  '4': { left: 85, top: 40 },
  '6': { left: 123, top: 40 }
});

export class VehicleHUD {
  constructor(inputManager, options = {}) {
    this.input = inputManager;
    this.onIgnitionRequest = options.onIgnitionRequest ?? null;
    this.onToast = options.onToast ?? null;

    this.root = document.getElementById('vehicle-hud');
    this.walkingJoystick = document.getElementById('hud-joystick');
    this.walkingActions = document.querySelector('.hud-actions');
    this.onFootDock = document.getElementById('hud-onfoot-dock');

    this.modeDock = document.getElementById('veh-mode-dock');
    this.steerDeck = document.getElementById('veh-steer-deck');
    this.centerConsoleHud = document.getElementById('veh-center-console-hud');
    this.pedalsDeck = document.getElementById('veh-pedals-deck');
    this.seatRoleBadge = document.getElementById('veh-seat-role-badge');

    this.speedEl = document.getElementById('veh-speed-value');
    this.speedNeedle = document.getElementById('veh-speed-needle');
    this.speedArc = document.getElementById('veh-speed-arc');
    this.rpmEl = document.getElementById('veh-rpm-value');
    this.rpmBar = document.getElementById('veh-rpm-bar');
    this.rpmNeedle = document.getElementById('veh-rpm-needle');
    this.rpmArc = document.getElementById('veh-rpm-arc');
    this.gearEl = document.getElementById('veh-gear-active');
    this.engineBadge = document.getElementById('veh-engine-badge');
    this.drivetrainBadge = document.getElementById('veh-drivetrain-badge');
    this.lightsStateEl = document.getElementById('veh-lights-state');
    this.tempValueEl = document.getElementById('veh-temp-value');

    this.fuelFillEl = document.getElementById('veh-fuel-fill');
    this.fuelValueEl = document.getElementById('veh-fuel-value');
    this.healthFillEl = document.getElementById('veh-health-fill');
    this.healthValueEl = document.getElementById('veh-health-value');

    this.btnIgnition = document.getElementById('btn-veh-ignition');
    this.btnLights = document.getElementById('btn-veh-lights');
    this.btnHighBeam = document.getElementById('btn-veh-highbeam');
    this.btnSigLeft = document.getElementById('btn-veh-signal-left');
    this.btnSigRight = document.getElementById('btn-veh-signal-right');
    this.btnHazard = document.getElementById('btn-veh-hazard');
    this.btnDiffLock = document.getElementById('btn-veh-difflock');
    this.btnHorn = document.getElementById('btn-veh-horn');
    this.btnCamera = document.getElementById('btn-veh-camera');
    this.cameraLabelEl = document.getElementById('veh-camera-label');
    this.btnExit = document.getElementById('btn-veh-exit');
    this.btnShiftUp = document.getElementById('btn-veh-shift-up');
    this.btnShiftDown = document.getElementById('btn-veh-shift-down');

    this.hgateKnob = document.getElementById('veh-hgate-knob');
    this.clutchHintEl = document.getElementById('veh-clutch-hint');
    this.gearButtons = Array.from(document.querySelectorAll('[data-gear-mode]'));
    this.modeButtons = Array.from(document.querySelectorAll('[data-drive-mode]'));

    this.btnSteerLeft = document.getElementById('btn-veh-steer-left');
    this.btnSteerRight = document.getElementById('btn-veh-steer-right');
    this.btnThrottle = document.getElementById('btn-veh-throttle');
    this.btnBrake = document.getElementById('btn-veh-brake');
    this.btnClutch = document.getElementById('btn-veh-clutch');
    this.btnHandbrake = document.getElementById('btn-veh-handbrake');

    this._vehicleController = null;
    this._cleanups = [];
    this._touchSteer = 0;
    this._lastInVehicle = null;
    this._lastSeatRole = '';
    this._lastSpeed = -1;
    this._lastRpm = -1;
    this._lastGear = '';
    this._lastDriveMode = '';
    this._lastLightMode = '';
    this._lastFuel = -1;
    this._lastHealth = -1;
    this._shiftWarnTimer = 0;

    this._bindControls();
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

  _isVisibleAndSeated() {
    return Boolean(this._vehicleController?.isControllingVehicle?.());
  }

  _bindHoldButton(btn, onDown, onUp) {
    if (!btn) return;
    this._listen(btn, 'pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
      if (!this._isVisibleAndSeated()) return;
      btn.classList.add('pressed');
      btn.setPointerCapture?.(e.pointerId);
      onDown();
    });
    const release = e => {
      e?.stopPropagation?.();
      btn.classList.remove('pressed');
      onUp();
    };
    this._listen(btn, 'pointerup', release);
    this._listen(btn, 'pointercancel', release);
    this._listen(btn, 'pointerleave', release);
  }

  _triggerShiftFeedback(ok, vc) {
    if (ok) return;
    const reason = vc?.vehicle?.powertrain?.transmission?.lastShiftBlockedReason;
    if (reason === 'clutch_required') {
      this._shiftWarnTimer = 1.6;
      this.onToast?.('Pressione a embraiagem [C] ou pedal EMB. para engrenar a mudança.', 'warn');
    } else if (reason === 'shift_blocked_speed_reverse') {
      this.onToast?.('Trave antes de engrenar Marcha-atrás (R).', 'warn');
    } else if (reason === 'shift_blocked_speed_forward') {
      this.onToast?.('Imobilize o SUV antes de engrenar marcha à frente.', 'warn');
    } else if (reason === 'downshift_overrev') {
      this.onToast?.('Rotação demasiado alta para reduzir esta mudança.', 'warn');
    } else {
      this.onToast?.('Mudança bloqueada por segurança ou veículo trancado.', 'warn');
    }
  }

  _bindControls() {
    this._isolate(this.root);

    this._listen(this.btnIgnition, 'click', async () => {
      const vc = this._vehicleController;
      if (!vc || !this._isVisibleAndSeated()) return;
      if (this.onIgnitionRequest) {
        await this.onIgnitionRequest(vc);
      } else if (vc.isAuthorized() && !vc.isLocked()) {
        const st = vc.vehicle.powertrain.engine.toggleIgnition();
        if (st === 'fault') {
          this.onToast?.('Falha na ignição: verifique combustível ou mecânica.', 'warn');
        }
      }
    });

    for (const btn of this.modeButtons) {
      this._listen(btn, 'click', () => {
        if (!this._isVisibleAndSeated()) return;
        const mode = btn.getAttribute('data-drive-mode');
        const profile = this._vehicleController?.setDrivingMode?.(mode);
        if (profile) {
          this.onToast?.(`Perfil ${profile.label} ativado (máx. ${profile.topSpeedCapKmh} km/h).`, 'ok');
        }
      });
    }

    this._listen(this.btnLights, 'click', () => {
      if (!this._isVisibleAndSeated()) return;
      this._vehicleController?.vehicle?.lighting?.cycleHeadlights();
    });

    this._listen(this.btnHighBeam, 'click', () => {
      if (!this._isVisibleAndSeated()) return;
      this._vehicleController?.vehicle?.lighting?.toggleHighBeam();
    });

    this._listen(this.btnSigLeft, 'click', () => {
      if (!this._isVisibleAndSeated()) return;
      this._vehicleController?.vehicle?.lighting?.toggleLeftSignal();
    });

    this._listen(this.btnSigRight, 'click', () => {
      if (!this._isVisibleAndSeated()) return;
      this._vehicleController?.vehicle?.lighting?.toggleRightSignal();
    });

    this._listen(this.btnHazard, 'click', () => {
      if (!this._isVisibleAndSeated()) return;
      this._vehicleController?.vehicle?.lighting?.toggleHazard();
    });

    this._listen(this.btnDiffLock, 'click', () => {
      if (!this._isVisibleAndSeated()) return;
      this._vehicleController?.vehicle?.powertrain?.drivetrain?.toggleCenterDiffLock();
    });

    this._bindHoldButton(
      this.btnHorn,
      () => this._vehicleController?.audioEngine?.setHorn?.(true),
      () => this._vehicleController?.audioEngine?.setHorn?.(false)
    );

    this._listen(this.btnCamera, 'click', () => {
      if (!this._isVisibleAndSeated()) return;
      this._vehicleController?.cycleCameraMode?.();
    });

    this._listen(this.btnExit, 'click', () => {
      if (!this._isVisibleAndSeated()) return;
      this.input?.requestInteract?.();
    });

    this._listen(this.btnShiftUp, 'click', () => {
      if (!this._isVisibleAndSeated() || !this._vehicleController) return;
      const ok = this._vehicleController.shiftUp();
      this._triggerShiftFeedback(ok, this._vehicleController);
    });

    this._listen(this.btnShiftDown, 'click', () => {
      if (!this._isVisibleAndSeated() || !this._vehicleController) return;
      const ok = this._vehicleController.shiftDown();
      this._triggerShiftFeedback(ok, this._vehicleController);
    });

    for (const btn of this.gearButtons) {
      this._listen(btn, 'click', () => {
        if (!this._isVisibleAndSeated()) return;
        const mode = btn.getAttribute('data-gear-mode');
        if (!mode || !this._vehicleController) return;
        const ok = this._vehicleController.setGearMode(mode);
        this._triggerShiftFeedback(ok, this._vehicleController);
      });
    }

    this._bindHoldButton(
      this.btnSteerLeft,
      () => {
        this._touchSteer = -1;
        this.input?.setVirtualSteer?.(-1);
      },
      () => {
        if (this._touchSteer === -1) this._touchSteer = 0;
        this.input?.setVirtualSteer?.(this._touchSteer);
      }
    );

    this._bindHoldButton(
      this.btnSteerRight,
      () => {
        this._touchSteer = 1;
        this.input?.setVirtualSteer?.(1);
      },
      () => {
        if (this._touchSteer === 1) this._touchSteer = 0;
        this.input?.setVirtualSteer?.(this._touchSteer);
      }
    );

    this._bindHoldButton(
      this.btnThrottle,
      () => this.input?.setVirtualThrottle?.(1),
      () => this.input?.setVirtualThrottle?.(0)
    );

    this._bindHoldButton(
      this.btnBrake,
      () => this.input?.setVirtualBrake?.(1),
      () => this.input?.setVirtualBrake?.(0)
    );

    this._bindHoldButton(
      this.btnClutch,
      () => this.input?.setVirtualClutch?.(1),
      () => this.input?.setVirtualClutch?.(0)
    );

    this._bindHoldButton(
      this.btnHandbrake,
      () => this.input?.setVirtualJump?.(true),
      () => this.input?.setVirtualJump?.(false)
    );
  }

  update(vehicleController, dt = 0.016) {
    this._vehicleController = vehicleController ?? null;
    const adapterState = vehicleController?.characterAdapter?.state ?? 'on_foot';
    const inVehicle = adapterState === 'entering' || adapterState === 'seated' || adapterState === 'exiting';

    if (this._shiftWarnTimer > 0) {
      this._shiftWarnTimer = Math.max(0, this._shiftWarnTimer - dt);
    }

    if (this._lastInVehicle !== inVehicle) {
      this._lastInVehicle = inVehicle;
      if (this.root) this.root.hidden = !inVehicle;
      if (this.walkingJoystick) this.walkingJoystick.hidden = inVehicle;
      if (this.walkingActions) this.walkingActions.hidden = inVehicle;
      if (this.onFootDock) this.onFootDock.hidden = inVehicle;

      if (!inVehicle) {
        this._touchSteer = 0;
        this.input?.setVirtualMove?.(0, 0);
        this.input?.setVirtualThrottle?.(0);
        this.input?.setVirtualBrake?.(0);
        this.input?.setVirtualClutch?.(0);
        this.input?.setVirtualJump?.(false);
        this._vehicleController?.audioEngine?.setHorn?.(false);
      }
    }

    if (!inVehicle || !vehicleController) return;

    const tel = vehicleController.getTelemetry();
    const isPassenger = tel.seatRole === 'passenger';

    if (this._lastSeatRole !== tel.seatRole) {
      this._lastSeatRole = tel.seatRole;
      if (this.modeDock) this.modeDock.hidden = isPassenger;
      if (this.steerDeck) this.steerDeck.hidden = isPassenger;
      if (this.centerConsoleHud) this.centerConsoleHud.hidden = isPassenger;
      if (this.pedalsDeck) this.pedalsDeck.hidden = isPassenger;
      if (this.seatRoleBadge) {
        this.seatRoleBadge.textContent = isPassenger ? 'PASSAGEIRO · CABINE' : `CONDUTOR · V8 ${tel.driveLayout}`;
      }
    }

    // Real Speedometer scaled 0..500 km/h from Newtonian speedMps * 3.6
    const realSpeedKmh = Math.round(tel.speedKmh);
    if (realSpeedKmh !== this._lastSpeed) {
      this._lastSpeed = realSpeedKmh;
      if (this.speedEl) this.speedEl.textContent = String(realSpeedKmh);
      const speedFrac = Math.max(0, Math.min(1, tel.speedKmh / 500));
      if (this.speedNeedle) {
        const angle = -130 + speedFrac * 260;
        this.speedNeedle.setAttribute('transform', `rotate(${angle.toFixed(1)} 60 60)`);
      }
      if (this.speedArc) {
        const offset = 210 * (1 - speedFrac);
        this.speedArc.style.strokeDashoffset = offset.toFixed(1);
      }
    }

    const rpm = Math.round(tel.rpm);
    if (rpm !== this._lastRpm) {
      this._lastRpm = rpm;
      if (this.rpmEl) this.rpmEl.textContent = `${rpm} RPM`;
      const rpmFrac = Math.max(0, Math.min(1, rpm / 6500));
      if (this.rpmBar) {
        this.rpmBar.style.width = `${(rpmFrac * 100).toFixed(1)}%`;
        this.rpmBar.classList.toggle('redline', rpm >= 5500);
      }
      if (this.rpmNeedle) {
        const angle = -130 + rpmFrac * 260;
        this.rpmNeedle.setAttribute('transform', `rotate(${angle.toFixed(1)} 50 50)`);
      }
      if (this.rpmArc) {
        const offset = 174 * (1 - rpmFrac);
        this.rpmArc.style.strokeDashoffset = offset.toFixed(1);
      }
    }

    if (tel.gearLabel !== this._lastGear) {
      this._lastGear = tel.gearLabel;
      if (this.gearEl) this.gearEl.textContent = tel.gearLabel;
      for (const btn of this.gearButtons) {
        btn.classList.toggle('active', btn.getAttribute('data-gear-mode') === tel.gearSlot);
      }
      if (this.hgateKnob) {
        const kPos = HGATE_KNOB_POS[tel.gearSlot] ?? HGATE_KNOB_POS.N;
        this.hgateKnob.style.left = `${kPos.left}px`;
        this.hgateKnob.style.top = `${kPos.top}px`;
        const span = this.hgateKnob.firstElementChild;
        if (span) span.textContent = tel.gearLabel;
      }
    }

    if (this.clutchHintEl) {
      this.clutchHintEl.classList.toggle('ready', Boolean(tel.clutchPressed));
      this.clutchHintEl.classList.toggle('warn', this._shiftWarnTimer > 0 && !tel.clutchPressed);
      this.clutchHintEl.textContent = tel.clutchPressed
        ? 'EMB. ATIVA'
        : this._shiftWarnTimer > 0
          ? 'SEGURE [C]!'
          : 'EMB. [C]';
    }

    // Visual pedal press mirror for both touch & keyboard inputs
    this.btnClutch?.classList.toggle('pressed', tel.clutch > 0.15);
    this.btnBrake?.classList.toggle('pressed', tel.brake > 0.15);
    this.btnThrottle?.classList.toggle('pressed', tel.throttle > 0.15);

    if (tel.drivingMode !== this._lastDriveMode) {
      this._lastDriveMode = tel.drivingMode;
      for (const btn of this.modeButtons) {
        btn.classList.toggle('active', btn.getAttribute('data-drive-mode') === tel.drivingMode);
      }
    }

    if (this.engineBadge) {
      const eText = ENGINE_LABELS[tel.engineState] ?? 'DESLIGADO';
      if (this.engineBadge.textContent !== eText) this.engineBadge.textContent = eText;
      this.btnIgnition?.classList.toggle('active', tel.engineState === 'running' || tel.engineState === 'cranking');
      this.btnIgnition?.classList.toggle('needs-ignition', tel.engineState === 'off');
      this.btnIgnition?.classList.toggle('fault', tel.engineState === 'fault');
    }

    if (this.drivetrainBadge) {
      const lockText = tel.centerDiffLocked ? `${tel.driveLayout} LOCK` : tel.driveLayout;
      if (this.drivetrainBadge.textContent !== lockText) this.drivetrainBadge.textContent = lockText;
      this.btnDiffLock?.classList.toggle('active', tel.centerDiffLocked);
    }

    if (this.lightsStateEl) {
      const lText = LIGHT_LABELS[tel.lightsMode] ?? 'OFF';
      if (this._lastLightMode !== tel.lightsMode) {
        this._lastLightMode = tel.lightsMode;
        this.lightsStateEl.textContent = lText;
        this.btnLights?.classList.toggle('active', tel.lightsMode !== 'off');
      }
    }

    if (this.tempValueEl && this.tempValueEl.firstChild) {
      const tempTxt = `${Math.round(tel.coolantTempC)}°C · `;
      if (this.tempValueEl.firstChild.nodeValue !== tempTxt) {
        this.tempValueEl.firstChild.nodeValue = tempTxt;
      }
    }

    const fuel = Math.round(tel.fuelPct);
    if (fuel !== this._lastFuel) {
      this._lastFuel = fuel;
      if (this.fuelFillEl) this.fuelFillEl.style.height = `${fuel}%`;
      if (this.fuelValueEl) this.fuelValueEl.textContent = `${fuel}%`;
    }

    const health = Math.round(tel.mechanicalHealthPct);
    if (health !== this._lastHealth) {
      this._lastHealth = health;
      if (this.healthFillEl) this.healthFillEl.style.height = `${health}%`;
      if (this.healthValueEl) this.healthValueEl.textContent = `${health}%`;
    }

    this.btnHighBeam?.classList.toggle('active', tel.lightsMode === 'high');
    this.btnSigLeft?.classList.toggle('active', tel.leftIndicator);
    this.btnSigRight?.classList.toggle('active', tel.rightIndicator);
    this.btnHazard?.classList.toggle('active', tel.hazard);
    this.btnHandbrake?.classList.toggle('active', tel.parkingBrake);

    if (this.cameraLabelEl && this.cameraLabelEl.textContent !== tel.cameraModeLabel) {
      this.cameraLabelEl.textContent = tel.cameraModeLabel;
    }
  }

  dispose() {
    for (let i = 0; i < this._cleanups.length; i++) {
      this._cleanups[i]();
    }
    this._cleanups.length = 0;
  }
}
