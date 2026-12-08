import { PROPERTY_SECURITY_STATES } from './PropertySecurity.js';
import { gameEventBus } from '../../core/EventBus.js';

/**
 * Painel Digital Metálico de Segurança Residencial:
 * Teclado: [1][2][5], [6][9][7], [4][8][3], [0]
 * Direita: TOCAR CAMPAINHA + sensor LED circular
 * Rodapé: CONFIRMAR SENHA (verde) + <- BACK
 * Rodapé institucional: PROPRIEDADE PRIVADA DE "[NOME DO DONO]"
 */
export class SecurityPanel {
  constructor(propertySecurity, gateController, options = {}) {
    this.propertySecurity = propertySecurity;
    this.gateController = gateController;
    this.audioEngine = options.audioEngine ?? null;
    this.onToast = options.onToast ?? null;
    this.onBeforeOpen = options.onBeforeOpen ?? null;
    this.playerId = options.playerId ?? 'player_kairo_01';
    this.playerName = options.playerName ?? 'Kairo';

    this.modal = typeof document !== 'undefined' ? document.getElementById('security-panel-modal') : null;
    this.lcdStatusEl = typeof document !== 'undefined' ? document.getElementById('sec-lcd-status') : null;
    this.lcdPinEl = typeof document !== 'undefined' ? document.getElementById('sec-lcd-pin') : null;
    this.ledEl = typeof document !== 'undefined' ? document.getElementById('sec-led-sensor') : null;
    this.ownerFooterEl = typeof document !== 'undefined' ? document.getElementById('sec-owner-footer') : null;
    this.btnBell = typeof document !== 'undefined' ? document.getElementById('btn-sec-bell') : null;
    this.btnConfirm = typeof document !== 'undefined' ? document.getElementById('btn-sec-confirm') : null;
    this.btnBack = typeof document !== 'undefined' ? document.getElementById('btn-sec-back') : null;
    this.btnClose = typeof document !== 'undefined' ? document.getElementById('btn-sec-close') : null;

    this._activePropertyId = null;
    this._enteredPin = '';
    this._statusText = '';
    this._ledState = 'idle'; // 'idle' | 'green' | 'red' | 'amber'
    this._cleanups = [];

    this._bindEvents();
  }

  _listen(el, type, fn) {
    if (!el) return;
    el.addEventListener(type, fn);
    this._cleanups.push(() => el.removeEventListener(type, fn));
  }

  _bindEvents() {
    if (!this.modal) return;
    for (const evt of ['pointerdown', 'mousedown', 'touchstart', 'wheel']) {
      this._listen(this.modal, evt, e => e.stopPropagation());
    }
    this._listen(this.btnClose, 'click', () => this.close());
    this._listen(this.modal, 'click', e => {
      if (e.target === this.modal) this.close();
    });

    const digitBtns = this.modal.querySelectorAll('[data-sec-digit]');
    digitBtns.forEach(btn => {
      this._listen(btn, 'click', () => {
        if (this._enteredPin.length < 8) {
          this._enteredPin += btn.dataset.secDigit;
          this.audioEngine?.playAccessBeep?.(true);
          this._render();
        }
      });
    });

    this._listen(this.btnBack, 'click', () => {
      if (this._enteredPin.length > 0) {
        this._enteredPin = this._enteredPin.slice(0, -1);
        this.audioEngine?.playAccessBeep?.(true);
        this._render();
      }
    });

    this._listen(this.btnBell, 'click', () => {
      this._handleDoorbell();
    });

    this._listen(this.btnConfirm, 'click', () => {
      this._handleConfirm();
    });

    if (typeof window !== 'undefined') {
      this._listen(window, 'keydown', e => {
        if (!this.isOpen()) return;
        if (e.key === 'Escape') {
          this.close();
          return;
        }
        if (/^[0-9]$/.test(e.key) && this._enteredPin.length < 8) {
          this._enteredPin += e.key;
          this.audioEngine?.playAccessBeep?.(true);
          this._render();
        } else if (e.key === 'Backspace') {
          this._enteredPin = this._enteredPin.slice(0, -1);
          this._render();
        } else if (e.key === 'Enter') {
          this._handleConfirm();
        }
      });
    }
  }

  isOpen() {
    return Boolean(this.modal && !this.modal.hidden);
  }

