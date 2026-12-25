import * as fc from 'fast-check';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createUiStore } from '../state/uiStore';
import { CaptureController } from './CaptureController';

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

function setup(saveImage: () => Promise<boolean> = async () => true) {
  const ui = createUiStore();
  const save = vi.fn(saveImage);
  return { ui, save, capture: new CaptureController({ ui, saveImage: save }) };
}

describe('CaptureController', () => {
  // Feature: hand-control-upgrade, Property 13
  it('Property 13: Không lưu trùng', async () => {
    const step = fc.oneof(
      fc.constantFrom('save' as const, 'countdown' as const, 'cancel' as const),
      fc.integer({ min: 1, max: 2500 }),
    );
    let totalSaves = 0;
    await fc.assert(
      fc.asyncProperty(fc.array(step, { maxLength: 40 }), fc.integer({ min: 0, max: 3000 }), fc.boolean(), async (steps, duration, result) => {
        let running = 0;
        let allowed = 0;
        const { ui, save, capture } = setup(async () => {
          expect(++running).toBe(1);
          await new Promise((resolve) => setTimeout(resolve, duration));
          running--;
          return result;
        });
        for (const s of steps) {
          const { countdown, saveState } = ui.getState();
          const idle = countdown === 0 && saveState === 'idle';
          if (s === 'save') void capture.save();
          else if (s === 'countdown') capture.startCountdown();
          else if (s === 'cancel') {
            expect(capture.cancel()).toBe(countdown > 0);
            if (countdown > 0) allowed--;
          } else await vi.advanceTimersByTimeAsync(s);
          if (idle && (s === 'save' || s === 'countdown')) allowed++;
        }
        await vi.advanceTimersByTimeAsync(20_000);
        expect(save).toHaveBeenCalledTimes(allowed);
        expect(ui.getState()).toMatchObject({ countdown: 0, saveState: 'idle', saveHint: false });
        totalSaves += allowed;
        capture.dispose();
      }),
      { numRuns: 200 },
    );
    expect(totalSaves).toBeGreaterThan(50);
  });

  it('đếm 3, 2, 1 rồi lưu', async () => {
    const { ui, save, capture } = setup();
    capture.startCountdown();
    for (const n of [3, 2, 1]) {
      expect(ui.getState().countdown).toBe(n);
      expect(capture.locked).toBe(true);
      expect(save).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1000);
    }
    expect(save).toHaveBeenCalledTimes(1);
    expect(ui.getState()).toMatchObject({ countdown: 0, saveState: 'saved', saveHint: false });
    expect(capture.locked).toBe(false);
  });

  it('tự lưu bị chặn thì gợi ý bấm nút; bấm nút mà lỗi thì không gợi ý', async () => {
    const { ui, capture } = setup(async () => false);
    capture.startCountdown();
    await vi.advanceTimersByTimeAsync(3000);
    expect(ui.getState()).toMatchObject({ saveState: 'failed', saveHint: true });
    await vi.advanceTimersByTimeAsync(1600);
    await capture.save();
    expect(ui.getState()).toMatchObject({ saveState: 'failed', saveHint: false });
  });

  it('dispose khi đang đếm hoặc đang lưu thì không làm gì thêm', async () => {
    const counting = setup();
    counting.capture.startCountdown();
    counting.capture.dispose();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(counting.save).not.toHaveBeenCalled();

    const saving = setup(() => new Promise((resolve) => setTimeout(() => resolve(false), 500)));
    saving.capture.startCountdown();
    await vi.advanceTimersByTimeAsync(3100);
    saving.capture.dispose();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(saving.ui.getState()).toMatchObject({ countdown: 0, saveState: 'idle', saveHint: false });
    expect(vi.getTimerCount()).toBe(0);
  });
});
