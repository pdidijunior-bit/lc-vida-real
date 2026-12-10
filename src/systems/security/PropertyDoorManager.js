/**
 * Manages residential villa exterior portals (entrance/exit between exterior Talatona Vila Nobre
 * and on-demand interior stage) plus animated interior room doors.
 * Strictly isolated from GateController (which only controls perimeter vehicle gates).
 */
export class PropertyDoorManager {
  constructor(interiorRegistry, interiorLoader, audioEngine = null) {
    this.registry = interiorRegistry;
    this.loader = interiorLoader;
    this.audioEngine = audioEngine;
    this.nearbyProperty = null;
    this.nearbyExit = false;
    this.nearbyInteriorDoor = null;
    this._activePrompt = null;
    this._hydrateSavedCustomizations();
  }

  _hydrateSavedCustomizations() {
    if (typeof localStorage === 'undefined' || !this.registry) return;
    for (const prop of this.registry.getAllProperties()) {
      if (!prop.hasInterior) continue;
      try {
        const raw = localStorage.getItem(`lc_property_custom_${prop.propertyId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.registry.setCustomization(prop.propertyId, prop.ownerId, parsed);
        }
      } catch {
        // ignore storage errors
      }
    }
  }

  persistCustomizationLocally(propertyId, customization) {
    if (typeof localStorage === 'undefined' || !propertyId || !customization) return;
    try {
      localStorage.setItem(`lc_property_custom_${propertyId}`, JSON.stringify(customization));
    } catch {
      // ignore storage errors
    }
  }

  syncFromServerSnapshot(properties = []) {
    if (!Array.isArray(properties) || !this.registry) return;
    for (const sp of properties) {
      const local = this.registry.getProperty(sp.propertyId);
      if (!local) continue;
      if (typeof sp.locked === 'boolean') local.locked = sp.locked;
      if (Array.isArray(sp.guests)) {
        local.guests = sp.guests.map(g => ({ ...g, permissions: [...(g.permissions ?? [])] }));
      }
      if (sp.customization) {
        this.registry.setCustomization(local.propertyId, local.ownerId, sp.customization);
        this.persistCustomizationLocally(local.propertyId, local.customization);
        if (this.loader?.isLoaded(local.propertyId)) {
          this.loader.applyLiveCustomization(local.propertyId, local.customization);
        }
      }
    }
  }

  _worldToLocal(prop, pos) {
    if (!prop?.exteriorRef || !pos) return null;
    const [cx, , cz] = prop.exteriorRef.lotCenter;
    const rotY = prop.exteriorRef.rotationY ?? 0;
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const dx = pos[0] - cx;
    const dz = pos[2] - cz;
    return [dx * c - dz * s, pos[1], dx * s + dz * c];
  }

  findNearestExteriorDoor(pos, maxDist = 3.5) {
    if (!pos || !this.registry) return null;
    let best = null;
    let bestDistSq = maxDist * maxDist;
    const props = this.registry.getAllProperties();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      const dc = prop.doorway?.doorCenter;
      if (!dc) continue;
      if (Math.abs(pos[1] - dc[1]) > 2.4) continue;
      const dx = pos[0] - dc[0];
      const dz = pos[2] - dc[2];
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = { prop, distanceM: Math.sqrt(dSq) };
      }
    }
    return best;
  }

  update(dt, playerController) {
    this.loader?.update(dt);
    const pos = playerController?.getFootPosition?.() ?? null;
    if (!pos) {
      this.nearbyProperty = null;
      this.nearbyExit = false;
      this.nearbyInteriorDoor = null;
      this._activePrompt = null;
      return;
    }

    if (this.loader?.isLoaded()) {
      const active = this.loader.getActiveInterior();
      this.nearbyProperty = active.record;
      const localPos = this._worldToLocal(active.record, pos);
      const isOutsideEnvelope = Boolean(
        localPos &&
        (localPos[2] < -11.05 || localPos[0] < -16.2 || localPos[0] > 16.2 || localPos[2] > 24.0)
      );

      if (!isOutsideEnvelope) {
        const ex = active.interiorExitTriggerPos;
        const distExit = ex
          ? Math.hypot(pos[0] - ex[0], pos[2] - ex[2])
          : 999;
        const sameFloor = ex ? Math.abs(pos[1] - ex[1]) <= 2.2 : false;
        this.nearbyExit = sameFloor && distExit <= 2.5;

        if (this.nearbyExit) {
          this.nearbyInteriorDoor = null;
          this._activePrompt = {
            kind: 'property_door_exit',
            key: 'E',
            propertyId: active.propertyId,
            label: `Sair da Vivenda (${active.propertyId})`
          };
          return;
        }

        const door = this.loader.findNearestDoor(pos, 2.5);
        this.nearbyInteriorDoor = door;
        if (door) {
          this._activePrompt = {
            kind: 'interior_room_door',
            key: 'E',
            propertyId: active.propertyId,
            doorId: door.id,
            label: `${door.open ? 'Fechar' : 'Abrir'} ${door.label}`
          };
          return;
        }

        this._activePrompt = null;
        return;
      }
    }

    this.nearbyExit = false;
    this.nearbyInteriorDoor = null;
    const found = this.findNearestExteriorDoor(pos, 3.5);
    this.nearbyProperty = found?.prop ?? null;

    if (!found) {
      this._activePrompt = null;
      return;
    }

    const p = found.prop;
    let label;
    if (!p.hasInterior) {
      label = `Vivenda ${p.propertyId} · Casa ${p.houseNumber} (Em construção)`;
    } else if (p.locked) {
      label = `Entrar / Destrancar ${p.propertyId} (Trancada)`;
    } else {
      label = `Entrar na Vivenda ${p.propertyId}`;
    }

    this._activePrompt = {
      kind: 'property_door_enter',
      key: 'E',
      propertyId: p.propertyId,
      distanceM: Number(found.distanceM.toFixed(2)),
      locked: p.locked,
      hasInterior: p.hasInterior,
      label
    };
  }

  getActivePrompt() {
    return this._activePrompt;
  }

  useKeyOnNearestDoor(keyItem, playerController, userId = 'player_kairo_01') {
    const pos = playerController?.getFootPosition?.() ?? null;
    if (!pos) return { ok: false, reason: 'out_of_property_range' };

    let targetProp = null;
    let distanceM = 0;

    if (this.loader?.isLoaded()) {
      const active = this.loader.getActiveInterior();
      const ex = active.interiorExitTriggerPos;
      const distExit = ex ? Math.hypot(pos[0] - ex[0], pos[2] - ex[2]) : 999;
      const nearDoor = this.loader.findNearestDoor(pos, 3.6);
      if (Math.abs(pos[1] - (ex?.[1] ?? pos[1])) <= 2.4 && distExit <= 3.5) {
        targetProp = active.record;
        distanceM = distExit;
      } else if (nearDoor && nearDoor.requiresPropertyKey) {
        targetProp = active.record;
        distanceM = Math.hypot(pos[0] - nearDoor.worldPos[0], pos[2] - nearDoor.worldPos[2]);
      }
    }

    if (!targetProp) {
      const found = this.findNearestExteriorDoor(pos, 3.8);
      if (found) {
        targetProp = found.prop;
        distanceM = found.distanceM;
      } else {
        // Also support unified property key on nearby exterior garage doors
        let bestGarage = null;
        let bestDistSq = 4.2 * 4.2;
        for (const prop of this.registry.getAllProperties()) {
          for (const anchor of [prop.garage?.outsideTrigger, prop.garage?.doorCenter]) {
            if (!anchor || Math.abs(pos[1] - anchor[1]) > 2.6) continue;
            const dx = pos[0] - anchor[0];
            const dz = pos[2] - anchor[2];
            const dSq = dx * dx + dz * dz;
            if (dSq <= bestDistSq) {
              bestDistSq = dSq;
              bestGarage = { prop, distanceM: Math.sqrt(dSq) };
            }
          }
        }
        if (bestGarage) {
          targetProp = bestGarage.prop;
          distanceM = bestGarage.distanceM;
        }
      }
    }

    if (!targetProp) {
      return { ok: false, reason: 'out_of_property_range' };
    }

    const res = this.registry.toggleLock(targetProp.propertyId, {
      userId,
      keyItem
    });
    if (res.ok) {
      this.audioEngine?.playLockChime?.(res.locked);
    }
    return { ...res, distanceM };
  }

  enterProperty(propertyId, playerController, userId = 'player_kairo_01', keyItems = []) {
    const check = this.registry.canEnter(propertyId, userId, keyItems);
    if (!check.ok) {
      return check;
    }

    const prop = check.property;
    const mounted = this.loader.mountInterior(prop.propertyId, {
      returnWorldPos: prop.doorway.exitStand,
      returnWorldYaw: prop.doorway.outwardYaw,
      skipOcclusion: false
    });
    if (!mounted.ok) return mounted;

    if (playerController?.teleport) {
      playerController.teleport(
        mounted.interior.interiorSpawnPos,
        mounted.interior.interiorSpawnYaw
      );
    }
    this.audioEngine?.playGateMotor?.();
    return {
      ok: true,
      action: 'entered',
      propertyId: prop.propertyId,
      interior: mounted.interior
    };
  }

  exitProperty(playerController) {
    const res = this.loader.unmountInterior();
    if (!res.ok || !res.unloaded) return { ok: false, reason: 'not_inside_property' };
    if (playerController?.teleport && res.returnWorldPos) {
      playerController.teleport(res.returnWorldPos, res.returnWorldYaw ?? 0);
    }
    return {
      ok: true,
      action: 'exited',
      ...res
    };
  }

  interactWithPrompt(playerController, userId = 'player_kairo_01', keyItems = []) {
    const prompt = this._activePrompt;
    if (!prompt) return { ok: false, reason: 'no_prompt' };

    if (prompt.kind === 'property_door_exit') {
      return this.exitProperty(playerController);
    }
    if (prompt.kind === 'interior_room_door') {
      const pos = playerController?.getFootPosition?.();
      const res = this.loader.tryToggleNearestDoor(pos, 2.6, { userId, keyItems });
      if (!res?.ok) {
        return { ok: false, reason: res?.reason || 'door_not_found' };
      }
      this.audioEngine?.playDoorLatch?.(res.door.open);
      return {
        ok: true,
        action: 'door_toggled',
        doorId: res.door.id,
        open: res.door.open,
        label: res.door.label
      };
    }
    if (prompt.kind === 'property_door_enter') {
      return this.enterProperty(prompt.propertyId, playerController, userId, keyItems);
    }
    return { ok: false, reason: 'unknown_prompt' };
  }

  dispose() {
    this.loader?.unmountInterior?.();
    this.nearbyProperty = null;
    this.nearbyInteriorDoor = null;
    this._activePrompt = null;
  }
}
