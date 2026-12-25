import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';

/** Lets people without a camera blow out the candles too. */
export function BirthdayWish() {
  const { appState, controllerRef } = useAppServices();
  const lit = useUiStore((s) => s.candlesLit);

  const blow = () => {
    // The cake may be scattered or behind a photo, so bring it back first
    if (controllerRef.current?.blowCandles(1)) return;
    appState.mode = 'TREE';
    appState.focusTarget = null;
  };

  return (
    <div id="birthday-wish" className="subtitle">
      {lit && <p>Make a wish, then wave your hand</p>}
      <button
        className="upload-btn"
        id="candles-btn"
        type="button"
        onClick={lit ? blow : () => controllerRef.current?.lightCandles()}
      >
        {lit ? 'Blow Out' : 'Light Again'}
      </button>
    </div>
  );
}
