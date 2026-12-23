import { useEffect, useState } from 'react';
import { useAppServices } from '../state/AppServices';

type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

const LABEL: Record<SaveState, string> = {
  idle: 'Save Image',
  saving: 'Saving…',
  saved: 'Saved',
  failed: 'Failed',
};
const RESET_MS = 1600;

export function SaveButton() {
  const { controllerRef } = useAppServices();
  const [state, setState] = useState<SaveState>('idle');

  useEffect(() => {
    if (state !== 'saved' && state !== 'failed') return;
    const timer = setTimeout(() => setState('idle'), RESET_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const save = async () => {
    setState('saving');
    try {
      const saved = await controllerRef.current?.saveImage();
      setState(saved ? 'saved' : 'failed');
    } catch (err) {
      console.error('[tree] Lưu ảnh thất bại', err);
      setState('failed');
    }
  };

  return (
    <button className="upload-btn" id="save-btn" type="button" disabled={state !== 'idle'} onClick={save}>
      {LABEL[state]}
    </button>
  );
}
