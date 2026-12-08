import { getStoreCatalogForFacility } from './StoreCatalog.js';
import { formatSecurityReason } from '../inventory/ClientGameSession.js';
import { gameEventBus } from '../../core/EventBus.js';

/**
 * Interface da Loja / Snack-Bar com moeda VL, gestão de quantidades,
 * bloqueio anti-duplo-clique e confirmação autoritativa no servidor.
 */
export class PurchaseManager {
  constructor(session, options = {}) {
    this.session = session;
    this.audioEngine = options.audioEngine ?? null;
    this.onToast = options.onToast ?? null;
    this.onBeforeOpen = options.onBeforeOpen ?? null;

    this.modal = typeof document !== 'undefined' ? document.getElementById('store-modal') : null;
    this.titleEl = typeof document !== 'undefined' ? document.getElementById('store-modal-title') : null;
    this.metaEl = typeof document !== 'undefined' ? document.getElementById('store-modal-meta') : null;
    this.balanceEl = typeof document !== 'undefined' ? document.getElementById('store-balance-vl') : null;
    this.weightEl = typeof document !== 'undefined' ? document.getElementById('store-weight-status') : null;
    this.listEl = typeof document !== 'undefined' ? document.getElementById('store-items-list') : null;
    this.btnClose = typeof document !== 'undefined' ? document.getElementById('btn-store-close') : null;

    this._activeFacility = null;
    this._quantities = new Map();
    this._pendingTx = false;
    this._cleanups = [];

    this._bindEvents();
    this._unsub = this.session?.onChange?.(() => {
      if (this.isOpen()) this.render();
    });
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
    if (typeof window !== 'undefined') {
      this._listen(window, 'keydown', e => {
        if (e.key === 'Escape' && this.isOpen()) {
          this.close();
        }
      });
    }
  }

  isOpen() {
    return Boolean(this.modal && !this.modal.hidden);
  }

  open(facilityMeta) {
    if (!this.modal) return;
    this.onBeforeOpen?.();
    this._activeFacility = facilityMeta ?? { id: 'store', name: 'Estabelecimento Comercial' };
    this._quantities.clear();
    this.modal.hidden = false;
    this.render();
  }

  close() {
    if (!this.modal) return;
    this.modal.hidden = true;
    this._activeFacility = null;
  }

  async buyItem(itemId, quantity) {
    if (this._pendingTx) {
      return { ok: false, reason: 'purchase_in_progress' };
    }
    this._pendingTx = true;
    this.render();
    try {
      const res = await this.session.purchaseStoreItem({
        facilityId: this._activeFacility?.id ?? 'store',
        itemId,
        quantity
      });
      if (!res.ok) {
        const msg = formatSecurityReason(res.reason);
        this.onToast?.(msg, 'warn');
        return res;
      }
      this.audioEngine?.playPurchaseChime?.();
      this.onToast?.(`Compra confirmada: ${res.purchased?.quantity ?? quantity}× ${res.purchased?.name ?? itemId} (−${res.totalCostVL} VL).`, 'ok');
      gameEventBus.emit('store:purchased', res);
      return res;
    } finally {
      this._pendingTx = false;
      if (this.isOpen()) this.render();
    }
  }

  render() {
    if (!this.modal || this.modal.hidden) return;
    const snap = this.session?.snapshot;
    const balanceVL = Number(snap?.player?.balanceVL ?? 0);
    const curWeight = Number(snap?.player?.carriedWeightKg ?? 0);
    const maxWeight = Number(snap?.player?.maxWeightKg ?? 100);
    const usedSlots = snap?.player?.mainInventory?.items?.length ?? 0;
    const maxSlots = snap?.player?.mainInventory?.maxSlots ?? 20;

    if (this.titleEl) {
      this.titleEl.textContent = this._activeFacility?.name || 'Estabelecimento Comercial';
    }
    if (this.metaEl) {
      this.metaEl.textContent = 'Atendimento presencial · Pagamento em VL (Valores)';
    }
    if (this.balanceEl) {
      this.balanceEl.textContent = `${balanceVL.toLocaleString('pt-PT')} VL`;
    }
    if (this.weightEl) {
      this.weightEl.textContent = `Carga: ${curWeight.toFixed(1)} / ${maxWeight.toFixed(0)} kg · Slots: ${usedSlots}/${maxSlots}`;
    }

    if (!this.listEl) return;
    this.listEl.replaceChildren();

    const items = getStoreCatalogForFacility(this._activeFacility);
    for (const item of items) {
      const qty = this._quantities.get(item.itemId) ?? 1;
      const totalVL = item.priceVL * qty;
      const totalKg = item.weightKg * qty;
      const canAfford = balanceVL >= totalVL;
      const fitsWeight = curWeight + totalKg <= maxWeight + 1e-6;

      const card = document.createElement('div');
      card.className = 'store-item-card';

      const head = document.createElement('div');
      head.className = 'store-item-head';
      head.innerHTML = `<span class="store-item-glyph">${item.glyph}</span><div><div class="store-item-name">${item.name}</div><div class="store-item-price">${item.priceVL} VL · ${item.weightKg.toFixed(2)} kg/un</div></div>`;
      card.appendChild(head);

      const desc = document.createElement('p');
      desc.className = 'store-item-desc';
      desc.textContent = item.description;
      card.appendChild(desc);

      const foot = document.createElement('div');
      foot.className = 'store-item-foot';

      const qtyCtrl = document.createElement('div');
      qtyCtrl.className = 'store-qty-ctrl';

      const decBtn = document.createElement('button');
      decBtn.type = 'button';
      decBtn.className = 'store-qty-btn';
      decBtn.textContent = '−';
      decBtn.disabled = qty <= 1 || this._pendingTx;
      decBtn.addEventListener('click', () => {
        this._quantities.set(item.itemId, Math.max(1, qty - 1));
        this.render();
      });

      const qtyVal = document.createElement('span');
      qtyVal.className = 'store-qty-val';
      qtyVal.textContent = String(qty);

      const incBtn = document.createElement('button');
      incBtn.type = 'button';
      incBtn.className = 'store-qty-btn';
      incBtn.textContent = '+';
      incBtn.disabled = qty >= item.maxStack || this._pendingTx;
      incBtn.addEventListener('click', () => {
        this._quantities.set(item.itemId, Math.min(item.maxStack, qty + 1));
        this.render();
      });

      qtyCtrl.append(decBtn, qtyVal, incBtn);
      foot.appendChild(qtyCtrl);

      const buyBtn = document.createElement('button');
      buyBtn.type = 'button';
      buyBtn.className = 'store-buy-btn';
      buyBtn.disabled = this._pendingTx || !canAfford || !fitsWeight;
      buyBtn.textContent = this._pendingTx
        ? 'A processar…'
        : !canAfford
          ? `Insuficiente (${totalVL} VL)`
          : !fitsWeight
            ? `Excede Peso`
            : `Comprar · ${totalVL} VL`;
      buyBtn.addEventListener('click', () => {
        this.buyItem(item.itemId, qty);
      });

      foot.appendChild(buyBtn);
      card.appendChild(foot);
      this.listEl.appendChild(card);
    }
  }

  dispose() {
    this._unsub?.();
    for (const fn of this._cleanups) fn();
    this._cleanups.length = 0;
  }
}
