/**
 * Orquestra o sistema de segurança residencial das 412 vivendas:
 * - Deteta proximidade ao leitor/portão de entrada de veículos (`gate_veh`)
 * - Atualiza o controlador dos portões duplos deslizantes
 * - Fornece o comando de interação [E] para abrir o painel metálico de segurança
 */
export class AccessManager {
  constructor(propertySecurity, gateController) {
    this.propertySecurity = propertySecurity;
    this.gateController = gateController;
    this.nearbyGate = null;
  }

  update(dt, playerController, vehicleController = null) {
    const playerPos = playerController?.getFootPosition?.() ?? null;
    const vehCtrl = vehicleController?.isControllingVehicle?.() ? vehicleController : null;
    const vehPos = vehCtrl?.vehicle?.root?.position ?? vehicleController?.vehicle?.root?.position ?? null;

    this.gateController.update(dt, playerPos, vehPos);

    const probePos = vehCtrl ? vehPos : playerPos;
    const maxDist = vehCtrl ? 6.8 : 4.2;
    this.nearbyGate = probePos ? this._findNearestKeypad(probePos, maxDist) : null;
  }

  _findNearestKeypad(pos, maxDist) {
    let best = null;
    let bestDistSq = maxDist * maxDist;
    for (const gate of this.gateController.gates.values()) {
      const kw = gate.keypadWorld;
      const dx = pos[0] - kw[0];
      const dz = pos[2] - kw[2];
      const dSq = dx * dx + dz * dz;
      if (dSq <= bestDistSq) {
        bestDistSq = dSq;
        best = gate;
      } else {
        // Também permite detetar próximo do centro do portão ao conduzir o LC200
        const gx = pos[0] - gate.worldCenter[0];
        const gz = pos[2] - gate.worldCenter[2];
        const gSq = gx * gx + gz * gz;
        if (gSq <= bestDistSq) {
          bestDistSq = gSq;
          best = gate;
        }
      }
    }
    return best;
  }

  getActivePrompt() {
    if (!this.nearbyGate) return null;
    const info = this.propertySecurity.getPublicInfo(this.nearbyGate.propertyId);
    return {
      kind: 'property_security',
      key: 'E',
      label: `Painel da Residência · ${info?.houseNumber ?? this.nearbyGate.propertyId}`,
      propertyId: this.nearbyGate.propertyId
    };
  }
}
