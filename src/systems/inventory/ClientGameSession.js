const REASON_LABELS = Object.freeze({
  out_of_range: 'Demasiado longe do veículo (máx. 6,5 m).',
  unauthorized_driver: 'Condutor não autorizado para este veículo.',
  missing_or_wrong_key: 'Não possui a chave codificada correspondente a este LC200.',
  missing_matching_key: 'Chave codificada ausente — ignição bloqueada pelo servidor.',
  cooldown_active: 'Aguarde um instante antes de repetir o comando.',
  vehicle_locked: 'O veículo está trancado. Destranque primeiro com a chave.',
  player_inside_vehicle: 'Saia do veículo para aceder fisicamente ao porta-malas.',
  not_near_rear_trunk: 'Aproxime-se da traseira do veículo para aceder ao porta-malas.',
  too_far_from_trunk: 'Demasiado longe do porta-malas (máx. 3,6 m).',
  tailgate_closed: 'O porta-malas está fechado. Abra a tampa traseira (R) primeiro.',
  unauthorized_trunk_access: 'Acesso ao porta-malas não autorizado.',
  missing_vehicle_key: 'Chave necessária para aceder ao porta-malas.',
  source_pocket_locked: 'Este bolso rápido está bloqueado (🔒). Desbloqueie antes de mover.',
  target_pocket_locked: 'O bolso rápido de destino está bloqueado (🔒).',
  target_pocket_occupied: 'O bolso rápido de destino já contém outro item.',
  no_available_pocket_slot: 'Todos os 5 bolsos rápidos estão ocupados ou bloqueados.',
  pocket_slot_locked: 'Slot bloqueado (🔒). Desbloqueie o cadeado antes de consumir.',
  player_weight_limit_exceeded: 'Capacidade máxima de carga do jogador atingida (100 kg).',
  trunk_weight_limit_exceeded: 'Capacidade máxima do porta-malas atingida (180 kg).',
  main_inventory_full: 'Inventário principal cheio (20 slots).',
  trunk_full: 'Porta-malas cheio (20 slots).',
  insufficient_funds: 'Saldo insuficiente em Valores (VL).',
  invalid_quantity: 'Quantidade inválida para esta operação.',
  invalid_item: 'Artigo inválido ou indisponível.',
  cannot_split: 'Este item ou contentor não permite divisão de pilha.',
  cannot_delete_locked: 'Slot rápido bloqueado (🔒). Desbloqueie antes de eliminar.',
  invalid_slot_index: 'Posição de slot inválida.',
  wrong_property_key: 'Esta chave pertence a outra vivenda e não abre esta fechadura.',
  unauthorized_property_access: 'Não tem permissão de acesso para esta vivenda.',
  unauthorized_customization: 'Apenas o proprietário ou convidado autorizado pode personalizar este interior.',
  property_locked: 'A porta da vivenda está trancada. Utilize a chave da propriedade primeiro.',
  out_of_property_range: 'Aproxime-se da porta da vivenda para utilizar a chave.',
  interior_not_built: 'Este interior ainda não está disponível na fase piloto.',
  garage_bay_occupied: 'A garagem desta vivenda já está ocupada por outro veículo.',
  garage_door_obstructed: 'Retire o veículo ou afaste-se do vão do portão da garagem.',
  not_near_garage: 'Aproxime-se do portão da garagem desta vivenda.'
});

export function formatSecurityReason(reason) {
  return REASON_LABELS[reason] || `Ação recusada pelo servidor (${reason || 'erro'}).`;
}

export class ClientGameSession {
  constructor(options = {}) {
    this.playerId = options.playerId ?? 'player_kairo_01';
    this.vehicleId = options.vehicleId ?? 'lc200_vxr_01';
    this.baseUrl = options.baseUrl ?? '';
    this.snapshot = null;
    this._listeners = new Set();
    this._inFlight = false;
    this._scratchTrunk = [0, 0, 0];
    this._scratchCenter = [0, 0, 0];
    this._scratchCorner = [0, 0, 0];
  }

  onChange(cb) {
    if (typeof cb === 'function') this._listeners.add(cb);
    return () => this._listeners.delete(cb);
  }

  _emit() {
    for (const cb of this._listeners) {
      try {
        cb(this.snapshot);
      } catch (err) {
        console.error('[ClientGameSession] Listener error:', err);
      }
    }
  }

