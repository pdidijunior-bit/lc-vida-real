const LIGHT_LABELS = Object.freeze({
  off: 'OFF',
  drl: 'DRL',
  low: 'MÉDIOS',
  high: 'MÁXIMOS'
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

    this.speedEl = document.getElementById('veh-speed-value');
    this.rpmEl = document.getElementById('veh-rpm-value');
    this.rpmBar = document.getElementById('veh-rpm-bar');
    this.gearEl = document.getElementById('veh-gear-active');
    this.engineBadge = document.getElementById('veh-engine-badge');
    this.drivetrainBadge = document.getElementById('veh-drivetrain-badge');
    this.lightsStateEl = document.getElementById('veh-lights-state');

    this.btnIgnition = document.getElementById('btn-veh-ignition');
    this.btnLights = document.getElementById('btn-veh-lights');
    this.btnHighBeam = document.getElementById('btn-veh-highbeam');
    this.btnSigLeft = document.getElementById('btn-veh-signal-left');
    this.btnSigRight = document.getElementById('btn-veh-signal-right');
    this.btnHazard = document.getElementById('btn-veh-hazard');
    this.btnDiffLock = document.getElementById('btn-veh-difflock');
    this.btnHorn = document.getElementById('btn-veh-horn');
    this.btnCamera = document.getElementById('btn-veh-camera');
    this.btnExit = document.getElementById('btn-veh-exit');
    this.gearButtons = Array.from(document.querySelectorAll('[data-gear-mode]'));

    this.btnSteerLeft = document.getElementById('btn-veh-steer-left');
    this.btnSteerRight = document.getElementById('btn-veh-steer-right');
    this.btnThrottle = document.getElementById('btn-veh-throttle');
    this.btnBrake = document.getElementById('btn-veh-brake');
    this.btnHandbrake = document.getElementById('btn-veh-handbrake');

    this._vehicleController = null;
    this._cleanups = [];
    this._touchSteer = 0;
    this._touchDrive = 0;
    this._lastInVehicle = null;
    this._lastSpeed = -1;
    this._lastRpm = -1;
    this._lastGear = '';
    this._lastLightMode = '';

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

  _syncTouchDriveToInput() {
    this.input?.setVirtualMove?.(this._touchSteer, this._touchDrive);
  }

  _bindHoldButton(btn, onDown, onUp) {
    if (!btn) return;
    this._listen(btn, 'pointerdown', e => {
      e.preventDefault();
      e.stopPropagation();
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

  _bindControls() {
    this._isolate(this.root);

    this._listen(this.btnIgnition, 'click', async () => {
      const vc = this._vehicleController;
      if (!vc) return;
      if (this.onIgnitionRequest) {
        await this.onIgnitionRequest(vc);
      } else if (vc.isAuthorized() && !vc.isLocked()) {
        vc.vehicle.powertrain.engine.toggleIgnition();
      }
    });

    this._listen(this.btnLights, 'click', () => {
      this._vehicleController?.vehicle?.lighting?.cycleHeadlights();
    });

    this._listen(this.btnHighBeam, 'click', () => {
      this._vehicleController?.vehicle?.lighting?.toggleHighBeam();
    });

    this._listen(this.btnSigLeft, 'click', () => {
      this._vehicleController?.vehicle?.lighting?.toggleLeftSignal();
    });

    this._listen(this.btnSigRight, 'click', () => {
      this._vehicleController?.vehicle?.lighting?.toggleRightSignal();
    });

    this._listen(this.btnHazard, 'click', () => {
      this._vehicleController?.vehicle?.lighting?.toggleHazard();
    });

    this._listen(this.btnDiffLock, 'click', () => {
      this._vehicleController?.vehicle?.powertrain?.drivetrain?.toggleCenterDiffLock();
    });

    this._bindHoldButton(
      this.btnHorn,
      () => this._vehicleController?.audioEngine?.setHorn?.(true),
      () => this._vehicleController?.audioEngine?.setHorn?.(false)
    );

    this._listen(this.btnCamera, 'click', () => {
      this.input?.requestCameraToggle?.();
    });

    this._listen(this.btnExit, 'click', () => {
      this.input?.requestInteract?.();
    });

    for (const btn of this.gearButtons) {
      this._listen(btn, 'click', () => {
        const mode = btn.getAttribute('data-gear-mode');
        if (!mode || !this._vehicleController) return;
        const ok = this._vehicleController.setGearMode(mode);
        if (!ok) {
          this.onToast?.('Veículo trancado ou sem autorização.', 'warn');
        }
      });
    }

    this._bindHoldButton(
      this.btnSteerLeft,
      () => {
        this._touchSteer = -1;
        this._syncTouchDriveToInput();
      },
      () => {
        if (this._touchSteer === -1) this._touchSteer = 0;
        this._syncTouchDriveToInput();
      }
    );

    this._bindHoldButton(
      this.btnSteerRight,
      () => {
        this._touchSteer = 1;
        this._syncTouchDriveToInput();
      },
      () => {
        if (this._touchSteer === 1) this._touchSteer = 0;
        this._syncTouchDriveToInput();
      }
    );

    this._bindHoldButton(
      this.btnThrottle,
      () => {
        this._touchDrive = 1;
        this._syncTouchDriveToInput();
      },
      () => {
        if (this._touchDrive === 1) this._touchDrive = 0;
        this._syncTouchDriveToInput();
      }
    );

    this._bindHoldButton(
      this.btnBrake,
      () => {
        this._touchDrive = -1;
        this._syncTouchDriveToInput();
      },
      () => {
        if (this._touchDrive === -1) this._touchDrive = 0;
        this._syncTouchDriveToInput();
      }
    );

    this._bindHoldButton(
      this.btnHandbrake,
      () => this.input?.setVirtualJump?.(true),
      () => this.input?.setVirtualJump?.(false)
    );
  }

  update(vehicleController) {
    this._vehicleController = vehicleController ?? null;
    const adapterState = vehicleController?.characterAdapter?.state ?? 'on_foot';
    const inVehicle = adapterState !== 'on_foot';

    if (this._lastInVehicle !== inVehicle) {
      this._lastInVehicle = inVehicle;
      if (this.root) this.root.hidden = !inVehicle;
      if (this.walkingJoystick) this.walkingJoystick.hidden = inVehicle;
      if (this.walkingActions) this.walkingActions.hidden = inVehicle;
      if (this.onFootDock) this.onFootDock.hidden = inVehicle;

      if (!inVehicle) {
        this._touchSteer = 0;
        this._touchDrive = 0;
        this.input?.setVirtualMove?.(0, 0);
        this.input?.setVirtualJump?.(false);
        this._vehicleController?.audioEngine?.setHorn?.(false);
      }
    }

    if (!inVehicle || !vehicleController) return;

    const v = vehicleController.vehicle;
    const phys = vehicleController.physics.state;
    const engine = v.powertrain.engine;
    const trans = v.powertrain.transmission;
    const drive = v.powertrain.drivetrain;
    const lighting = v.lighting;

    // Real Speedometer strictly computed from Newtonian speedMps
    const realSpeedKmh = Math.round(Math.abs(phys.speedMps) * 3.6);
    if (realSpeedKmh !== this._lastSpeed && this.speedEl) {
      this._lastSpeed = realSpeedKmh;
      this.speedEl.textContent = String(realSpeedKmh);
    }

    const rpm = Math.round(engine.rpm);
    if (rpm !== this._lastRpm) {
      this._lastRpm = rpm;
      if (this.rpmEl) this.rpmEl.textContent = `${rpm} RPM`;
      if (this.rpmBar) {
        const pct = Math.max(0, Math.min(100, (rpm / 6200) * 100));
        this.rpmBar.style.width = `${pct.toFixed(1)}%`;
        this.rpmBar.classList.toggle('redline', rpm >= 5500);
      }
    }

    const gearLabel = trans.getGearLabel();
    if (gearLabel !== this._lastGear) {
      this._lastGear = gearLabel;
      if (this.gearEl) this.gearEl.textContent = gearLabel;
      for (const btn of this.gearButtons) {
        btn.classList.toggle('active', btn.getAttribute('data-gear-mode') === trans.mode);
      }
    }

    if (this.engineBadge) {
      const eText = engine.state === 'running' ? 'V8 ATIVO' : engine.state === 'cranking' ? 'ARRANQUE' : 'DESLIGADO';
      if (this.engineBadge.textContent !== eText) this.engineBadge.textContent = eText;
      this.btnIgnition?.classList.toggle('active', engine.state === 'running' || engine.state === 'cranking');
    }

    if (this.drivetrainBadge) {
      const lockText = drive.centerDiffLocked ? '4H LOCK' : '4H FULL';
      if (this.drivetrainBadge.textContent !== lockText) this.drivetrainBadge.textContent = lockText;
      this.btnDiffLock?.classList.toggle('active', Boolean(drive.centerDiffLocked));
    }

    if (lighting) {
      const mode = lighting.mode;
      if (mode !== this._lastLightMode) {
        this._lastLightMode = mode;
        if (this.lightsStateEl) this.lightsStateEl.textContent = LIGHT_LABELS[mode] ?? 'OFF';
        this.btnLights?.classList.toggle('active', mode !== 'off');
      }
      this.btnHighBeam?.classList.toggle('active', mode === 'high');
      this.btnSigLeft?.classList.toggle('active', lighting.leftIndicator);
      this.btnSigRight?.classList.toggle('active', lighting.rightIndicator);
      this.btnHazard?.classList.toggle('active', lighting.hazard);
    }
  }

  dispose() {
    for (let i = 0; i < this._cleanups.length; i++) {
      this._cleanups[i]();
    }
    this._cleanups.length = 0;
  }
}
