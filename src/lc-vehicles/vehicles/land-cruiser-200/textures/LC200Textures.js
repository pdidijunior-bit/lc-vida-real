/**
 * Procedural CanvasTexture factory for Toyota Land Cruiser 200 V8.
 * Headless-safe (works under Node test DOM stubs and browser WebGL 1.0).
 */
function createCanvas(w, h) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function uploadTexture(gl, canvas, repeat = true) {
  if (!gl || !canvas || !gl.createTexture) return null;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
  gl.generateMipmap?.(gl.TEXTURE_2D);
  return tex;
}

function drawCurvedArcText(ctx, text, cx, cy, radius, startAngle, stepAngle, font = 'bold 18px sans-serif', color = '#9a9fa6') {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < text.length; i++) {
    const a = startAngle + i * stepAngle;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.rotate(a + Math.PI * 0.5);
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

export class LC200Textures {
  static buildAll(gl, cache) {
    return {
      pearlFlake: cache.getTexture('lc200_pearl_flake', () => {
        const c = createCanvas(256, 256);
        if (!c) return null;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(256, 256);
        const d = img.data;
        for (let p = 0; p < d.length; p += 4) {
          d[p] = 15; d[p + 1] = 18; d[p + 2] = 22; d[p + 3] = 255;
        }
        for (let i = 0; i < 2800; i++) {
          const x = (i * 73) % 256;
          const y = (i * 139) % 256;
          const v = 20 + ((i * 17) % 28);
          const idx = (y * 256 + x) * 4;
          d[idx] = v; d[idx + 1] = v + 2; d[idx + 2] = v + 5; d[idx + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        return uploadTexture(gl, c, true);
      }),

      tireSidewall: cache.getTexture('lc200_tire_sidewall', () => {
        const c = createCanvas(512, 512);
        if (!c) return null;
        const ctx = c.getContext('2d');
        const cx = 256, cy = 256;
        ctx.fillStyle = '#1b1d20';
        ctx.fillRect(0, 0, 512, 512);

        const rings = [242, 232, 212, 184, 174];
        for (const r of rings) {
          ctx.strokeStyle = r === 212 ? '#2b2e33' : '#131518';
          ctx.lineWidth = r === 212 ? 3 : 2;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = '#24272b';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 48; i++) {
          const a = (i * Math.PI * 2) / 48;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 224, cy + Math.sin(a) * 224);
          ctx.lineTo(cx + Math.cos(a) * 244, cy + Math.sin(a) * 244);
          ctx.stroke();
        }

        drawCurvedArcText(ctx, '285/55R22  114V  M+S', cx, cy, 198, -Math.PI * 0.72, 0.045, 'bold 16px sans-serif', '#9197a0');
        drawCurvedArcText(ctx, 'TUBELESS  RADIAL', cx, cy, 198, Math.PI * 0.14, 0.045, 'bold 15px sans-serif', '#7f858d');
        drawCurvedArcText(ctx, 'ALL-TERRAIN 4X4', cx, cy, 198, Math.PI * 0.72, 0.044, 'bold 14px sans-serif', '#737981');
        drawCurvedArcText(ctx, 'STEEL BELTED', cx, cy, 198, -Math.PI * 0.25, 0.044, 'bold 14px sans-serif', '#737981');
        return uploadTexture(gl, c, false);
      }),

      tireTread: cache.getTexture('lc200_tire_tread', () => {
        const c = createCanvas(256, 256);
        if (!c) return null;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#1b1d20';
        ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#0e1012';
        for (const gx of [48, 98, 152, 202]) {
          ctx.fillRect(gx, 0, 10, 256);
        }
        for (let y = 0; y < 256; y += 24) {
          ctx.fillStyle = '#26292d';
          ctx.fillRect(8, y + 3, 34, 14);
          ctx.fillRect(216, y + 11, 34, 14);
          ctx.fillStyle = '#111316';
          ctx.fillRect(58, y + 8, 38, 4);
          ctx.fillRect(108, y + 16, 40, 4);
          ctx.fillRect(162, y + 4, 38, 4);
        }
        return uploadTexture(gl, c, true);
      }),

      brakeRotor: cache.getTexture('lc200_brake_rotor', () => {
        const c = createCanvas(256, 256);
        if (!c) return null;
        const ctx = c.getContext('2d');
        const cx = 128, cy = 128;
        ctx.fillStyle = '#8b9096';
        ctx.fillRect(0, 0, 256, 256);
        for (let r = 56; r <= 122; r += 3) {
          ctx.strokeStyle = r % 6 === 0 ? '#a6acb3' : '#767b82';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#24272b';
        for (let arm = 0; arm < 16; arm++) {
          const baseA = (arm * Math.PI * 2) / 16;
          for (let h = 0; h < 3; h++) {
            const a = baseA + h * 0.08;
            const r = 74 + h * 18;
            ctx.beginPath();
            ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        return uploadTexture(gl, c, false);
      }),

      leather: cache.getTexture('lc200_leather', () => {
        const c = createCanvas(256, 256);
        if (!c) return null;
        const ctx = c.getContext('2d');
        const img = ctx.createImageData(256, 256);
        const d = img.data;
        for (let p = 0; p < d.length; p += 4) {
          d[p] = 58; d[p + 1] = 39; d[p + 2] = 28; d[p + 3] = 255;
        }
        for (let y = 0; y < 256; y += 8) {
          for (let x = 0; x < 256; x += 8) {
            const dark = (x + y) % 16 === 0;
            const r = dark ? 43 : 71, g = dark ? 28 : 48, b = dark ? 20 : 36;
            for (let dy = 2; dy < 4; dy++) {
              for (let dx = 2; dx < 4; dx++) {
                const idx = ((y + dy) * 256 + (x + dx)) * 4;
                d[idx] = r; d[idx + 1] = g; d[idx + 2] = b;
              }
            }
          }
        }
        ctx.putImageData(img, 0, 0);
        return uploadTexture(gl, c, true);
      }),

      woodTrim: cache.getTexture('lc200_wood_trim', () => {
        const c = createCanvas(256, 128);
        if (!c) return null;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#3e1d0f';
        ctx.fillRect(0, 0, 256, 128);
        for (let i = 0; i < 42; i++) {
          ctx.strokeStyle = i % 2 === 0 ? 'rgba(22,8,3,0.5)' : 'rgba(104,50,22,0.38)';
          ctx.lineWidth = 2 + (i % 3);
          ctx.beginPath();
          ctx.moveTo(0, (i * 7) % 128);
          ctx.bezierCurveTo(85, ((i * 11) % 128), 170, ((i * 5 + 30) % 128), 256, (i * 9) % 128);
          ctx.stroke();
        }
        return uploadTexture(gl, c, true);
      }),

      clusterDial: cache.getTexture('lc200_cluster_dial', () => {
        const c = createCanvas(512, 256);
        if (!c) return null;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#070b12';
        ctx.fillRect(0, 0, 512, 256);

        const drawDial = (cx, cy, r, maxLabel, labels) => {
          ctx.strokeStyle = '#60a5fa';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25);
          ctx.stroke();
          ctx.fillStyle = '#e2e8f0';
          ctx.font = 'bold 13px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          for (let i = 0; i <= labels.length - 1; i++) {
            const t = i / (labels.length - 1);
            const a = Math.PI * 0.75 + t * Math.PI * 1.5;
            const x1 = cx + Math.cos(a) * (r - 12);
            const y1 = cy + Math.sin(a) * (r - 12);
            const x2 = cx + Math.cos(a) * r;
            const y2 = cy + Math.sin(a) * r;
            ctx.strokeStyle = i >= labels.length - 2 && maxLabel === 'RPM x1000' ? '#ef4444' : '#cbd5e1';
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.stroke();
            ctx.fillText(labels[i], cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24));
          }
          ctx.fillStyle = '#93c5fd';
          ctx.font = 'bold 11px sans-serif';
          ctx.fillText(maxLabel, cx, cy + 34);
        };

        drawDial(118, 128, 92, 'RPM x1000', ['0', '1', '2', '3', '4', '5', '6', '7']);
        drawDial(394, 128, 92, 'KM/H', ['0', '20', '40', '60', '80', '100', '120', '140', '160', '180', '200', '220', '240']);

        ctx.fillStyle = '#0f172a';
        ctx.fillRect(220, 56, 72, 144);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(220, 56, 72, 144);
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('VX-R V8', 256, 82);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 14px sans-serif';
        ctx.fillText('4WD HI', 256, 114);
        ctx.fillStyle = '#4ade80';
        ctx.fillText('P R N D S', 256, 148);
        return uploadTexture(gl, c, false);
      }),

      infotainment: cache.getTexture('lc200_infotainment', () => {
        const c = createCanvas(256, 160);
        if (!c) return null;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#09111e';
        ctx.fillRect(0, 0, 256, 160);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.strokeRect(8, 8, 240, 144);
        ctx.strokeStyle = '#1e3a5f';
        ctx.lineWidth = 1.5;
        for (let g = 32; g < 240; g += 36) {
          ctx.beginPath(); ctx.moveTo(g, 14); ctx.lineTo(g, 146); ctx.stroke();
        }
        for (let g = 30; g < 150; g += 28) {
          ctx.beginPath(); ctx.moveTo(14, g); ctx.lineTo(242, g); ctx.stroke();
        }
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(128, 80, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 12px sans-serif';
        ctx.fillText('TALATONA · V8 5.7L', 20, 26);
        return uploadTexture(gl, c, false);
      }),

      rearBadge: cache.getTexture('lc200_rear_badge', () => {
        const c = createCanvas(512, 96);
        if (!c) return null;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#c8ced6';
        ctx.fillRect(0, 0, 512, 96);
        ctx.fillStyle = '#242930';
        ctx.font = 'bold 42px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('LAND CRUISER', 256, 48);
        return uploadTexture(gl, c, false);
      })
    };
  }
}
