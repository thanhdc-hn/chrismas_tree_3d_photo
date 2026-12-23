import type { WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { createCanvas2D } from './utils';

const TITLE = 'Merry Christmas';
const WATERMARK = 'github.com/Timo8848/gesture-Christmas_tree-3d_with_photo';

export async function saveImage(composer: EffectComposer, renderer: WebGLRenderer): Promise<boolean> {
  const source = renderer.domElement;

  // The WebGL buffer is cleared after display, so render and read in the same task
  composer.render();
  const { canvas, ctx } = createCanvas2D(source.width, source.height);
  ctx.drawImage(source, 0, 0);
  drawTitle(ctx, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return false;

  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  // iOS Safari ignores the download attribute, so open a tab to save from
  const saved = isIOS()
    ? window.open(url, '_blank') !== null // null when the popup is blocked
    : clickDownload(url, `christmas-tree-${stamp}.png`);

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

function isIOS(): boolean {
  // iPadOS 13+ reports itself as a Mac
  const ua = navigator.userAgent;
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function drawTitle(ctx: CanvasRenderingContext2D, width: number, height: number): void {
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
  ctx.fillText(TITLE, width / 2, (60 + 52) * scale);

  ctx.shadowBlur = 0;
  ctx.letterSpacing = '0px';
  ctx.font = `400 ${Math.round(14 * scale)}px ui-monospace, Menlo, monospace`;
  ctx.fillStyle = 'rgba(212, 175, 55, 0.35)';
  ctx.textAlign = 'right';
  ctx.fillText(WATERMARK, width - 28 * scale, height - 24 * scale);
}
