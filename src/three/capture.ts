import type { WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { wrapText, type Greeting } from '../core/greeting';
import { isIOS } from '../core/platform';
import type { Theme } from '../core/theme';
import { createCanvas2D } from './utils';

const WATERMARK = 'github.com/Timo8848/gesture-Christmas_tree-3d_with_photo';

export async function saveImage(
  composer: EffectComposer,
  renderer: WebGLRenderer,
  { title, imagePrefix }: Theme,
  greeting: Greeting | null,
): Promise<boolean> {
  const source = renderer.domElement;

  // The WebGL buffer is cleared after display, so render and read in the same task
  composer.render();
  const { canvas, ctx } = createCanvas2D(source.width, source.height);
  ctx.drawImage(source, 0, 0);
  drawTitle(ctx, canvas.width, canvas.height, title);
  if (greeting) drawGreeting(ctx, canvas.width, canvas.height, greeting);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return false;

  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  // iOS Safari ignores the download attribute, so open a tab to save from
  const saved = isIOS(navigator)
    ? window.open(url, '_blank') !== null // null when the popup is blocked
    : clickDownload(url, `${imagePrefix}-${stamp}.png`);

  // Give the browser time to read the blob
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  return saved;
}

function clickDownload(url: string, filename: string): true {
  const link = document.createElement('a');
  link.download = filename;
  link.href = url;
  link.click();
  return true;
}

function drawGreeting(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  { to, message }: Greeting,
): void {
  const size = Math.round(Math.min(width * 0.055, height * 0.045));
  const maxWidth = Math.min(width * 0.86, height);

  // Same font as #greeting in style.css, so it is already loaded
  ctx.font = `600 ${size}px "Dancing Script", cursive`;
  ctx.letterSpacing = '0px';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fceea7';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.9)';
  ctx.shadowBlur = size / 2;

  const lines = [to, ...wrapText(message, maxWidth, (line) => ctx.measureText(line).width)].filter(Boolean);
  const lineHeight = size * 1.35;
  const lastLine = height - size * 1.8;
  lines.forEach((line, i) => {
    ctx.fillText(line, width / 2, lastLine - (lines.length - 1 - i) * lineHeight, maxWidth);
  });
}

function drawTitle(ctx: CanvasRenderingContext2D, width: number, height: number, title: string): void {
  const scale = width / 1600;

  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(252, 238, 167, 0.5)';
  ctx.shadowBlur = 40 * scale;

  const size = Math.round(52 * scale);
  ctx.font = `400 ${size}px Cinzel, "Times New Roman", serif`;
  ctx.letterSpacing = `${Math.round(6 * scale)}px`;

  const gradient = ctx.createLinearGradient(0, 60 * scale, 0, 60 * scale + size);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(1, '#eebb66');
  ctx.fillStyle = gradient;
  ctx.fillText(title, width / 2, (60 + 52) * scale);

  ctx.shadowBlur = 0;
  ctx.letterSpacing = '0px';
  ctx.font = `400 ${Math.round(14 * scale)}px ui-monospace, Menlo, monospace`;
  ctx.fillStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.textAlign = 'right';
  ctx.fillText(WATERMARK, width - 28 * scale, height - 24 * scale);
}
