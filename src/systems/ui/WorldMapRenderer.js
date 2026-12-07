import { WORLD_CONFIG } from '../../world/talatona-vila-nobre/WorldConfig.js';
import { URBAN_FACILITIES } from '../../world/talatona-vila-nobre/planning/UrbanLayout.js';

const FACILITY_COLOR_MAP = Object.freeze({
  government_facility: '#f59e0b',
  law_enforcement_facility: '#3b82f6',
  hospital: '#ef4444',
  healthcare_facility: '#10b981',
  religious_facility: '#c084fc',
  hypermarket: '#f97316',
  commercial_store: '#06b6d4',
  commercial_automotive: '#eab308',
  food_and_leisure: '#ec4899'
});

const FACILITY_TAG_MAP = Object.freeze({
  government_facility: 'ADM',
  law_enforcement_facility: 'PVT',
  hospital: 'H',
  healthcare_facility: 'C',
  religious_facility: 'I',
  hypermarket: 'M',
  commercial_store: 'L',
  commercial_automotive: 'A',
  food_and_leisure: 'B'
});

export function worldToMinimap(wx, wz, playerX, playerZ, canvasSize, radiusMeters = 260) {
  const half = canvasSize * 0.5;
  const scale = half / radiusMeters;
  // North = -Z (up), South = +Z (down), West = -X (left), East = +X (right)
  return {
    x: half + (wx - playerX) * scale,
    y: half + (wz - playerZ) * scale,
    scale
  };
}

export function worldToFullMap(wx, wz, width, height, view = { centerX: 0, centerZ: 0, zoom: 1 }) {
  const wb = WORLD_CONFIG.worldBounds;
  const worldW = wb.maxX - wb.minX;
  const worldH = wb.maxZ - wb.minZ;
  const baseScale = Math.min((width - 28) / worldW, (height - 28) / worldH);
  const scale = baseScale * (view.zoom ?? 1);
  return {
    x: width * 0.5 + (wx - (view.centerX ?? 0)) * scale,
    y: height * 0.5 + (wz - (view.centerZ ?? 0)) * scale,
    scale
  };
}

export function getPlayerHeadingAngleOnMap(facingYaw) {
  // Character forward in world is [sin(yaw), cos(yaw)].
  // Map canvas axes: +X = East (+wx), -Y = North (-wz).
  // When facing North (sin=0, cos=-1), angle = 0 (up).
  const fwdX = Math.sin(facingYaw);
  const fwdZ = Math.cos(facingYaw);
  return Math.atan2(fwdX, -fwdZ);
}

