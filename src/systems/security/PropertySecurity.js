/**
 * Segurança Residencial por Propriedade (412 Vivendas em Talatona Vila Nobre).
 * - Hashing SHA-256 síncrono com salt único aleatório por vivenda (`salt:hash`)
 * - Nenhuma senha em texto puro nem senha mestra global
 * - Estados: UNCONFIGURED | SETTING_PASSWORD | PASSWORD_CONFIGURED | ACCESS_GRANTED | ACCESS_DENIED
 */

export const PROPERTY_SECURITY_STATES = Object.freeze({
  UNCONFIGURED: 'UNCONFIGURED',
  SETTING_PASSWORD: 'SETTING_PASSWORD',
  PASSWORD_CONFIGURED: 'PASSWORD_CONFIGURED',
  ACCESS_GRANTED: 'ACCESS_GRANTED',
  ACCESS_DENIED: 'ACCESS_DENIED'
});

const RESIDENT_NAMES = [
  'Mateus Silva', 'Ana Domingos', 'Joana Sebastião', 'Carlos Nzinga',
  'Helena Manuel', 'Paulo Bento', 'Beatriz Gaspar', 'Diogo Fernando',
  'Mariana Neto', 'Ricardo Tavares', 'Teresa Costa', 'Filipe António',
  'Sofia Mendes', 'Bruno Mateus', 'Cláudia Baptista', 'Henrique Lopes'
];

// Implementação pura síncrona SHA-256 (compatível com Browser e Node ESM)
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
]);

export function sha256Hex(message) {
  const utf8 = new TextEncoder().encode(String(message));
  const bitLen = utf8.length * 8;
  const padLen = ((utf8.length + 9 + 63) & ~63);
  const buf = new Uint8Array(padLen);
  buf.set(utf8);
  buf[utf8.length] = 0x80;
  const view = new DataView(buf.buffer);
  view.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(padLen - 4, bitLen >>> 0, false);

  let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
  let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
  const w = new Uint32Array(64);

  for (let off = 0; off < padLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
      const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }
    let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ ((~e) & g);
      const temp1 = (h + S1 + ch + K256[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + temp1) >>> 0;
      d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
    }
    h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map(n => n.toString(16).padStart(8, '0'))
    .join('');
}

export function generateSaltHex(bytes = 12) {
  const arr = new Uint8Array(bytes);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, b => b.toString(16).padStart(2, '0')).join('');
}

export function hashPasswordSalted(pin, salt, propertyId) {
  return sha256Hex(`${salt}:${propertyId}:${pin}`);
}

export class PropertySecurity {
  constructor(options = {}) {
    this.properties = new Map();
    this.playerHomeLotId = options.playerHomeLotId ?? null;
  }

