import { createRandom } from '../../core/Random.js';

export class Textures {
  constructor(gl) {
    this.gl = gl;
    this.cache = new Map();
    this._anisoExt = gl.getExtension?.('EXT_texture_filter_anisotropic')
      || gl.getExtension?.('MOZ_EXT_texture_filter_anisotropic')
      || gl.getExtension?.('WEBKIT_EXT_texture_filter_anisotropic')
      || null;
    this._maxAniso = this._anisoExt
      ? Math.min(4, gl.getParameter(this._anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1)
      : 1;
  }

  getResolution(name) {
    const highRes = new Set([
      'plaster', 'concrete', 'stone', 'marble', 'porcelain', 'ceramic',
      'brick', 'asphalt', 'sidewalk', 'paving', 'grass', 'soil'
    ]);
    if (name === 'graffiti') return { w: 512, h: 256 };
    if (name === 'signageAtlas') return { w: 1024, h: 512 };
    return highRes.has(name) ? { w: 1024, h: 1024 } : { w: 512, h: 512 };
  }

  get(name) {
    if (this.cache.has(name)) return this.cache.get(name);
    const gl = this.gl;
    const { w, h } = this.getResolution(name);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(`Não foi possível gerar a textura ${name}.`);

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
    ctx.fillStyle = colors[0];
    ctx.fillRect(0, 0, w, h);

    let seed = 2166136261;
    for (const c of name) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
    const rand = createRandom(seed);

    if (name === 'wood' || name === 'treatedWood') {
      const plankH = Math.floor(h / 8);
      for (let p = 0; p < 8; p++) {
        ctx.fillStyle = colors[p % colors.length];
        ctx.globalAlpha = 0.25;
        ctx.fillRect(0, p * plankH, w, plankH - 2);
        ctx.fillStyle = '#3b2212';
        ctx.globalAlpha = 0.45;
        ctx.fillRect(0, (p + 1) * plankH - 2, w, 2);
      }
      for (let i = 0; i < 160; i++) {
        ctx.globalAlpha = 0.22 + rand() * 0.35;
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(0, rand() * h, w, 1.5 + rand() * 3.0);
      }
    } else if (name === 'brushedMetal') {
      for (let i = 0; i < 650; i++) {
        ctx.globalAlpha = 0.14 + rand() * 0.18;
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(0, rand() * h, w, 1 + rand() * 1.5);
      }
    } else if (name === 'marble') {
      for (let i = 0; i < 24; i++) {
        ctx.strokeStyle = i % 2 === 0 ? '#c9beb0' : '#ffffff';
        ctx.globalAlpha = 0.24 + rand() * 0.24;
        ctx.lineWidth = 1 + rand() * 3.2;
        ctx.beginPath();
        const sy = rand() * h;
        ctx.moveTo(0, sy);
        ctx.bezierCurveTo(w * 0.3, rand() * h, w * 0.65, rand() * h, w, sy + (rand() - 0.5) * 260);
        ctx.stroke();
      }
    } else if (name === 'ceramic' || name === 'porcelain') {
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
      for (let g = 0; g <= w; g += tile) {
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(w, g); ctx.stroke();
      }
    } else if (name === 'azulejo') {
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
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (bw * 0.5);
        for (let c = -1; c <= cols; c++) {
          ctx.globalAlpha = 0.88;
          ctx.fillStyle = colors[(r * 3 + c + 8) % 3];
          ctx.fillRect(c * bw + off + 3, r * bh + 3, bw - 6, bh - 6);
        }
      }
    } else if (name === 'paving') {
      const rows = 16, cols = 12;
      const ph = h / rows, pw = w / cols;
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * (pw * 0.5);
        for (let c = -1; c <= cols; c++) {
          ctx.globalAlpha = 0.72;
          ctx.fillStyle = colors[(r + c + 12) % colors.length];
          ctx.fillRect(c * pw + off + 2, r * ph + 2, pw - 4, ph - 4);
        }
      }
    } else if (name === 'bark') {
      for (let i = 0; i < 240; i++) {
        ctx.globalAlpha = 0.42 + rand() * 0.4;
        ctx.fillStyle = colors[i % colors.length];
        ctx.fillRect(0, i * (h / 240), w, 1 + rand() * 2.5);
        ctx.fillRect(rand() * w, 0, 2 + rand() * 4, h);
      }
    } else if (name === 'grass' || name === 'foliage') {
      for (let i = 0; i < 4200; i++) {
        const x = rand() * w, y = rand() * h;
        ctx.strokeStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.52;
        ctx.lineWidth = 1.2 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 6, y - 4 - rand() * 12);
        ctx.stroke();
      }
    } else if (name === 'sidewalk') {
      for (let i = 0; i < 3600; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.14;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 5, 2 + rand() * 5);
      }
      ctx.globalAlpha = 0.24;
      ctx.strokeStyle = '#7c7870';
      ctx.lineWidth = 3;
      const step = w / 4;
      for (let g = 0; g <= w; g += step) {
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(w, g); ctx.stroke();
      }
    } else if (name === 'solar') {
      ctx.globalAlpha = 0.50;
      ctx.strokeStyle = '#7da5d9';
      ctx.lineWidth = 2;
      const step = w / 8;
      for (let g = 0; g <= w; g += step) {
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(w, g); ctx.stroke();
      }
    } else if (name === 'stone') {
      const rows = 10, cols = 5;
      const sh = h / rows, sw = w / cols;
      for (let row = 0; row < rows; row++) {
        const y = row * sh;
        const offset = (row % 2) * (sw * 0.5);
        for (let col = -1; col <= cols; col++) {
          ctx.globalAlpha = 0.68;
          ctx.fillStyle = colors[(row + col + 8) % colors.length];
          ctx.fillRect(col * sw + offset + 3, y + 3, sw - 6, sh - 6);
        }
      }
    } else if (name === 'concrete' || name === 'polishedConcrete') {
      for (let i = 0; i < 4200; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = rand() * 0.16;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 2 + rand() * 5);
      }
      // Architectural formwork joints & tie-hole dots
      ctx.globalAlpha = name === 'polishedConcrete' ? 0.14 : 0.22;
      ctx.strokeStyle = '#8b8880';
      ctx.lineWidth = 2;
      const panel = w / 4;
      for (let g = 0; g <= w; g += panel) {
        ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, g); ctx.lineTo(w, g); ctx.stroke();
      }
    } else if (name === 'asphalt') {
      for (let i = 0; i < 7500; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = 0.12 + rand() * 0.18;
        ctx.fillRect(rand() * w, rand() * h, 1.5 + rand() * 3, 1.5 + rand() * 3);
      }
    } else if (name === 'graffiti') {
      for (let i = 0; i < 24; i++) {
        ctx.strokeStyle = colors[1 + (i % 5)];
        ctx.globalAlpha = 0.85;
        ctx.lineWidth = 4 + rand() * 10;
        ctx.beginPath();
        ctx.moveTo(rand() * w, rand() * h);
        ctx.bezierCurveTo(rand() * w, rand() * h, rand() * w, rand() * h, rand() * w, rand() * h);
        ctx.stroke();
      }
    } else if (name === 'residentialGlass') {
      // Deep obsidian smoked architectural glass texture: subtle vertical interior-depth mask in RGB
      // Daytime albedo stays near-black via uColor; nighttime uEmissionMask softly warms center interior depth.
      ctx.fillStyle = '#383d46';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) {
        const shade = i % 2 === 0 ? '#5c626d' : '#434852';
        ctx.fillStyle = shade;
        ctx.globalAlpha = 0.55;
        ctx.fillRect((w / 8) * i, h * 0.06, w / 8 - 4, h * 0.88);
      }
      ctx.fillStyle = '#a8b0bc';
      ctx.globalAlpha = 0.35;
      ctx.fillRect(w * 0.14, h * 0.18, w * 0.72, h * 0.64);
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = '#1d2128';
      ctx.lineWidth = 18;
      ctx.strokeRect(9, 9, w - 18, h - 18);
      ctx.globalAlpha = 0.14;
      ctx.strokeStyle = '#d4e2f2';
      ctx.lineWidth = 14;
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
      for (let i = 0; i < 4800; i++) {
        ctx.fillStyle = colors[i % colors.length];
        ctx.globalAlpha = rand() * 0.18;
        ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 6, 2 + rand() * 4);
      }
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
