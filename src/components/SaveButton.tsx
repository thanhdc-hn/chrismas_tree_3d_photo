import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';
import type { SaveState } from '../state/uiStore';

const LABEL: Record<SaveState, string> = {
  idle: 'Save Image',
  saving: 'Saving…',
  saved: 'Saved',
  failed: 'Failed',
};

export function SaveButton() {
  const { captureRef } = useAppServices();
  const state = useUiStore((s) => s.saveState);
  const counting = useUiStore((s) => s.countdown > 0);

  return (
    <button
      className="upload-btn"
      id="save-btn"
      type="button"
      disabled={state !== 'idle' || counting}
      onClick={() => void captureRef.current?.save()}
    >
      {LABEL[state]}
    </button>
  );
}
