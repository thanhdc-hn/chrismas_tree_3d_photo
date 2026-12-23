import * as THREE from 'three';

/**
 * Hệ số giảm chấn không phụ thuộc tốc độ khung hình: `lerp(a, b, k * dt)` cho cảm giác khác nhau
 * giữa màn hình 60Hz và 144Hz, còn 1 - e^(-k·dt) thì không.
 */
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

/** Sọc chéo đỏ trắng của kẹo gậy. */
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

/** Chấm tròn viền mềm dùng cho bông tuyết. */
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

/** Ảnh giữ chỗ khi không nạp được ảnh nào, để cây vẫn đầy đủ cả khi ngoại tuyến. */
export function createPlaceholderTexture(index: number): THREE.CanvasTexture {
  const size = 256;
  const { canvas, ctx } = createCanvas2D(size, size);

  const hue = (index * 47) % 360;
  const gradient = ctx.createLinearGradient(0, 0, size, size);
  gradient.addColorStop(0, `hsl(${hue}, 45%, 24%)`);
  gradient.addColorStop(1, `hsl(${(hue + 40) % 360}, 50%, 12%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  // Bông tuyết sáu cánh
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
