/**
 * Coordinates Private Integrated Garages across all 412 Talatona Vila Nobre villas (Y = 0):
 * - Opens/closes animated sectional overhead garage doors via unified Property Master Key
 * - Drives real vehicles physically in/out preserving exact vehicle identity (id, fuel, health, trunk)
 * - Enforces bay occupancy cap (maxBays = 1) and anti-crush threshold safety
 * - Dynamically toggles interior city occlusion when transitioning between driveway & interior bay
 */
export class GarageManager {
  constructor(interiorRegistry, interiorLoader, collisionSystem = null, audioEngine = null) {
    this.registry = interiorRegistry;
    this.loader = interiorLoader;
    this.collisionSystem = collisionSystem;
    this.audioEngine = audioEngine;
    this.nearbyGarage = null;
    this._activePrompt = null;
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

  _getVehicleId(vehicleController) {
    const v = vehicleController?.vehicle;
    return v?.id ?? v?.spec?.id ?? v?.spec?.model ?? 'lc200_vxr_01';
  }

  _getVehiclePos(vehicleController) {
    return (
      vehicleController?.physics?.state?.position ??
      vehicleController?.vehicle?.root?.position ??
      null
    );
  }

  findNearestGarage(pos, maxDist = 4.6) {
    if (!pos || !this.registry) return null;
    let best = null;
    let bestDistSq = maxDist * maxDist;
    const props = this.registry.getAllProperties();
    for (let i = 0; i < props.length; i++) {
      const prop = props[i];
      const g = prop.garage;
      if (!prop.hasGarage || !g) continue;
      for (const anchor of [g.outsideTrigger, g.doorCenter]) {
        if (!anchor) continue;
        if (Math.abs(pos[1] - anchor[1]) > 2.6) continue;
        const dx = pos[0] - anchor[0];
        const dz = pos[2] - anchor[2];
        const dSq = dx * dx + dz * dz;
        if (dSq <= bestDistSq) {
          bestDistSq = dSq;
          best = { prop, distanceM: Math.sqrt(dSq) };
        }
      }
    }
    return best;
  }

  authorizeGarageAccess(propertyId, userId = 'player_kairo_01', keyItems = []) {
    const prop = this.registry?.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };
    if (!prop.hasGarage) return { ok: false, reason: 'garage_not_built' };
    if (!prop.locked) return { ok: true, property: prop };

    const authorized =
      this.registry.hasAccess(prop.propertyId, userId, 'garage') ||
      this.registry.hasAccess(prop.propertyId, userId, 'enter');
    if (!authorized) {
      return { ok: false, reason: 'unauthorized_property_access' };
    }

    const keys = Array.isArray(keyItems) ? keyItems : [];
    const matchingKey = keys.find(k => this.registry.matchesPropertyKey(prop.propertyId, k));
    if (!matchingKey) {
      const hasWrongKey = keys.some(k => k && k.category === 'key' && k.propertyId);
      return {
        ok: false,
        reason: hasWrongKey ? 'wrong_property_key' : 'property_locked'
      };
    }

    return { ok: true, property: prop, unlockedViaKey: matchingKey };
  }

  _isThresholdObstructed(prop, playerController = null, vehicleController = null) {
    const pPos = playerController?.getFootPosition?.() ?? null;
    const vPos = this._getVehiclePos(vehicleController);
    for (const pos of [pPos, vPos]) {
      const local = this._worldToLocal(prop, pos);
      if (!local) continue;
      if (local[0] >= 5.0 && local[0] <= 13.2 && local[2] >= -12.3 && local[2] <= -9.7) {
        return true;
      }
    }
    return false;
  }

  toggleGarageDoor(
    propertyId,
    {
      userId = 'player_kairo_01',
      keyItems = [],
      forceOpen = null,
      skipOcclusion = true,
      playerController = null,
      vehicleController = null
    } = {}
  ) {
    const prop = this.registry?.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };

    const nextOpen = typeof forceOpen === 'boolean' ? forceOpen : !prop.garageState.doorOpen;
    if (nextOpen) {
      const auth = this.authorizeGarageAccess(prop.propertyId, userId, keyItems);
      if (!auth.ok) return auth;
    } else if (this._isThresholdObstructed(prop, playerController, vehicleController)) {
      return { ok: false, reason: 'garage_door_obstructed' };
    }

    prop.garageState.doorOpen = nextOpen;

    if (nextOpen && !this.loader?.isLoaded(prop.propertyId)) {
      const mounted = this.loader?.mountInterior?.(prop.propertyId, {
        returnWorldPos: prop.doorway?.exitStand,
        returnWorldYaw: prop.doorway?.outwardYaw,
        skipOcclusion
      });
      if (mounted && !mounted.ok) return mounted;
    }

