import type { UiStore } from '../state/uiStore';

const COUNTDOWN_FROM = 3;
const COUNTDOWN_STEP_MS = 1000;
const RESET_MS = 1600;
const HINT_MS = 6000;

export interface CaptureDeps {
  ui: UiStore;
  saveImage: () => Promise<boolean>;
}

/** Shared by the button and the V sign, so two saves never overlap. */
export class CaptureController {
  private countdownTimer: ReturnType<typeof setTimeout> | undefined;
  private resetTimer: ReturnType<typeof setTimeout> | undefined;
  private hintTimer: ReturnType<typeof setTimeout> | undefined;
  private disposed = false;

  constructor(private readonly deps: CaptureDeps) {}

  /** True while the picture must not change. */
  get locked(): boolean {
    const { countdown, saveState } = this.deps.ui.getState();
    return countdown > 0 || saveState === 'saving';
  }

  async save(): Promise<void> {
    if (this.idle) await this.run();
  }

  startCountdown(): void {
    if (this.idle) this.count(COUNTDOWN_FROM);
  }

  /** Returns whether there was a countdown to cancel. */
  cancel(): boolean {
    if (this.deps.ui.getState().countdown === 0) return false;
    clearTimeout(this.countdownTimer);
    this.deps.ui.patch({ countdown: 0 });
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.countdownTimer);
    clearTimeout(this.resetTimer);
    clearTimeout(this.hintTimer);
    this.deps.ui.patch({ countdown: 0, saveState: 'idle', saveHint: false });
  }

  private get idle(): boolean {
    const { countdown, saveState } = this.deps.ui.getState();
    return !this.disposed && countdown === 0 && saveState === 'idle';
  }

  private count(countdown: number): void {
    this.deps.ui.patch({ countdown });
    this.countdownTimer = setTimeout(() => {
      if (countdown > 1) this.count(countdown - 1);
      else void this.run().then((saved) => saved || this.showHint());
    }, COUNTDOWN_STEP_MS);
  }

  private async run(): Promise<boolean> {
    const { ui, saveImage } = this.deps;
    clearTimeout(this.hintTimer);
    ui.patch({ countdown: 0, saveState: 'saving', saveHint: false });
    let saved = false;
    try {
      saved = await saveImage();
    } catch (err) {
      console.error('[tree] Lưu ảnh thất bại', err);
    }
    if (this.disposed) return saved;
    ui.patch({ saveState: saved ? 'saved' : 'failed' });
    this.resetTimer = setTimeout(() => ui.patch({ saveState: 'idle' }), RESET_MS);
    return saved;
  }

  /** Browsers may block a save that no tap or click started. */
  private showHint(): void {
    if (this.disposed) return;
    this.deps.ui.patch({ saveHint: true });
    this.hintTimer = setTimeout(() => this.deps.ui.patch({ saveHint: false }), HINT_MS);
  }
}
