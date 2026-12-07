/**
 * Native WebGL 1.0 procedural texture atlas for CAIRO 3D characters (Male & Female).
 * Generates skin, fabric, denim, sneaker, hair, sclera, iris, and normal maps once per WebGL context.
 * Also supports headless Node execution (gl === null) for automated geometry/rig verification.
 */

function makeCanvas(width, height) {
  if (typeof document === 'undefined') return [null, null];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  return [canvas, ctx];
}

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function uploadCanvasTexture(gl, anisoExt, maxAniso, canvas) {
  if (!gl || !canvas) return null;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  if (anisoExt && maxAniso > 1) {
    gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
  }
  gl.generateMipmap(gl.TEXTURE_2D);
  return tex;
}

function createNormalTextureFromHeight(gl, anisoExt, maxAniso, heightData, width, height, strength) {
  const [canvas, ctx] = makeCanvas(width, height);
  if (!canvas || !ctx) return null;
  const img = ctx.createImageData(width, height);
  const data = img.data;
  for (let y = 0; y < height; y++) {
    const ym = (y - 1 + height) % height;
    const yp = (y + 1) % height;
    for (let x = 0; x < width; x++) {
      const xm = (x - 1 + width) % width;
      const xp = (x + 1) % width;

      const dx = (heightData[y * width + xp] - heightData[y * width + xm]) * strength;
      const dy = (heightData[yp * width + x] - heightData[ym * width + x]) * strength;

      let nx = -dx;
      let ny = -dy;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * width + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return uploadCanvasTexture(gl, anisoExt, maxAniso, canvas);
}

function buildIrisTexture(gl, anisoExt, maxAniso, irisRimHex, irisMidHex, fiberRgba) {
  const [irisC, irisCtx] = makeCanvas(256, 256);
  if (!irisC || !irisCtx) return null;
  const cx = 128;
  const cy = 128;
  irisCtx.fillStyle = '#e6e0d6';
  irisCtx.fillRect(0, 0, 256, 256);

  const grad = irisCtx.createRadialGradient(cx, cy, 16, cx, cy, 114);
  grad.addColorStop(0.0, '#090605');
  grad.addColorStop(0.30, '#0b0706');
  grad.addColorStop(0.33, irisMidHex);
  grad.addColorStop(0.55, irisRimHex);
  grad.addColorStop(0.84, '#24140a');
  grad.addColorStop(0.95, '#140b05');
  grad.addColorStop(1.0, '#0d0704');
  irisCtx.beginPath();
  irisCtx.arc(cx, cy, 114, 0, Math.PI * 2);
  irisCtx.fillStyle = grad;
  irisCtx.fill();

  for (let i = 0; i < 140; i++) {
    const ang = (i / 140) * Math.PI * 2;
    const r0 = 36 + (i % 4) * 3;
    const r1 = 98 + (i % 5) * 2.5;
    irisCtx.strokeStyle = i % 3 === 0 ? fiberRgba : 'rgba(26, 13, 6, 0.32)';
    irisCtx.lineWidth = 1.4;
    irisCtx.beginPath();
    irisCtx.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
    irisCtx.lineTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    irisCtx.stroke();
  }

  irisCtx.beginPath();
  irisCtx.arc(cx, cy, 36, 0, Math.PI * 2);
  irisCtx.fillStyle = '#070504';
  irisCtx.fill();

  const lidShadow = irisCtx.createLinearGradient(0, 12, 0, 128);
  lidShadow.addColorStop(0, 'rgba(10, 6, 4, 0.42)');
  lidShadow.addColorStop(0.55, 'rgba(10, 6, 4, 0.12)');
  lidShadow.addColorStop(1, 'rgba(10, 6, 4, 0.0)');
  irisCtx.fillStyle = lidShadow;
  irisCtx.fillRect(0, 0, 256, 128);

  return uploadCanvasTexture(gl, anisoExt, maxAniso, irisC);
}

export function createSharedTextureAtlas(gl = null) {
  const anisoExt = gl
    ? (gl.getExtension?.('EXT_texture_filter_anisotropic')
      || gl.getExtension?.('MOZ_EXT_texture_filter_anisotropic')
      || gl.getExtension?.('WEBKIT_EXT_texture_filter_anisotropic')
      || null)
    : null;
  const maxAniso = anisoExt && gl
    ? Math.min(4, gl.getParameter(anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1)
    : 1;

  const disposables = [];
  const register = (tex) => {
    if (tex) disposables.push(tex);
    return tex;
  };

  // 1. Skin micro-relief & pores (neutral luminance ~224/255)
  const skinSize = 256;
  const [skinColorC, skinColorCtx] = makeCanvas(skinSize, skinSize);
  const skinHeight = new Float32Array(skinSize * skinSize);
  if (skinColorC && skinColorCtx) {
    const skinImg = skinColorCtx.createImageData(skinSize, skinSize);
    for (let y = 0; y < skinSize; y++) {
      for (let x = 0; x < skinSize; x++) {
        const idx = y * skinSize + x;
        const n1 = hash2(x * 0.5, y * 0.5);
        const n2 = hash2(Math.floor(x / 4), Math.floor(y / 4));
        skinHeight[idx] = Math.sin(x * 0.65) * Math.cos(y * 0.65) * 0.25 + (n1 - 0.5) * 0.5;

        const toneDelta = (n2 - 0.5) * 9 + (n1 - 0.5) * 5;
        const lum = Math.min(244, Math.max(202, Math.round(224 + toneDelta)));
        skinImg.data[idx * 4] = lum;
        skinImg.data[idx * 4 + 1] = lum;
        skinImg.data[idx * 4 + 2] = Math.max(198, lum - 2);
        skinImg.data[idx * 4 + 3] = 255;
      }
    }
    skinColorCtx.putImageData(skinImg, 0, 0);
  }
  const skinMap = register(uploadCanvasTexture(gl, anisoExt, maxAniso, skinColorC));
  const skinNormMap = register(createNormalTextureFromHeight(gl, anisoExt, maxAniso, skinHeight, skinSize, skinSize, 0.28));

  // 2. Male Shirt (Crimson cotton jersey)
  const shirtSize = 256;
  const [shirtColorC, shirtColorCtx] = makeCanvas(shirtSize, shirtSize);
  const shirtHeight = new Float32Array(shirtSize * shirtSize);
  if (shirtColorC && shirtColorCtx) {
    const shirtImg = shirtColorCtx.createImageData(shirtSize, shirtSize);
    for (let y = 0; y < shirtSize; y++) {
      for (let x = 0; x < shirtSize; x++) {
        const idx = y * shirtSize + x;
        const knit = Math.sin(x * 0.78) * 0.3 + Math.cos(y * 0.95) * 0.3;
        const grain = (hash2(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * 0.22;
        shirtHeight[idx] = (knit + grain) * 0.6;

        const shade = knit * 2.0 + grain * 4.5;
        shirtImg.data[idx * 4] = Math.min(255, Math.max(0, 194 + shade));
        shirtImg.data[idx * 4 + 1] = Math.min(255, Math.max(0, 26 + shade * 0.25));
        shirtImg.data[idx * 4 + 2] = Math.min(255, Math.max(0, 35 + shade * 0.3));
        shirtImg.data[idx * 4 + 3] = 255;
      }
    }
    shirtColorCtx.putImageData(shirtImg, 0, 0);
    shirtColorCtx.strokeStyle = 'rgba(115, 12, 20, 0.40)';
    shirtColorCtx.lineWidth = 2;
    shirtColorCtx.setLineDash([5, 4]);
    shirtColorCtx.beginPath();
    shirtColorCtx.moveTo(0, shirtSize - 10);
    shirtColorCtx.lineTo(shirtSize, shirtSize - 10);
    shirtColorCtx.stroke();
  }
  const shirtMap = register(uploadCanvasTexture(gl, anisoExt, maxAniso, shirtColorC));
  const shirtNormMap = register(createNormalTextureFromHeight(gl, anisoExt, maxAniso, shirtHeight, shirtSize, shirtSize, 0.28));

  // 2B. Female Urban Knit Top (warm terracotta-burgundy #7f2c3a)
  const [fTopC, fTopCtx] = makeCanvas(shirtSize, shirtSize);
  const fTopHeight = new Float32Array(shirtSize * shirtSize);
  if (fTopC && fTopCtx) {
    const fTopImg = fTopCtx.createImageData(shirtSize, shirtSize);
    for (let y = 0; y < shirtSize; y++) {
      for (let x = 0; x < shirtSize; x++) {
        const idx = y * shirtSize + x;
        const rib = Math.sin(x * 0.92) * 0.55;
        const weft = Math.cos(y * 1.1) * 0.18;
        const grain = (hash2(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * 0.2;
        fTopHeight[idx] = (rib + weft + grain) * 0.65;

        const delta = rib * 5.0 + grain * 5.5;
        fTopImg.data[idx * 4] = Math.min(255, Math.max(0, 128 + delta));
        fTopImg.data[idx * 4 + 1] = Math.min(255, Math.max(0, 46 + delta * 0.5));
        fTopImg.data[idx * 4 + 2] = Math.min(255, Math.max(0, 62 + delta * 0.6));
        fTopImg.data[idx * 4 + 3] = 255;
      }
    }
    fTopCtx.putImageData(fTopImg, 0, 0);
  }
  const femaleTopMap = register(uploadCanvasTexture(gl, anisoExt, maxAniso, fTopC));
  const femaleTopNormMap = register(createNormalTextureFromHeight(gl, anisoExt, maxAniso, fTopHeight, shirtSize, shirtSize, 0.36));

  // 3. Denim Jeans Textures (Male + Female)
  const jeansSize = 256;
  const [jeansColorC, jeansColorCtx] = makeCanvas(jeansSize, jeansSize);
  const [fJeansColorC, fJeansColorCtx] = makeCanvas(jeansSize, jeansSize);
  const jeansHeight = new Float32Array(jeansSize * jeansSize);
  if (jeansColorC && jeansColorCtx && fJeansColorC && fJeansColorCtx) {
    const jeansImg = jeansColorCtx.createImageData(jeansSize, jeansSize);
    const fJeansImg = fJeansColorCtx.createImageData(jeansSize, jeansSize);
    for (let y = 0; y < jeansSize; y++) {
      for (let x = 0; x < jeansSize; x++) {
        const idx = y * jeansSize + x;
        const twill = Math.sin((x + y * 1.15) * 0.55) * 0.35;
        const slub = Math.sin(y * 0.25) * 0.2 + (hash2(Math.floor(x / 2), Math.floor(y / 2)) - 0.5) * 0.25;
        jeansHeight[idx] = (twill + slub) * 0.65;

        const delta = twill * 3.0 + slub * 4.5;
        jeansImg.data[idx * 4] = Math.min(255, Math.max(0, 36 + delta));
        jeansImg.data[idx * 4 + 1] = Math.min(255, Math.max(0, 48 + delta));
        jeansImg.data[idx * 4 + 2] = Math.min(255, Math.max(0, 66 + delta * 1.1));
        jeansImg.data[idx * 4 + 3] = 255;

        fJeansImg.data[idx * 4] = Math.min(255, Math.max(0, 30 + delta));
        fJeansImg.data[idx * 4 + 1] = Math.min(255, Math.max(0, 38 + delta));
        fJeansImg.data[idx * 4 + 2] = Math.min(255, Math.max(0, 52 + delta * 1.05));
        fJeansImg.data[idx * 4 + 3] = 255;
      }
    }
    jeansColorCtx.putImageData(jeansImg, 0, 0);
    fJeansColorCtx.putImageData(fJeansImg, 0, 0);

    for (const ctx of [jeansColorCtx, fJeansColorCtx]) {
      ctx.strokeStyle = 'rgba(130, 96, 56, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(jeansSize * 0.25, 0);
      ctx.lineTo(jeansSize * 0.25, jeansSize);
      ctx.moveTo(jeansSize * 0.75, 0);
      ctx.lineTo(jeansSize * 0.75, jeansSize);
      ctx.stroke();
    }
  }
  const jeansMap = register(uploadCanvasTexture(gl, anisoExt, maxAniso, jeansColorC));
  const femaleJeansMap = register(uploadCanvasTexture(gl, anisoExt, maxAniso, fJeansColorC));
  const jeansNormMap = register(createNormalTextureFromHeight(gl, anisoExt, maxAniso, jeansHeight, jeansSize, jeansSize, 0.7));

  // 4. Footwear Weave
  const [shoeColorC, shoeColorCtx] = makeCanvas(128, 128);
  const shoeHeight = new Float32Array(128 * 128);
  if (shoeColorC && shoeColorCtx) {
    const shoeImg = shoeColorCtx.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const idx = y * 128 + x;
        const weave = (Math.sin(x * 1.9) + Math.cos(y * 1.9)) * 0.4 + (hash2(x, y) - 0.5) * 0.4;
        shoeHeight[idx] = weave;
        const c = Math.round(34 + weave * 7);
        shoeImg.data[idx * 4] = c;
        shoeImg.data[idx * 4 + 1] = c + 1;
        shoeImg.data[idx * 4 + 2] = c + 4;
        shoeImg.data[idx * 4 + 3] = 255;
      }
    }
    shoeColorCtx.putImageData(shoeImg, 0, 0);
  }
  const shoeMap = register(uploadCanvasTexture(gl, anisoExt, maxAniso, shoeColorC));
  const shoeNorm = register(createNormalTextureFromHeight(gl, anisoExt, maxAniso, shoeHeight, 128, 128, 0.85));

  // 5. Hair Strands & Curl Pattern
  const hairSize = 256;
  const [hairColorC, hairColorCtx] = makeCanvas(hairSize, hairSize);
  const hairHeight = new Float32Array(hairSize * hairSize);
  if (hairColorC && hairColorCtx) {
    const hairImg = hairColorCtx.createImageData(hairSize, hairSize);
    for (let y = 0; y < hairSize; y++) {
      for (let x = 0; x < hairSize; x++) {
        const idx = y * hairSize + x;
        const strand = Math.sin(x * 0.42 + Math.cos(y * 0.14) * 1.4) * 0.42;
        const coil =
          Math.sin(x * 0.24 + Math.cos(y * 0.24) * 1.7) * 0.35 +
          Math.cos(y * 0.29 + Math.sin(x * 0.22) * 1.5) * 0.35;
        const tone = (hash2(Math.floor(x / 3), Math.floor(y / 3)) - 0.5) * 0.16;
        hairHeight[idx] = (strand * 0.55 + coil * 0.65) * 0.55;

        const lum = Math.min(252, Math.max(170, Math.round(218 + strand * 16 + coil * 18 + tone * 26)));
        hairImg.data[idx * 4] = lum;
        hairImg.data[idx * 4 + 1] = lum;
        hairImg.data[idx * 4 + 2] = lum;
        hairImg.data[idx * 4 + 3] = 255;
      }
    }
    hairColorCtx.putImageData(hairImg, 0, 0);
  }
  const hairMap = register(uploadCanvasTexture(gl, anisoExt, maxAniso, hairColorC));
  const hairNorm = register(createNormalTextureFromHeight(gl, anisoExt, maxAniso, hairHeight, hairSize, hairSize, 0.55));

  // 6. Eye Textures (Sclera + Male/Female Irises)
  const [scleraC, scleraCtx] = makeCanvas(128, 128);
  if (scleraC && scleraCtx) {
    const scleraGrad = scleraCtx.createLinearGradient(0, 0, 0, 128);
    scleraGrad.addColorStop(0.0, '#c6bfb7');
    scleraGrad.addColorStop(0.28, '#e3ddd4');
    scleraGrad.addColorStop(0.60, '#ebe6de');
    scleraGrad.addColorStop(1.0, '#dad3ca');
    scleraCtx.fillStyle = scleraGrad;
    scleraCtx.fillRect(0, 0, 128, 128);
  }
  const scleraMap = register(uploadCanvasTexture(gl, anisoExt, maxAniso, scleraC));
  const irisMap = register(buildIrisTexture(gl, anisoExt, maxAniso, '#542e16', '#6b3d1e', 'rgba(156, 98, 52, 0.36)'));
  const femaleIrisMap = register(buildIrisTexture(gl, anisoExt, maxAniso, '#4d2b15', '#7d4b24', 'rgba(182, 118, 60, 0.40)'));

  return {
    skinMap,
    skinNormMap,
    shirtMap,
    shirtNormMap,
    femaleTopMap,
    femaleTopNormMap,
    jeansMap,
    jeansNormMap,
    femaleJeansMap,
    shoeMap,
    shoeNorm,
    hairMap,
    hairNorm,
    scleraMap,
    irisMap,
    femaleIrisMap,
    dispose: () => {
      if (gl) {
        for (const tex of disposables) gl.deleteTexture(tex);
      }
      disposables.length = 0;
    }
  };
}
