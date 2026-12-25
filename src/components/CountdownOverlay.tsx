import { useUiStore } from '../hooks/useUiStore';

export function CountdownOverlay() {
  const countdown = useUiStore((s) => s.countdown);
  const saveHint = useUiStore((s) => s.saveHint);

  return (
    <div id="countdown" role="status">
      {countdown > 0 && (
        <>
          {/* The key restarts the animation for each number */}
          <span key={countdown} className="countdown-number">
            {countdown}
          </span>
          <span className="countdown-note">Esc to cancel</span>
        </>
      )}
      {saveHint && <span className="countdown-hint">Could not save automatically. Press Save Image.</span>}
    </div>
  );
}
