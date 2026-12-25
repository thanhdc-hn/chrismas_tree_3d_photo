import type { Greeting } from '../core/greeting';
import { useOnboarding } from '../hooks/useOnboarding';
import { useUiStore } from '../hooks/useUiStore';

export function GreetingCard({ greeting: { to, message } }: { greeting: Greeting }) {
  const { openOnboarding } = useOnboarding();
  // The guide does not open by itself on a greeting link, so offer it here
  const showGuideButton = useUiStore((s) => !s.cameraAllowed && !s.uiHidden);

  return (
    <div id="greeting">
      {to && <p className="greeting-to">{to}</p>}
      {message && <p>{message}</p>}
      {showGuideButton && (
        <button className="upload-btn" id="greeting-guide-btn" type="button" onClick={openOnboarding}>
          Control by hand
        </button>
      )}
    </div>
  );
}