  open(propertyId) {
    if (!this.modal) return;
    const info = this.propertySecurity?.getPublicInfo(propertyId, this.playerId);
    if (!info) return;

    this.onBeforeOpen?.();
    this._activePropertyId = propertyId;
    this._enteredPin = '';
    if (info.isOwner && !info.configured) {
      this._ledState = 'amber';
      this._statusText = 'PROPRIEDADE NOVA · DEFINA A SUA SENHA (4–8 DÍGITOS)';
    } else {
      this._ledState = 'idle';
      this._statusText = `${info.houseNumber} · INSIRA A SENHA DE ACESSO`;
    }

    this.modal.hidden = false;
    this._render();
  }

  close() {
    if (!this.modal) return;
    this.modal.hidden = true;
    this._activePropertyId = null;
    this._enteredPin = '';
  }

  _handleDoorbell() {
    if (!this._activePropertyId) return;
    const res = this.propertySecurity.ringDoorbell(this._activePropertyId, this.playerName);
    if (!res.ok) return;
    this.audioEngine?.playDoorbellChime?.();
    this._ledState = 'amber';
    this._statusText = `CAMPAINHA TOCADA · NOTIFICANDO ${res.ownerName.toUpperCase()}`;
    this.onToast?.(`Campainha tocada na propriedade de ${res.ownerName}.`, 'info');
    gameEventBus.emit('property:doorbell', res);
    this._render();
  }

  _handleConfirm() {
    if (!this._activePropertyId) return;
    const info = this.propertySecurity.getPublicInfo(this._activePropertyId, this.playerId);
    if (!info) return;

    // Caso o dono ainda não tenha senha configurada ou esteja a confirmar a 1ª configuração
    if (info.isOwner && (info.state === PROPERTY_SECURITY_STATES.UNCONFIGURED || info.state === PROPERTY_SECURITY_STATES.SETTING_PASSWORD)) {
      const setup = this.propertySecurity.beginOrSetPassword(this._activePropertyId, this.playerId, this._enteredPin);
      this._enteredPin = '';
      if (!setup.ok) {
        this._ledState = 'red';
        this.audioEngine?.playAccessBeep?.(false);
        this._statusText = setup.reason === 'pin_confirmation_mismatch'
          ? 'SENHAS DIFERENTES · TENTE NOVAMENTE'
          : 'DIGITE ENTRE 4 E 8 DÍGITOS';
      } else if (setup.step === 'confirm') {
        this._ledState = 'amber';
        this.audioEngine?.playAccessBeep?.(true);
        this._statusText = 'CONFIRME A NOVA SENHA DIGITADA';
      } else {
        this._ledState = 'green';
        this.audioEngine?.playAccessBeep?.(true);
        this._statusText = 'SENHA CONFIGURADA · PORTÃO LIBERTADO';
        this.gateController?.openGate(this._activePropertyId);
        this.onToast?.('Senha residencial guardada com hash e portão aberto.', 'ok');
      }
      this._render();
      return;
    }

    const res = this.propertySecurity.verifyPassword(this._activePropertyId, this._enteredPin);
    this._enteredPin = '';
    if (res.granted) {
      this._ledState = 'green';
      this.audioEngine?.playAccessBeep?.(true);
      this._statusText = 'ACESSO AUTORIZADO · A ABRIR PORTÃO DUPLO';
      this.gateController?.openGate(this._activePropertyId);
      this.onToast?.(`Portão da propriedade ${info.houseNumber} a abrir.`, 'ok');
    } else {
      this._ledState = 'red';
      this.audioEngine?.playAccessBeep?.(false);
      this._statusText = res.reason === 'password_not_configured'
        ? 'PROPRIEDADE SEM SENHA CONFIGURADA'
        : 'ACESSO NEGADO · SENHA INCORRETA';
      this.onToast?.('Senha incorreta — acesso negado.', 'warn');
    }
    this._render();
  }

  _render() {
    if (!this.modal || this.modal.hidden || !this._activePropertyId) return;
    const info = this.propertySecurity.getPublicInfo(this._activePropertyId, this.playerId);
    if (!info) return;

    if (this.lcdStatusEl) {
      this.lcdStatusEl.textContent = this._statusText;
    }
    if (this.lcdPinEl) {
      this.lcdPinEl.textContent = this._enteredPin.length > 0
        ? '•'.repeat(this._enteredPin.length)
        : '_ _ _ _';
    }
    if (this.ledEl) {
      this.ledEl.dataset.led = this._ledState;
    }
    if (this.ownerFooterEl) {
      this.ownerFooterEl.textContent = `PROPRIEDADE PRIVADA DE "${info.ownerName.toUpperCase()}"`;
    }
  }

  dispose() {
    for (const fn of this._cleanups) fn();
    this._cleanups.length = 0;
  }
}
