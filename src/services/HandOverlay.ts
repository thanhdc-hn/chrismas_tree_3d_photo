import type { HandReading, Landmarks } from '../core/handShape';

const BONES = [
  [0, 1, 2, 3, 4],
  [0, 5, 6, 7, 8],
  [5, 9, 10, 11, 12],
  [9, 13, 14, 15, 16],
  [13, 17, 18, 19, 20],
  [0, 17],
];

const BONE_COLOR = 'rgba(212, 175, 55, 0.8)';
const JOINT_COLOR = '#fceea7';
const RING_TRACK_COLOR = 'rgba(255, 255, 255, 0.25)';
const RING_COLOR = '#ffffff';
const RING_DONE_COLOR = '#7dffa0';

/** The canvas shares the video's object-fit and mirroring, so landmarks map to it directly. */
export class HandOverlay {
  private readonly ctx: CanvasRenderingContext2D | null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d');
  }

  draw(
    hands: readonly Landmarks[],
    hand: HandReading | null,
    progress: number,
    video: { videoWidth: number; videoHeight: number },
  ): void {
    const { canvas, ctx } = this;
    if (!ctx) return;
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
    this.clear();
    for (const lm of hands) this.drawSkeleton(ctx, lm);
    if (hand && progress > 0) this.drawRing(ctx, hand, progress);
  }

  clear(): void {
    this.ctx?.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  private drawSkeleton(ctx: CanvasRenderingContext2D, lm: Landmarks): void {
    const { width, height } = this.canvas;

    ctx.strokeStyle = BONE_COLOR;
    ctx.lineWidth = width * 0.008;
    ctx.beginPath();
    for (const [first, ...rest] of BONES) {
      ctx.moveTo(lm[first].x * width, lm[first].y * height);
      for (const i of rest) ctx.lineTo(lm[i].x * width, lm[i].y * height);
    }
    ctx.stroke();

    ctx.fillStyle = JOINT_COLOR;
    for (const { x, y } of lm) {
      ctx.beginPath();
      ctx.arc(x * width, y * height, width * 0.009, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawRing(ctx: CanvasRenderingContext2D, { x, y, size }: HandReading, progress: number): void {
    const { width, height } = this.canvas;
    // Back from the mirrored [-1, 1] range to the video's own coordinates
    const centerX = ((1 - x) / 2) * width;
    const centerY = ((1 + y) / 2) * height;
    const arc = (color: string, turn: number) => {
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.arc(centerX, centerY, size * height * 0.6, -Math.PI / 2, Math.PI * (2 * turn - 0.5));
      ctx.stroke();
    };
    ctx.lineWidth = width * 0.014;
    arc(RING_TRACK_COLOR, 1);
    arc(progress < 1 ? RING_COLOR : RING_DONE_COLOR, progress);
  }
}