    const active = this.loader?.isLoaded(prop.propertyId) ? this.loader.getActiveInterior() : null;
    if (active?.garageDoor) {
      active.garageDoor.setOpen(nextOpen);
    }

    this.audioEngine?.playGateMotor?.();
    return {
      ok: true,
      action: nextOpen ? 'garage_opened' : 'garage_closed',
      propertyId: prop.propertyId,
      doorOpen: nextOpen,
      garageDoor: active?.garageDoor ?? null
    };
  }

  parkVehicleInGarage(
    propertyId,
    vehicleController,
    { userId = 'player_kairo_01', keyItems = [], alignToBay = false } = {}
  ) {
    const prop = this.registry?.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };
    if (!prop.hasGarage || !prop.garage) return { ok: false, reason: 'garage_not_built' };
    if (!vehicleController?.vehicle) return { ok: false, reason: 'vehicle_not_found' };

    if (!prop.garageState.doorOpen) {
      const auth = this.authorizeGarageAccess(prop.propertyId, userId, keyItems);
      if (!auth.ok) return auth;
    }

    const vehicle = vehicleController.vehicle;
    const vehicleId = this._getVehicleId(vehicleController);
    const occ = prop.garageState.occupantVehicleIds;
    const maxBays = prop.garageState.maxBays ?? 1;

    if (occ.length >= maxBays && !occ.includes(vehicleId)) {
      return {
        ok: false,
        reason: 'garage_bay_occupied',
        occupantVehicleIds: [...occ]
      };
    }

    if (!this.loader?.isLoaded(prop.propertyId)) {
      this.loader?.mountInterior?.(prop.propertyId, {
        returnWorldPos: prop.doorway?.exitStand,
        returnWorldYaw: prop.doorway?.outwardYaw,
        skipOcclusion: true
      });
    }

    if (alignToBay && vehicleController.physics?.state) {
      const st = vehicleController.physics.state;
      const [px, py, pz] = prop.garage.parkSpot;
      st.position[0] = px;
      st.position[1] = py;
      st.position[2] = pz;
      st.prevPosition[0] = px;
      st.prevPosition[1] = py;
      st.prevPosition[2] = pz;
      st.velocity[0] = 0;
      st.velocity[1] = 0;
      st.velocity[2] = 0;
      st.speedMps = 0;
      st.forwardSpeedMps = 0;
      st.lateralSpeedMps = 0;
      st.yaw = prop.garage.inwardYaw;
      st.prevYaw = prop.garage.inwardYaw;
      st.yawRate = 0;
      vehicle.syncVisualState?.(0, st);
    }

    if (!occ.includes(vehicleId)) {
      occ.push(vehicleId);
    }
    vehicle.parkedInGarageId = prop.propertyId;

    return {
      ok: true,
      propertyId: prop.propertyId,
      vehicle,
      vehicleId,
      occupantVehicleIds: [...occ]
    };
  }

  exitVehicleFromGarage(propertyId, vehicleController) {
    const prop = this.registry?.getProperty(propertyId);
    if (!prop) return { ok: false, reason: 'property_not_found' };
    const vehicle = vehicleController?.vehicle ?? null;
    const vehicleId = this._getVehicleId(vehicleController);
    const occ = prop.garageState.occupantVehicleIds;
    const idx = occ.indexOf(vehicleId);
    if (idx >= 0) occ.splice(idx, 1);
    if (vehicle && vehicle.parkedInGarageId === prop.propertyId) {
      vehicle.parkedInGarageId = null;
    }
    return {
      ok: true,
      propertyId: prop.propertyId,
      vehicle,
      vehicleId,
      occupantVehicleIds: [...occ]
    };
  }

  useKeyOnNearestGarage(keyItem, playerController, vehicleController = null, userId = 'player_kairo_01') {
    const driving = Boolean(vehicleController?.isControllingVehicle?.());
    const pos = driving
      ? this._getVehiclePos(vehicleController)
      : (playerController?.getFootPosition?.() ?? null);
    if (!pos) return { ok: false, reason: 'not_near_garage' };

    const found = this.findNearestGarage(pos, driving ? 7.6 : 4.2);
    if (!found) {
      return { ok: false, reason: 'not_near_garage' };
    }

    const res = this.registry.toggleLock(found.prop.propertyId, {
      userId,
      keyItem
    });
    if (res.ok) {
      this.audioEngine?.playLockChime?.(res.locked);
    }
    return { ...res, distanceM: found.distanceM };
  }

  _isInsideBayLocal(localPos) {
    if (!localPos) return false;
    return (
      localPos[0] >= 5.2 &&
      localPos[0] <= 13.0 &&
      localPos[2] >= -10.8 &&
      localPos[2] <= -3.5
    );
  }

  _isInsideHouseOrYardLocal(localPos) {
    if (!localPos) return false;
    const inHouseEnvelope =
      localPos[0] >= -16.2 &&
      localPos[0] <= 16.2 &&
      localPos[2] >= -11.15 &&
      localPos[2] <= 15.2;
    const inRearGarden =
      localPos[0] >= -27.4 &&
      localPos[0] <= 27.4 &&
      localPos[2] >= 14.5 &&
      localPos[2] <= 24.0;
    return inHouseEnvelope || inRearGarden;
  }

  update(_dt, playerController, vehicleController = null) {
    const driving = Boolean(vehicleController?.isControllingVehicle?.());
    const playerPos = playerController?.getFootPosition?.() ?? null;
    const vehPos = this._getVehiclePos(vehicleController);
    const probePos = driving ? vehPos : playerPos;

    const active = this.loader?.getActiveInterior?.() ?? null;
    if (active) {
      const prop = active.record;
      const localVeh = this._worldToLocal(prop, vehPos);
      const localPlayer = this._worldToLocal(prop, playerPos);
      const vehicleId = vehicleController?.vehicle ? this._getVehicleId(vehicleController) : null;
      const occ = prop.garageState.occupantVehicleIds;

      if (vehicleId && localVeh) {
        if (this._isInsideBayLocal(localVeh)) {
          if (occ.length < (prop.garageState.maxBays ?? 1) && !occ.includes(vehicleId)) {
            occ.push(vehicleId);
          }
          if (occ.includes(vehicleId) && vehicleController.vehicle) {
            vehicleController.vehicle.parkedInGarageId = prop.propertyId;
          }
        } else if (
          occ.includes(vehicleId) &&
          (localVeh[2] < -11.6 || localVeh[0] < 4.5 || localVeh[0] > 13.8 || localVeh[2] > -2.5)
        ) {
          this.exitVehicleFromGarage(prop.propertyId, vehicleController);
        }
      }

      // Dynamic occlusion culling: active when inside private house/garden or seated inside garage bay
      const actorLocal = driving ? localVeh : localPlayer;
      const insidePrivate = driving
        ? this._isInsideBayLocal(actorLocal)
        : this._isInsideHouseOrYardLocal(actorLocal);
      this.loader.setOcclusionActive(insidePrivate);

      // Auto-unmount empty closed villa once player leaves lot bounds cleanly
      const actorFarOutside =
        actorLocal &&
        (Math.abs(actorLocal[0]) > 32 || actorLocal[2] < -28 || actorLocal[2] > 28);
      if (
        actorFarOutside &&
        !prop.garageState.doorOpen &&
        occ.length === 0 &&
        (active.garageDoor?.angle ?? 0) <= 0.02
      ) {
        this.loader.unmountInterior();
      }
    }

    if (!probePos) {
      this.nearbyGarage = null;
      this._activePrompt = null;
      return;
    }

    const found = this.findNearestGarage(probePos, driving ? 6.2 : 3.8);
    this.nearbyGarage = found?.prop ?? null;
    if (!found) {
      this._activePrompt = null;
      return;
    }

    const p = found.prop;
    // When on foot inside the garage right next to garage_main_door, let PropertyDoorManager's
    // interior door prompt own [E] to avoid duplicate prompts unless player is outside or driving.
    const localProbe = this._worldToLocal(p, probePos);
    const onExteriorSide = !localProbe || localProbe[2] <= -10.85;
    if (!driving && this.loader?.isLoaded(p.propertyId) && !onExteriorSide) {
      this._activePrompt = null;
      return;
    }

    const isOpen = Boolean(p.garageState.doorOpen);
    const actionLabel = isOpen
      ? `Fechar Portão da Garagem · ${p.propertyId}`
      : p.locked
        ? `Abrir Portão da Garagem · ${p.propertyId} (Chave)`
        : `Abrir Portão da Garagem · ${p.propertyId}`;

    this._activePrompt = {
      kind: isOpen ? 'garage_door_close' : 'garage_door_open',
      key: 'E',
      propertyId: p.propertyId,
      distanceM: Number(found.distanceM.toFixed(2)),
      doorOpen: isOpen,
      locked: p.locked,
      label: actionLabel
    };
  }

  getActivePrompt() {
    return this._activePrompt;
  }

  interactWithPrompt(playerController, vehicleController = null, userId = 'player_kairo_01', keyItems = []) {
    const prompt = this._activePrompt;
    if (!prompt) return { ok: false, reason: 'no_prompt' };
    return this.toggleGarageDoor(prompt.propertyId, {
      userId,
      keyItems,
      forceOpen: prompt.kind === 'garage_door_open',
      skipOcclusion: true,
      playerController,
      vehicleController
    });
  }

  dispose() {
    this.nearbyGarage = null;
    this._activePrompt = null;
  }
}
