import type { Mode } from '../types';

export interface KeyEventLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  targetIsInput: boolean;
}

export interface ShortcutState<F> {
  mode: Mode;
  focusTarget: F | null;
  uiHidden: boolean;
  debugVisible: boolean;
  onboardingOpen: boolean;
}

/**
 * Trạng thái mới sau một lần nhấn phím; trả về đúng tham chiếu cũ nếu phím bị bỏ qua.
 *
 * Hàm này thuần: khi `onboardingOpen` chuyển sang false, nơi gọi phải tự ghi localStorage.
 */
export function reduceKey<F>(
  state: ShortcutState<F>,
  e: KeyEventLike,
  demoActive: boolean,
): ShortcutState<F> {
  if (e.targetIsInput) return state;
  // Tổ hợp phím thuộc về trình duyệt/hệ điều hành (Ctrl+S, Cmd+H, Ctrl+D...).
  if (e.ctrlKey || e.metaKey || e.altKey) return state;
  // Demo tự điều khiển Mode, phím bấm xen vào sẽ xung đột.
  if (demoActive) return state;

  switch (e.key.toLowerCase()) {
    case 'escape':
      return { ...state, onboardingOpen: false };
    case 'h':
      return { ...state, uiHidden: !state.uiHidden };
    case 'd':
      return { ...state, debugVisible: !state.debugVisible };
    case 't':
      return { ...state, mode: 'TREE', focusTarget: null };
    case 's':
      return { ...state, mode: 'SCATTER', focusTarget: null };
    default:
      return state;
  }
}
