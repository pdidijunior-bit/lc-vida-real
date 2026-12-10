import { createRandom } from '../Random.js';

export class Textures {
  constructor(gl) {
    this.gl = gl;
    this.cache = new Map();
    this._scratchCanvas = null;
    this._scratchCtx = null;
    this._anisoExt = gl.getExtension?.('EXT_texture_filter_anisotropic')
      || gl.getExtension?.('MOZ_EXT_texture_filter_anisotropic')
      || gl.getExtension?.('WEBKIT_EXT_texture_filter_anisotropic')
      || null;
    this._hardwareMaxAniso = this._anisoExt
      ? Math.min(4, gl.getParameter(this._anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1)
      : 1;
    this._maxAniso = this._hardwareMaxAniso;
  }

  setMaxAnisotropy(limit = 4) {
    const target = Math.max(1, Math.min(this._hardwareMaxAniso, Number(limit) || 1));
    if (target === this._maxAniso) return;
    this._maxAniso = target;
    if (this._anisoExt && this.cache.size) {
      const gl = this.gl;
      for (const tex of this.cache.values()) {
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texParameterf(gl.TEXTURE_2D, this._anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, target);
      }
    }
  }

  getResolution(name) {
    if (name === 'graffiti') return { w: 256, h: 128 };
    if (name === 'signageAtlas') return { w: 1024, h: 512 };
    return { w: 256, h: 256 };
  }

  _hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  _fillNoiseImageData(ctx, w, h, colors, count, minW, maxW, minH, maxH, minAlpha, maxAlpha, rand) {
    const img = ctx.createImageData(w, h);
    const data = img.data;
    const baseRgb = this._hexToRgb(colors[0]);
    const paletteRgb = colors.map(c => this._hexToRgb(c));
    const br = baseRgb[0], bg = baseRgb[1], bb = baseRgb[2];
    if (data.buffer && data.byteLength % 4 === 0) {
      const u32 = new Uint32Array(data.buffer, data.byteOffset, data.byteLength >> 2);
      const packed = (255 << 24) | (bb << 16) | (bg << 8) | br;
      u32.fill(packed);
    } else {
      const totalPixels = w * h * 4;
      for (let p = 0; p < totalPixels; p += 4) {
        data[p] = br;
        data[p + 1] = bg;
        data[p + 2] = bb;
        data[p + 3] = 255;
      }
    }

    const alphaSpan = maxAlpha - minAlpha;
    const wSpan = maxW - minW;
    const hSpan = maxH - minH;
    const palLen = paletteRgb.length;

    for (let i = 0; i < count; i++) {
      const rgb = paletteRgb[i % palLen];
      const a = alphaSpan > 0 ? minAlpha + rand() * alphaSpan : minAlpha;
      const invA = 1 - a;
      const x0 = Math.floor(rand() * w);
      const y0 = Math.floor(rand() * h);
      const rw = Math.max(1, Math.round(minW + rand() * wSpan));
      const rh = Math.max(1, Math.round(minH + rand() * hSpan));
      const x1 = Math.min(w, x0 + rw);
      const y1 = Math.min(h, y0 + rh);
      const sr = rgb[0] * a;
      const sg = rgb[1] * a;
      const sb = rgb[2] * a;

      for (let y = y0; y < y1; y++) {
        let idx = (y * w + x0) * 4;
        for (let x = x0; x < x1; x++) {
          data[idx] = sr + data[idx] * invA;
          data[idx + 1] = sg + data[idx + 1] * invA;
          data[idx + 2] = sb + data[idx + 2] * invA;
          idx += 4;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  get(name) {
    if (this.cache.has(name)) return this.cache.get(name);
    const gl = this.gl;
    const { w, h } = this.getResolution(name);
    if (!this._scratchCanvas) {
      this._scratchCanvas = document.createElement('canvas');
      this._scratchCtx = this._scratchCanvas.getContext('2d');
      if (!this._scratchCtx) throw new Error(`Não foi possível gerar a textura ${name}.`);
    }
    const canvas = this._scratchCanvas;
    const ctx = this._scratchCtx;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    ctx.globalAlpha = 1;

    const palettes = {
      plaster: ['#ede8de', '#e2dbce', '#f5f2eb', '#dad2c4'],
      concrete: ['#c5c2ba', '#b3b0a8', '#d2cfc7', '#a6a39b'],
      polishedConcrete: ['#cdcbc5', '#c1bfb9', '#dad8d2'],
      stone: ['#9b9588', '#817b70', '#b7b0a2', '#8f897c'],
      marble: ['#f2efe9', '#e4dfd7', '#d1c8bc', '#faf8f4'],
      ceramic: ['#e6e0d6', '#d8d0c4', '#f0ece4'],
      porcelain: ['#ece9e3', '#e2ded6', '#f4f2ee'],
      azulejo: ['#2b668f', '#3c80ad', '#eef2f5', '#214d6c'],
      brick: ['#964b36', '#7d3a27', '#ac5b44', '#b6a89c'],
      wood: ['#7e5233', '#9d6b44', '#5c3921', '#b17d52'],
      treatedWood: ['#684127', '#835434', '#4d2e19'],
      brushedMetal: ['#aeb4ba', '#989fa6', '#c2c8ce'],
      asphalt: ['#2b2e31', '#36393d', '#212326', '#424549'],
      sidewalk: ['#bdb8ae', '#ada89e', '#cbc6bc', '#9d988e'],
      paving: ['#9c9487', '#898175', '#b0a79a', '#7c7569'],
      soil: ['#6e4f34', '#583d26', '#836143', '#4c3420'],
      grass: ['#3f6c2e', '#56863d', '#2f5322', '#649547'],
      bark: ['#5f412b', '#47301e', '#745238'],
      foliage: ['#2e6424', '#407c31', '#21491a'],
      roof: ['#25282c', '#32363b', '#1b1d20'],
      solar: ['#14243e', '#1f375c', '#0e192b'],
      graphite: ['#333638', '#46494e', '#242629'],
      graffiti: ['#292b2e', '#ff563d', '#f7c843', '#29c8a0', '#46a6ff', '#d76bff'],
      residentialGlass: ['#07090d', '#101620', '#182230', '#040508'],
      signageAtlas: ['#161a21', '#222832', '#e9d8b4', '#c59d58']
    };
    const colors = palettes[name] || palettes.plaster;

    let seed = 2166136261;
    for (const c of name) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    const rand = createRandom(seed);

    if (name === 'wood' || name === 'treatedWood') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      const plankH = Math.floor(h / 8);
      for (let p = 0; p < 8; p++) {
        ctx.fillStyle = colors[p % colors.length];
        ctx.globalAlpha = 0.25;
        ctx.fillRect(0, p * plankH, w, plankH - 2);
        ctx.fillStyle = '#3b2212';
        ctx.globalAlpha = 0.45;
        ctx.fillRect(0, (p + 1) * plankH - 2, w, 2);
      }
      for (let i = 0; i < 120; i++) {
        ctx.globalAlpha = 0.22 + rand() * 0.35;
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(0, rand() * h, w, 1 + rand() * 2.2);
      }
    } else if (name === 'brushedMetal') {
      this._fillNoiseImageData(ctx, w, h, colors, 280, w, w, 1, 2, 0.14, 0.32, rand);
    } else if (name === 'marble') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 20; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#c9beb0' : '#ffffff';
        ctx.globalAlpha = 0.24 + rand() * 0.24;
        ctx.lineWidth = 1 + rand() * 2.5;
        ctx.beginPath();
        const sy = rand() * h;
        ctx.moveTo(0, sy);
        ctx.bezierCurveTo(w * 0.3, rand() * h, w * 0.65, rand() * h, w, sy + (rand() - 0.5) * (h * 0.25));
        ctx.stroke();
      }
    } else if (name === 'ceramic' || name === 'porcelain') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      const tile = w / 8;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          ctx.globalAlpha = 0.14;
          ctx.fillStyle = colors[(r + c) % colors.length];
          ctx.fillRect(c * tile + 2, r * tile + 2, tile - 4, tile - 4);
        }
      }
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#9e978d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let g = 0; g <= w; g += tile) {
        ctx.moveTo(g, 0); ctx.lineTo(g, h);
        ctx.moveTo(0, g); ctx.lineTo(w, g);
      }
      ctx.stroke();
    } else if (name === 'azulejo') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      const tile = w / 8;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          ctx.fillStyle = colors[(r + c) % 2 === 0 ? 0 : 2];
          ctx.globalAlpha = 0.92;
          ctx.fillRect(c * tile + 2, r * tile + 2, tile - 4, tile - 4);
          ctx.fillStyle = colors[1];
          ctx.globalAlpha = 0.45;
          ctx.fillRect(c * tile + tile * 0.28, r * tile + tile * 0.28, tile * 0.44, tile * 0.44);
        }
      }
    } else if (name === 'brick') {
      const rows = 16, cols = 8;
      const bh = h / rows, bw = w / cols;
      ctx.fillStyle = '#bfb6a8';
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 0.88;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (bw * 0.5);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = colors[(r * 3 + c + 8) % 3];
          ctx.fillRect(c * bw + off + 2, r * bh + 2, bw - 4, bh - 4);
        }
      }
    } else if (name === 'paving') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      const rows = 16, cols = 12;
      const ph = h / rows, pw = w / cols;
      ctx.globalAlpha = 0.72;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (pw * 0.5);
        for (let c = -1; c <= cols; c++) {
          ctx.fillStyle = colors[(r + c + 12) % colors.length];
          ctx.fillRect(c * pw + off + 1.5, r * ph + 1.5, pw - 3, ph - 3);
        }
      }
    } else if (name === 'bark') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 160; i++) {
        ctx.globalAlpha = 0.42 + rand() * 0.4;
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(0, i * (h / 160), w, 1 + rand() * 2);
        ctx.fillRect(rand() * w, 0, 1.5 + rand() * 3, h);
      }
    } else if (name === 'grass' || name === 'foliage') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      const bladeCount = name === 'grass' ? 1600 : 900;
      const perColor = Math.ceil(bladeCount / colors.length);
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = 1.4;
      for (let c = 0; c < colors.length; c++) {
        ctx.strokeStyle = colors[c];
        ctx.beginPath();
        for (let i = 0; i < perColor; i++) {
          const x = rand() * w, y = rand() * h;
          ctx.moveTo(x, y);
          ctx.lineTo(x + (rand() - 0.5) * 5, y - 3 - rand() * 9);
        }
        ctx.stroke();
      }
    } else if (name === 'sidewalk') {
      this._fillNoiseImageData(ctx, w, h, colors, 950, 1, 3, 1, 3, 0.14, 0.14, rand);
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = '#7c7870';
      ctx.lineWidth = 1.5;
      const step = w / 4;
      ctx.beginPath();
      for (let g = 0; g <= w; g += step) {
        ctx.moveTo(g, 0); ctx.lineTo(g, h);
        ctx.moveTo(0, g); ctx.lineTo(w, g);
      }
      ctx.stroke();
    } else if (name === 'solar') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      ctx.globalAlpha = 0.50;
      ctx.strokeStyle = '#7da5d9';
      ctx.lineWidth = 1.5;
      const step = w / 8;
      ctx.beginPath();
      for (let g = 0; g <= w; g += step) {
        ctx.moveTo(g, 0); ctx.lineTo(g, h);
        ctx.moveTo(0, g); ctx.lineTo(w, g);
      }
      ctx.stroke();
    } else if (name === 'stone') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      const rows = 10, cols = 5;
      const sh = h / rows, sw = w / cols;
      ctx.globalAlpha = 0.68;
      for (let row = 0; row < rows; row++) {
        const y = row * sh;
        const offset = (row % 2) * (sw * 0.5);
        for (let col = -1; col <= cols; col++) {
          ctx.fillStyle = colors[(row + col + 8) % colors.length];
          ctx.fillRect(col * sw + offset + 1.5, y + 1.5, sw - 3, sh - 3);
        }
      }
    } else if (name === 'concrete' || name === 'polishedConcrete') {
      this._fillNoiseImageData(ctx, w, h, colors, 950, 1, 4, 1, 3, 0.02, 0.16, rand);
      ctx.globalAlpha = name === 'polishedConcrete' ? 0.14 : 0.22;
      ctx.strokeStyle = '#8b8880';
      ctx.lineWidth = 1.25;
      const panel = w / 4;
      ctx.beginPath();
      for (let g = 0; g <= w; g += panel) {
        ctx.moveTo(g, 0); ctx.lineTo(g, h);
        ctx.moveTo(0, g); ctx.lineTo(w, g);
      }
      ctx.stroke();
    } else if (name === 'asphalt') {
      this._fillNoiseImageData(ctx, w, h, colors, 1400, 1, 2.5, 1, 2.5, 0.12, 0.30, rand);
    } else if (name === 'graffiti') {
      ctx.fillStyle = colors[0];
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 20; i++) {
        ctx.strokeStyle = colors[1 + (i % 5)];
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 3 + rand() * 7;
        ctx.beginPath();
        ctx.moveTo(rand() * w, rand() * h);
        ctx.bezierCurveTo(rand() * w, rand() * h, rand() * w, rand() * h, rand() * w, rand() * h);
        ctx.stroke();
      }
    } else if (name === 'residentialGlass') {
      ctx.fillStyle = '#383d46';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const shade = i % 2 === 0 ? '#5c626d' : '#434852';
        ctx.fillStyle = shade;
        ctx.globalAlpha = 0.55;
        ctx.fillRect((w / 8) * i, h * 0.06, w / 8 - 3, h * 0.88);
      }
      ctx.fillStyle = '#a8b0bc';
      ctx.globalAlpha = 0.35;
      ctx.fillRect(w * 0.14, h * 0.18, w * 0.72, h * 0.64);
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#1d2128';
      ctx.lineWidth = 12;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = '#d4e2f2';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(w * 0.14, h * 0.86);
      ctx.lineTo(w * 0.44, h * 0.14);
      ctx.stroke();
    } else if (name === 'signageAtlas') {
      // 8x4 shared signage atlas: dark anodized slate background with champagne-gold/ivory architectural typography
      const cols = 8;
      const rows = 4;
      const cw = w / cols;
      const ch = h / rows;
      ctx.fillStyle = '#151920';
      ctx.fillRect(0, 0, w, h);

      const drawCell = (col, row, spanCols, label, opts = {}) => {
        const x = col * cw;
        const y = row * ch;
        const bw = cw * spanCols;
        const bh = ch;
        ctx.fillStyle = opts.bg ?? '#151920';
        ctx.fillRect(x, y, bw, bh);
        if (opts.border) {
          ctx.strokeStyle = opts.border;
          ctx.lineWidth = opts.borderWidth ?? 3;
          ctx.strokeRect(x + 6, y + 6, bw - 12, bh - 12);
        }
        ctx.fillStyle = opts.color ?? '#f4e7c8';
        ctx.font = opts.font ?? '700 84px "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + bw / 2, y + bh / 2 + 2);
        if (opts.underline) {
          ctx.fillStyle = opts.underline;
          ctx.fillRect(x + 28, y + bh - 20, bw - 56, 5);
        }
      };

      for (let d = 0; d < 8; d++) {
        drawCell(d, 0, 1, String(d), { color: '#f6ebd2', font: '700 92px "Segoe UI", Arial, sans-serif' });
      }
      drawCell(0, 1, 1, '8', { color: '#f6ebd2', font: '700 92px "Segoe UI", Arial, sans-serif' });
      drawCell(1, 1, 1, '9', { color: '#f6ebd2', font: '700 92px "Segoe UI", Arial, sans-serif' });
      drawCell(2, 1, 1, 'CASA', { color: '#cbb079', font: '700 32px "Segoe UI", Arial, sans-serif' });
      drawCell(3, 1, 1, 'Nº', { color: '#cbb079', font: '700 44px "Segoe UI", Arial, sans-serif' });
      drawCell(4, 1, 1, '—', { color: '#cbb079', font: '700 62px "Segoe UI", Arial, sans-serif' });
      drawCell(5, 1, 1, '◆', { color: '#d4b475', font: '700 58px "Segoe UI", Arial, sans-serif' });
      drawCell(6, 1, 1, 'Q', { color: '#f6ebd2', font: '700 84px "Segoe UI", Arial, sans-serif' });
      drawCell(7, 1, 1, '', { bg: '#181d25', border: '#c59d58', borderWidth: 4 });

      drawCell(0, 2, 4, 'QUARTEIRÃO', {
        color: '#f5e8cc',
        font: '700 60px "Segoe UI", Arial, sans-serif',
        underline: '#c59d58'
      });
      drawCell(4, 2, 4, 'TALATONA', {
        color: '#d4b475',
        font: '700 64px "Segoe UI", Arial, sans-serif'
      });
      drawCell(0, 3, 4, 'VILA NOBRE', {
        color: '#edf0f5',
        font: '700 62px "Segoe UI", Arial, sans-serif'
      });
      drawCell(4, 3, 2, 'RESIDÊNCIA', {
        color: '#c8d0dc',
        font: '600 34px "Segoe UI", Arial, sans-serif'
      });
      drawCell(6, 3, 2, 'LUANDA', {
        color: '#d4b475',
        font: '700 36px "Segoe UI", Arial, sans-serif'
      });
    } else {
      this._fillNoiseImageData(ctx, w, h, colors, 2200, 1, 5, 1, 3, 0.02, 0.18, rand);
    }

    ctx.globalAlpha = 1;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (this._anisoExt && this._maxAniso > 1) {
      gl.texParameterf(gl.TEXTURE_2D, this._anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, this._maxAniso);
    }
    gl.generateMipmap(gl.TEXTURE_2D);
    this.cache.set(name, texture);
    return texture;
  }

  getStats() {
    return {
      texturesLoaded: this.cache.size,
      maxAnisotropy: this._maxAniso
    };
  }

  dispose() {
    for (const texture of this.cache.values()) this.gl.deleteTexture(texture);
    this.cache.clear();
  }
}