  registerLots(lots = [], playerSpawnPos = [-281.2, 0.14, -205.0], playerId = 'player_kairo_01', playerName = 'Kairo') {
    if (!lots.length) return;
    // Escolhe a vivenda mais próxima do ponto de entrada do jogador como residência de Kairo
    let nearestLot = lots[0];
    let bestDistSq = Infinity;
    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      const dx = (lot.cx ?? 0) - playerSpawnPos[0];
      const dz = (lot.cz ?? 0) - playerSpawnPos[2];
      const dSq = dx * dx + dz * dz;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        nearestLot = lot;
      }
    }
    this.playerHomeLotId = nearestLot?.villaId ?? nearestLot?.lotId ?? 'V1';

    for (let i = 0; i < lots.length; i++) {
      const lot = lots[i];
      const propId = lot.villaId ?? lot.lotId ?? `L${i}`;
      const isPlayerHome = propId === this.playerHomeLotId;
      const ownerId = isPlayerHome ? playerId : `resident_${propId}`;
      const ownerName = isPlayerHome ? playerName : RESIDENT_NAMES[i % RESIDENT_NAMES.length];

      if (isPlayerHome) {
        this.properties.set(propId, {
          propertyId: propId,
          houseNumber: lot.houseNumber ?? lot.mailbox?.houseNumber ?? `Casa ${i + 1}`,
          ownerId,
          ownerName,
          passwordSalt: null,
          passwordHash: null,
          pendingPin: null,
          state: PROPERTY_SECURITY_STATES.UNCONFIGURED,
          doorbellLog: [],
          lastAttemptAt: 0
        });
      } else {
        // Outras vivendas possuem senha privada própria com salt único (nunca exposta)
        const salt = generateSaltHex(12);
        const privateCode = String(1000 + ((i * 7919 + 3571) % 9000));
        this.properties.set(propId, {
          propertyId: propId,
          houseNumber: lot.houseNumber ?? lot.mailbox?.houseNumber ?? `Casa ${i + 1}`,
          ownerId,
          ownerName,
          passwordSalt: salt,
          passwordHash: hashPasswordSalted(privateCode, salt, propId),
          pendingPin: null,
          state: PROPERTY_SECURITY_STATES.PASSWORD_CONFIGURED,
          doorbellLog: [],
          lastAttemptAt: 0
        });
      }
    }
  }

  getProperty(propertyId) {
    return this.properties.get(propertyId) ?? null;
  }

  getPublicInfo(propertyId, requesterId = 'player_kairo_01') {
    const p = this.properties.get(propertyId);
    if (!p) return null;
    return {
      propertyId: p.propertyId,
      houseNumber: p.houseNumber,
      ownerName: p.ownerName,
      isOwner: p.ownerId === requesterId,
      configured: Boolean(p.passwordHash),
      state: p.state,
      doorbellCount: p.doorbellLog.length
    };
  }

  beginOrSetPassword(propertyId, requesterId, pin) {
    const p = this.properties.get(propertyId);
    if (!p) return { ok: false, reason: 'property_not_found' };
    if (p.ownerId !== requesterId) return { ok: false, reason: 'not_property_owner' };
    const clean = String(pin ?? '').replace(/\D/g, '');
    if (clean.length < 4 || clean.length > 8) {
      return { ok: false, reason: 'invalid_pin_length' };
    }

    if (p.state === PROPERTY_SECURITY_STATES.UNCONFIGURED || !p.pendingPin) {
      p.pendingPin = clean;
      p.state = PROPERTY_SECURITY_STATES.SETTING_PASSWORD;
      return {
        ok: true,
        step: 'confirm',
        state: p.state
      };
    }

    if (p.pendingPin !== clean) {
      p.pendingPin = null;
      p.state = p.passwordHash ? PROPERTY_SECURITY_STATES.PASSWORD_CONFIGURED : PROPERTY_SECURITY_STATES.UNCONFIGURED;
      return {
        ok: false,
        reason: 'pin_confirmation_mismatch',
        state: p.state
      };
    }

    const salt = generateSaltHex(12);
    p.passwordSalt = salt;
    p.passwordHash = hashPasswordSalted(clean, salt, propertyId);
    p.pendingPin = null;
    p.state = PROPERTY_SECURITY_STATES.PASSWORD_CONFIGURED;

    return {
      ok: true,
      step: 'configured',
      state: p.state
    };
  }

  setPasswordDirect(propertyId, requesterId, pin) {
    const p = this.properties.get(propertyId);
    if (!p) return { ok: false, reason: 'property_not_found' };
    if (p.ownerId !== requesterId) return { ok: false, reason: 'not_property_owner' };
    const clean = String(pin ?? '').replace(/\D/g, '');
    if (clean.length < 4 || clean.length > 8) {
      return { ok: false, reason: 'invalid_pin_length' };
    }
    const salt = generateSaltHex(12);
    p.passwordSalt = salt;
    p.passwordHash = hashPasswordSalted(clean, salt, propertyId);
    p.pendingPin = null;
    p.state = PROPERTY_SECURITY_STATES.PASSWORD_CONFIGURED;
    return { ok: true, state: p.state };
  }

  verifyPassword(propertyId, pin) {
    const p = this.properties.get(propertyId);
    if (!p) return { ok: false, granted: false, reason: 'property_not_found' };
    if (!p.passwordHash || !p.passwordSalt) {
      return { ok: false, granted: false, reason: 'password_not_configured', state: p.state };
    }
    const clean = String(pin ?? '').replace(/\D/g, '');
    const candidateHash = hashPasswordSalted(clean, p.passwordSalt, propertyId);
    const matches = candidateHash === p.passwordHash;
    p.state = matches ? PROPERTY_SECURITY_STATES.ACCESS_GRANTED : PROPERTY_SECURITY_STATES.ACCESS_DENIED;
    return {
      ok: matches,
      granted: matches,
      reason: matches ? 'access_granted' : 'wrong_password',
      state: p.state
    };
  }

  ringDoorbell(propertyId, visitorName = 'Visitante', nowMs = Date.now()) {
    const p = this.properties.get(propertyId);
    if (!p) return { ok: false, reason: 'property_not_found' };
    const entry = {
      visitorName,
      at: nowMs
    };
    p.doorbellLog.push(entry);
    if (p.doorbellLog.length > 25) p.doorbellLog.shift();
    return {
      ok: true,
      ownerName: p.ownerName,
      propertyId: p.propertyId,
      entry
    };
  }
}