  async _requestJson(path, opts = {}) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), opts.timeoutMs ?? 8000) : null;
    try {
      const res = await fetch(`${this.baseUrl}${path}`, {
        headers: { 'Content-Type': 'application/json' },
        ...(controller ? { signal: controller.signal } : {}),
        ...opts
      });
      const data = await res.json().catch(() => ({ ok: false, reason: `http_${res.status}` }));
      return { status: res.status, ...data };
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  async fetchState() {
    try {
      const q = `playerId=${encodeURIComponent(this.playerId)}&vehicleId=${encodeURIComponent(this.vehicleId)}`;
      const data = await this._requestJson(`/api/state?${q}`, { method: 'GET' });
      if (data.ok && data.player && data.vehicle) {
        this.snapshot = data;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async toggleVehicleLock(distanceM) {
    if (this._inFlight) return { ok: false, reason: 'cooldown_active' };
    this._inFlight = true;
    try {
      const data = await this._requestJson('/api/vehicle/lock-toggle', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          vehicleId: this.vehicleId,
          distanceM: Number(distanceM ?? 0)
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    } finally {
      this._inFlight = false;
    }
  }

  async verifyIgnition() {
    try {
      return await this._requestJson('/api/vehicle/ignition-check', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          vehicleId: this.vehicleId
        })
      });
    } catch (err) {
      return { ok: false, allowed: false, reason: err?.message || 'network_error' };
    }
  }

  async togglePocketLock(slotIndex) {
    try {
      const data = await this._requestJson('/api/inventory/pocket-lock', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          slotIndex
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async transferItem({ from, to, instanceId, fromSlotIndex = null, targetSlotIndex = null, physicalContext = null }) {
    try {
      const data = await this._requestJson('/api/inventory/transfer', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          vehicleId: this.vehicleId,
          from,
          to,
          instanceId,
          fromSlotIndex,
          targetSlotIndex,
          physicalContext
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async useItem({ source, instanceId, slotIndex = null }) {
    try {
      const data = await this._requestJson('/api/inventory/use', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          source,
          instanceId,
          slotIndex
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async purchaseStoreItem({ facilityId, itemId, quantity = 1 }) {
    try {
      const data = await this._requestJson('/api/store/purchase', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          vehicleId: this.vehicleId,
          facilityId,
          itemId,
          quantity
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async splitInventoryItem({ source, instanceId, splitQuantity, physicalContext = null }) {
    try {
      const data = await this._requestJson('/api/inventory/split', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          vehicleId: this.vehicleId,
          source,
          instanceId,
          splitQuantity,
          physicalContext
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async deleteInventoryItem({ source, instanceId, slotIndex = null, physicalContext = null }) {
    try {
      const data = await this._requestJson('/api/inventory/delete', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          vehicleId: this.vehicleId,
          source,
          instanceId,
          slotIndex,
          physicalContext
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async reorderInventorySlot({ from, to, instanceId, fromSlotIndex = null, targetSlotIndex = null, physicalContext = null }) {
    try {
      const data = await this._requestJson('/api/inventory/reorder', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          vehicleId: this.vehicleId,
          from,
          to,
          instanceId,
          fromSlotIndex,
          targetSlotIndex,
          physicalContext
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  getAllCarriedItems() {
    const snap = this.snapshot;
    if (!snap?.player) return [];
    const pocketItems = (snap.player.quickPockets?.slots ?? []).map(s => s.item).filter(Boolean);
    return [...(snap.player.mainInventory?.items ?? []), ...pocketItems];
  }

  findPropertyKeyInInventory(propertyId) {
    return this.getAllCarriedItems().find(
      it => it.category === 'key' && it.propertyId === propertyId
    ) ?? null;
  }

  async togglePropertyLock({ propertyId, keyInstanceId = null, distanceM = 0, forceLocked = null }) {
    try {
      const data = await this._requestJson('/api/property/lock-toggle', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          propertyId,
          keyInstanceId,
          distanceM: Number(distanceM ?? 0),
          forceLocked
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async savePropertyCustomization({ propertyId, customization }) {
    try {
      const data = await this._requestJson('/api/property/customization', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          propertyId,
          customization
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  async updatePropertyPermissions({ propertyId, action = 'add', guestId, guestName, permissions }) {
    try {
      const data = await this._requestJson('/api/property/permissions', {
        method: 'POST',
        body: JSON.stringify({
          playerId: this.playerId,
          propertyId,
          action,
          guestId,
          guestName,
          permissions
        })
      });
      if (data.ok && data.snapshot) {
        this.snapshot = data.snapshot;
        this._emit();
      }
      return data;
    } catch (err) {
      return { ok: false, reason: err?.message || 'network_error' };
    }
  }

  getVehicleProximityInfo(vehicleController, playerController) {
    if (!vehicleController || !playerController) {
      return {
        distanceToCenterM: 999,
        trunkDistanceM: 999,
        nearVehicle: false,
        nearDriverDoor: false,
        nearRearTrunk: false,
        tailgateOpen: false,
        outsideVehicle: true,
        authorized: false,
        locked: false
      };
    }

    const foot = playerController.getFootPosition?.() ?? [0, 0, 0];
    const vehicle = vehicleController.vehicle;
    const center = vehicle.root.localToWorldPoint([0, 0.9, 0], this._scratchCenter);
    const trunkPt = vehicle.root.localToWorldPoint([0, 0.9, -2.35], this._scratchTrunk);

    const distCenter = Math.hypot(foot[0] - center[0], foot[2] - center[2]);
    const distTrunk = Math.hypot(foot[0] - trunkPt[0], foot[2] - trunkPt[2]);
    const nearDriver = vehicleController.interactions?.isDriverEntryAvailable?.(foot, 5.6) ?? false;
    const nearPassenger = vehicleController.interactions?.isPassengerEntryAvailable?.(foot, 5.6) ?? false;

    const closures = vehicleController.interactions?.closures;
    const upper = closures?.tailgateUpper;
    const lower = closures?.tailgateLower;
    const upperOpen = Boolean(upper && (upper.state === 'open' || upper.state === 'opening' || (upper.progress ?? 0) > 0.25));
    const lowerOpen = Boolean(lower && (lower.state === 'open' || lower.state === 'opening' || (lower.progress ?? 0) > 0.25));
    const tailgateOpen = Boolean(upperOpen || lowerOpen);

    const outsideVehicle = vehicleController.characterAdapter?.state === 'on_foot';
    const locked = Boolean(this.snapshot?.vehicle?.locked ?? vehicleController.isLocked?.());
    const authorized = this.snapshot?.vehicle?.authorized ?? vehicleController.isAuthorized?.() ?? true;

    return {
      distanceToCenterM: Number(distCenter.toFixed(2)),
      trunkDistanceM: Number(distTrunk.toFixed(2)),
      nearVehicle: distCenter <= 6.5,
      nearDriverDoor: nearDriver,
      nearPassengerDoor: nearPassenger,
      nearRearTrunk: distTrunk <= 3.6,
      tailgateOpen,
      outsideVehicle,
      authorized,
      locked
    };
  }

  getTrunkPhysicalContext(vehicleController, playerController) {
    const info = this.getVehicleProximityInfo(vehicleController, playerController);
    return {
      outsideVehicle: info.outsideVehicle,
      nearRearTrunk: info.nearRearTrunk,
      trunkDistanceM: info.trunkDistanceM,
      tailgateOpen: info.tailgateOpen
    };
  }

  canOpenTrunkInventory(vehicleController, playerController) {
    const info = this.getVehicleProximityInfo(vehicleController, playerController);
    if (!info.outsideVehicle) return { ok: false, reason: 'player_inside_vehicle', info };
    if (!info.nearRearTrunk) return { ok: false, reason: 'not_near_rear_trunk', info };
    if (info.locked) return { ok: false, reason: 'vehicle_locked', info };
    if (!info.authorized) return { ok: false, reason: 'unauthorized_trunk_access', info };
    if (!this.snapshot?.vehicle?.hasLinkedKey) return { ok: false, reason: 'missing_vehicle_key', info };
    if (!info.tailgateOpen) return { ok: false, reason: 'tailgate_closed', info };
    return { ok: true, reason: null, info };
  }

  isCanvasTapTargetingVehicle(tap, canvas, engine, vehicleController) {
    if (!tap || !canvas || !engine?._vpMatrix || !vehicleController?.vehicle?.root) return false;
    const rect = canvas.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) return false;

    const tapX = tap.clientX - rect.left;
    const tapY = tap.clientY - rect.top;
    const m = engine._vpMatrix;
    const root = vehicleController.vehicle.root;

    const minX = -1.12;
    const maxX = 1.12;
    const minY = 0.0;
    const maxY = 1.98;
    const minZ = -2.56;
    const maxZ = 2.56;

    const samplePoints = [
      [0, 0.95, 0],
      [minX, minY, minZ], [maxX, minY, minZ], [minX, maxY, minZ], [maxX, maxY, minZ],
      [minX, minY, maxZ], [maxX, minY, maxZ], [minX, maxY, maxZ], [maxX, maxY, maxZ]
    ];

    let sxMin = Infinity;
    let sxMax = -Infinity;
    let syMin = Infinity;
    let syMax = -Infinity;
    let anyInFront = false;

    for (let i = 0; i < samplePoints.length; i++) {
      const wp = root.localToWorldPoint(samplePoints[i], this._scratchCorner);
      const cw = m[3] * wp[0] + m[7] * wp[1] + m[11] * wp[2] + m[15];
      if (cw <= 0.1) continue;
      anyInFront = true;
      const cx = (m[0] * wp[0] + m[4] * wp[1] + m[8] * wp[2] + m[12]) / cw;
      const cy = (m[1] * wp[0] + m[5] * wp[1] + m[9] * wp[2] + m[13]) / cw;
      const px = (cx * 0.5 + 0.5) * rect.width;
      const py = (0.5 - cy * 0.5) * rect.height;
      if (px < sxMin) sxMin = px;
      if (px > sxMax) sxMax = px;
      if (py < syMin) syMin = py;
      if (py > syMax) syMax = py;
    }

    if (!anyInFront) return false;
    const pad = 12;
    return tapX >= sxMin - pad && tapX <= sxMax + pad && tapY >= syMin - pad && tapY <= syMax + pad;
  }
}
