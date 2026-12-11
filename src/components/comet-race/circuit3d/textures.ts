import * as THREE from 'three';

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context for Three.js procedural texture');
  }
  return { canvas, ctx };
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  wrapS: THREE.Wrapping = THREE.ClampToEdgeWrapping,
  wrapT: THREE.Wrapping = THREE.ClampToEdgeWrapping
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = wrapS;
  tex.wrapT = wrapT;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, Math.min(16, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

export function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512);

  // Rich stadium turf with soft low-contrast diagonal mowing pattern
  ctx.fillStyle = '#112a1f';
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = 'rgba(24, 68, 46, 0.34)';
  const bandW = 64;
  for (let i = -512; i < 1024; i += bandW * 2) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + bandW, 0);
    ctx.lineTo(i + bandW + 512, 512);
    ctx.lineTo(i + 512, 512);
    ctx.closePath();
    ctx.fill();
  }

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(52, 211, 153, 0.04)' : 'rgba(2, 12, 8, 0.085)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = finalizeTexture(canvas, maxAnisotropy, THREE.RepeatWrapping, THREE.RepeatWrapping);
  tex.repeat.set(30, 30);
  return tex;
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 512);

  ctx.fillStyle = '#191f2b';
  ctx.fillRect(0, 0, 512, 512);

  const groove = ctx.createLinearGradient(0, 0, 512, 0);
  groove.addColorStop(0, 'rgba(8, 12, 20, 0.28)');
  groove.addColorStop(0.24, 'rgba(4, 7, 14, 0.54)');
  groove.addColorStop(0.45, 'rgba(18, 24, 36, 0.14)');
  groove.addColorStop(0.55, 'rgba(18, 24, 36, 0.14)');
  groove.addColorStop(0.76, 'rgba(4, 7, 14, 0.54)');
  groove.addColorStop(1, 'rgba(8, 12, 20, 0.28)');
  ctx.fillStyle = groove;
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 5500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const shade = 24 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 12}, 0.28)`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(14, 0, 11, 512);
  ctx.fillRect(487, 0, 11, 512);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(252, 24, 8, 108);
  ctx.fillRect(252, 280, 8, 108);

  return finalizeTexture(canvas, maxAnisotropy, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping);
}

export function createPitLaneTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#171f2d';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.5, 1.5);
  }

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(10, 0, 7, 256);
  ctx.fillRect(239, 0, 7, 256);

  ctx.fillStyle = 'rgba(251, 191, 36, 0.5)';
  ctx.fillRect(126, 20, 4, 84);
  ctx.fillRect(126, 148, 4, 84);

  return finalizeTexture(canvas, maxAnisotropy, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping);
}

export function createCurbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 512);

  const blocks = 4;
  const bh = 512 / blocks;
  for (let i = 0; i < blocks; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
    ctx.fillRect(0, i * bh, 256, bh);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.26)';
    ctx.fillRect(0, i * bh, 256, 4);
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.fillRect(0, 0, 24, 512);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.fillRect(232, 0, 24, 512);

  return finalizeTexture(canvas, maxAnisotropy, THREE.ClampToEdgeWrapping, THREE.RepeatWrapping);
}

export function createRunoffTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#0e1627';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(56, 189, 248, 0.2)';
  ctx.lineWidth = 9;
  for (let i = -256; i < 512; i += 48) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();
  }

  const tex = finalizeTexture(canvas, maxAnisotropy, THREE.RepeatWrapping, THREE.RepeatWrapping);
  tex.repeat.set(4, 20);
  return tex;
}

export function createCheckeredTexture(maxAnisotropy: number, cols = 16, rows = 4): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(1024, 256);
  const cw = 1024 / cols;
  const ch = 256 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f8fafc' : '#090d16';
      ctx.fillRect(c * cw, r * ch, cw + 0.5, ch + 0.5);
    }
  }
  return finalizeTexture(canvas, maxAnisotropy);
}

export function createBaySignTexture(
  bayNumber: number,
  occupied: boolean,
  plate: string | undefined,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(512, 256);
  const numStr = String(bayNumber).padStart(2, '0');

  ctx.fillStyle = '#060c1a';
  ctx.fillRect(0, 0, 512, 256);

  const accent = occupied ? '#f97316' : '#10b981';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, 498, 242);

  ctx.fillStyle = occupied ? '#7c2d12' : '#064e3b';
  ctx.beginPath();
  ctx.roundRect(32, 26, 448, 62, 12);
  ctx.fill();

  ctx.fillStyle = occupied ? '#fdba74' : '#34d399';
  ctx.font = 'bold 32px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(occupied ? (plate ? `BOX · ${plate}` : 'EM EXECUÇÃO') : 'BOX LIVRE', 256, 58);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 110px monospace';
  ctx.fillText(numStr, 256, 172);

  return finalizeTexture(canvas, maxAnisotropy);
}

export function createFloorDecalTexture(
  badgeNum: string,
  title: string,
  subtitle: string,
  accentColor: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(1024, 384);

  const bgGrad = ctx.createLinearGradient(0, 0, 1024, 384);
  bgGrad.addColorStop(0, 'rgba(9, 16, 33, 0.96)');
  bgGrad.addColorStop(1, 'rgba(4, 9, 20, 0.96)');
  ctx.fillStyle = bgGrad;
  ctx.beginPath();
  ctx.roundRect(14, 14, 996, 356, 42);
  ctx.fill();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.roundRect(14, 14, 996, 356, 42);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(27, 27, 970, 330, 32);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.roundRect(48, 54, 166, 166, 26);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = accentColor;
  ctx.font = '900 88px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badgeNum, 131, 140);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 66px system-ui, -apple-system, sans-serif';
  ctx.fillText(title, 256, 116);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 38px monospace';
  ctx.fillText(subtitle, 256, 189);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.beginPath();
  ctx.roundRect(52, 268, 920, 40, 20);
  ctx.fill();

  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(52, 268, 610, 40, 20);
  ctx.fill();

  return finalizeTexture(canvas, maxAnisotropy);
}