export class WorldMapRenderer {
  static drawMinimap(ctx, size, playerX, playerZ, facingYaw, options = {}) {
    if (!ctx) return;
    const radiusMeters = options.radiusMeters ?? 260;
    const half = size * 0.5;
    const scale = half / radiusMeters;

    ctx.save();
    ctx.clearRect(0, 0, size, size);

    // Circular mask & deep slate ground
    ctx.beginPath();
    ctx.arc(half, half, half - 1, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#0f1823';
    ctx.fillRect(0, 0, size, size);

    const toPx = (wx, wz) => [
      half + (wx - playerX) * scale,
      half + (wz - playerZ) * scale
    ];

    // World boundary frame
    const wb = WORLD_CONFIG.worldBounds;
    const [bx0, bz0] = toPx(wb.minX, wb.minZ);
    const [bx1, bz1] = toPx(wb.maxX, wb.maxZ);
    ctx.fillStyle = '#152232';
    ctx.fillRect(bx0, bz0, bx1 - bx0, bz1 - bz0);

    // Urban residential blocks (subtle blueprint grid between roads)
    const xRoads = WORLD_CONFIG.road.xRoads;
    const zRoads = WORLD_CONFIG.road.zRoads;
    ctx.fillStyle = 'rgba(34, 52, 72, 0.72)';
    for (let xi = 0; xi < xRoads.length - 1; xi++) {
      for (let zi = 0; zi < zRoads.length - 1; zi++) {
        const [rx0, rz0] = toPx(xRoads[xi] + 20, zRoads[zi] + 18);
        const [rx1, rz1] = toPx(xRoads[xi + 1] - 20, zRoads[zi + 1] - 18);
        ctx.fillRect(rx0, rz0, Math.max(0, rx1 - rx0), Math.max(0, rz1 - rz0));
      }
    }

    // Real roads from WORLD_CONFIG
    for (const rx of xRoads) {
      const rw = WORLD_CONFIG.road.mainX.includes(rx) ? WORLD_CONFIG.road.mainWidth : WORLD_CONFIG.road.secondaryWidth;
      const [px] = toPx(rx, playerZ);
      const pw = Math.max(2.5, rw * scale);
      ctx.fillStyle = WORLD_CONFIG.road.mainX.includes(rx) ? '#3b4a5e' : '#2a3748';
      ctx.fillRect(px - pw * 0.5, 0, pw, size);
      if (WORLD_CONFIG.road.mainX.includes(rx)) {
        ctx.fillStyle = 'rgba(224, 180, 87, 0.55)';
        ctx.fillRect(px - 0.6, 0, 1.2, size);
      }
    }
    for (const rz of zRoads) {
      const rw = WORLD_CONFIG.road.mainZ.includes(rz) ? WORLD_CONFIG.road.mainWidth : WORLD_CONFIG.road.secondaryWidth;
      const [, py] = toPx(playerX, rz);
      const ph = Math.max(2.5, rw * scale);
      ctx.fillStyle = WORLD_CONFIG.road.mainZ.includes(rz) ? '#3b4a5e' : '#2a3748';
      ctx.fillRect(0, py - ph * 0.5, size, ph);
      if (WORLD_CONFIG.road.mainZ.includes(rz)) {
        ctx.fillStyle = 'rgba(224, 180, 87, 0.55)';
        ctx.fillRect(0, py - 0.6, size, 1.2);
      }
    }

    // Facilities footprints & category badges
    const facilities = options.facilities ?? URBAN_FACILITIES;
    ctx.font = '700 8px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < facilities.length; i++) {
      const f = facilities[i];
      const [fx, fy] = toPx(f.position.x, f.position.z);
      if (fx < -24 || fx > size + 24 || fy < -24 || fy > size + 24) continue;
      const col = FACILITY_COLOR_MAP[f.type] ?? '#e0b457';
      const pb = f.parcelBounds;
      if (pb) {
        const [p0, q0] = toPx(pb.minX, pb.minZ);
        const [p1, q1] = toPx(pb.maxX, pb.maxZ);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(p0, q0, p1 - p0, q1 - q0);
      }
      ctx.beginPath();
      ctx.arc(fx, fy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#0a1018';
      ctx.stroke();
      ctx.fillStyle = '#081018';
      ctx.fillText(FACILITY_TAG_MAP[f.type] ?? '•', fx, fy + 0.4);
    }

    // North marker at top edge
    ctx.fillStyle = 'rgba(10, 16, 24, 0.78)';
    ctx.beginPath();
    ctx.arc(half, 10, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0b457';
    ctx.font = '800 8px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('N', half, 10.4);

    // Live player chevron at exact center oriented by real facingYaw
    const heading = getPlayerHeadingAngleOnMap(facingYaw);
    ctx.translate(half, half);
    ctx.rotate(heading);
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fillStyle = '#fde68a';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#0f172a';
    ctx.stroke();

    ctx.restore();
  }

  static drawFullMap(ctx, width, height, playerX, playerZ, facingYaw, view = {}, options = {}) {
    if (!ctx) return;
    const zoom = view.zoom ?? 1;
    const centerX = view.centerX ?? 0;
    const centerZ = view.centerZ ?? 0;

    ctx.save();
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#0b121b';
    ctx.fillRect(0, 0, width, height);

    const toPx = (wx, wz) => worldToFullMap(wx, wz, width, height, { centerX, centerZ, zoom });
    const wb = WORLD_CONFIG.worldBounds;
    const pTL = toPx(wb.minX, wb.minZ);
    const pBR = toPx(wb.maxX, wb.maxZ);
    ctx.fillStyle = '#121d2b';
    ctx.fillRect(pTL.x, pTL.y, pBR.x - pTL.x, pBR.y - pTL.y);
    ctx.strokeStyle = 'rgba(224, 180, 87, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pTL.x, pTL.y, pBR.x - pTL.x, pBR.y - pTL.y);

    const scale = pTL.scale;
    const xRoads = WORLD_CONFIG.road.xRoads;
    const zRoads = WORLD_CONFIG.road.zRoads;

    // Residential block cells
    ctx.fillStyle = 'rgba(32, 50, 70, 0.65)';
    for (let xi = 0; xi < xRoads.length - 1; xi++) {
      for (let zi = 0; zi < zRoads.length - 1; zi++) {
        const a = toPx(xRoads[xi] + 18, zRoads[zi] + 16);
        const b = toPx(xRoads[xi + 1] - 18, zRoads[zi + 1] - 16);
        ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
      }
    }

    // Roads
    for (const rx of xRoads) {
      const isMain = WORLD_CONFIG.road.mainX.includes(rx);
      const rw = (isMain ? WORLD_CONFIG.road.mainWidth : WORLD_CONFIG.road.secondaryWidth) * scale;
      const p = toPx(rx, wb.minZ);
      ctx.fillStyle = isMain ? '#46576e' : '#2f3d4f';
      ctx.fillRect(p.x - rw * 0.5, pTL.y, rw, pBR.y - pTL.y);
    }
    for (const rz of zRoads) {
      const isMain = WORLD_CONFIG.road.mainZ.includes(rz);
      const rw = (isMain ? WORLD_CONFIG.road.mainWidth : WORLD_CONFIG.road.secondaryWidth) * scale;
      const p = toPx(wb.minX, rz);
      ctx.fillStyle = isMain ? '#46576e' : '#2f3d4f';
      ctx.fillRect(pTL.x, p.y - rw * 0.5, pBR.x - pTL.x, rw);
    }

    // Power corridor indicator
    const pcX = toPx(WORLD_CONFIG.powerCorridor.x, 0).x;
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(pcX, pTL.y);
    ctx.lineTo(pcX, pBR.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // All 21 facilities from real UrbanLayout
    const facilities = options.facilities ?? URBAN_FACILITIES;
    const selectedId = options.selectedFacilityId ?? null;
    for (let i = 0; i < facilities.length; i++) {
      const f = facilities[i];
      const pb = f.parcelBounds;
      const col = FACILITY_COLOR_MAP[f.type] ?? '#e0b457';
      if (pb) {
        const a = toPx(pb.minX, pb.minZ);
        const b = toPx(pb.maxX, pb.maxZ);
        ctx.fillStyle = f.id === selectedId ? 'rgba(224, 180, 87, 0.25)' : 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
        ctx.strokeStyle = col;
        ctx.lineWidth = f.id === selectedId ? 2 : 0.8;
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      }
      const c = toPx(f.position.x, f.position.z);
      const r = f.id === selectedId ? 8 : 6;
      ctx.beginPath();
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = '#091018';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = '#081018';
      ctx.font = '800 8px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(FACILITY_TAG_MAP[f.type] ?? '•', c.x, c.y + 0.4);

      if (zoom >= 1.4 || f.id === selectedId) {
        ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
        ctx.fillStyle = '#f1f5f9';
        ctx.fillText(f.name, c.x, c.y - 13);
      }
    }

    // Live player marker using real coordinates (playerX, playerZ) & facingYaw
    const pl = toPx(playerX, playerZ);
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, 12, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(224, 180, 87, 0.22)';
    ctx.fill();

    ctx.save();
    ctx.translate(pl.x, pl.y);
    ctx.rotate(getPlayerHeadingAngleOnMap(facingYaw));
    ctx.beginPath();
    ctx.moveTo(0, -9.5);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fillStyle = '#fde68a';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#091018';
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }
}
