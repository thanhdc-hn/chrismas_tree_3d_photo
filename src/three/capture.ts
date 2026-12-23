/** Xuất khung hình hiện tại thành ảnh PNG có tiêu đề, không dính nút bấm như khi chụp màn hình. */
import type { WebGLRenderer } from 'three';
import type { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { createCanvas2D } from './utils';

const TITLE = 'Merry Christmas';
const WATERMARK = 'github.com/Timo8848/gesture-Christmas_tree-3d_with_photo';

/** Trả về true nếu đã kích hoạt được việc lưu ảnh. */
export async function saveImage(composer: EffectComposer, renderer: WebGLRenderer): Promise<boolean> {
  const source = renderer.domElement;

  // WebGL xóa bộ đệm sau khi hiển thị, nên phải vẽ lại rồi đọc điểm ảnh ngay trong cùng một task.
  composer.render();
  const { canvas, ctx } = createCanvas2D(source.width, source.height);
  ctx.drawImage(source, 0, 0);
  drawTitle(ctx, canvas.width, canvas.height);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return false;

  const url = URL.createObjectURL(blob);
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');

  // Không dò bằng `'download' in link` được: iOS Safari có thuộc tính đó nhưng bỏ qua nó.
  // Trên iOS thì mở tab mới để người dùng nhấn giữ và lưu.
  const saved = isIOS()
    ? window.open(url, '_blank') !== null // null khi trình duyệt chặn popup
    : clickDownload(url, `christmas-tree-${stamp}.png`);

  // Cho trình duyệt thời gian đọc xong blob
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
  // Từ iPadOS 13, userAgent giả làm máy Mac nên phải xét thêm số điểm chạm.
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
