import * as THREE from 'three';

/** Frame-rate independent lerp factor. */
export function damp(k: number, dt: number): number {
  return 1 - Math.exp(-k * dt);
}

export function createCanvas2D(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không cấp được canvas 2D');
  return { canvas, ctx };
}

export function createCaneTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas2D(128, 128);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#880000';
  ctx.beginPath();
  for (let i = -128; i < 256; i += 32) {
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 128);
    ctx.lineTo(i + 16, 128);
    ctx.lineTo(i - 16, 0);
  }
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  return texture;
}

export function createSnowflakeTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas2D(32, 32);

  const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.6)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 32, 32);

  return new THREE.CanvasTexture(canvas);
}

/** White, so vertex colors can tint it. */
export function createBlossomTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas2D(64, 64);
  ctx.translate(32, 32);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    ctx.rotate((Math.PI * 2) / 5);
    ctx.beginPath();
    ctx.ellipse(0, -17, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#a05a2c';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  return new THREE.CanvasTexture(canvas);
}

/** White, so vertex colors can tint it. */
export function createConfettiTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas2D(32, 32);
  ctx.translate(16, 16);
  ctx.rotate(0.5);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-11, -6, 22, 12);
  return new THREE.CanvasTexture(canvas);
}

export function createFlameTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = createCanvas2D(64, 128);
  const gradient = ctx.createRadialGradient(32, 88, 2, 32, 80, 60);
  gradient.addColorStop(0, '#fff6d0');
  gradient.addColorStop(0.3, '#ffc64a');
  gradient.addColorStop(0.7, '#ff7a1a');
  gradient.addColorStop(1, '#a02800');
  ctx.fillStyle = gradient;
  ctx.shadowColor = '#ff8a20';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.moveTo(32, 10);
  ctx.bezierCurveTo(40, 45, 54, 65, 54, 88);
  ctx.bezierCurveTo(54, 106, 44, 116, 32, 116);
  ctx.bezierCurveTo(20, 116, 10, 106, 10, 88);
  ctx.bezierCurveTo(10, 65, 24, 45, 32, 10);
  ctx.fill();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function createPlaceholderTexture(index: number): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);

  const hue = (index * 47) % 360;
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, `hsl(${hue}, 45%, 24%)`);
  gradient.addColorStop(1, `hsl(${(hue + 40) % 360}, 50%, 12%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 228, 160, 0.75)';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.translate(size / 2, size / 2);
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -70);
    ctx.moveTo(0, -45);
    ctx.lineTo(-20, -62);
    ctx.moveTo(0, -45);
    ctx.lineTo(20, -62);
    ctx.stroke();
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  ctx.fillStyle = 'rgba(255, 228, 160, 0.85)';
  ctx.font = '500 20px ui-monospace, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.fillText('YOUR PHOTO HERE', size / 2, size - 28);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
