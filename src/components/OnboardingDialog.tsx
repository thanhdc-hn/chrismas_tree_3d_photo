import type { Theme } from '../core/theme';
import { useOnboarding } from '../hooks/useOnboarding';
import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';

const gestures = ({ fistEffect, palmEffect, waveEffect }: Theme) => [
  { emoji: '✊', name: 'Closed fist', effect: fistEffect },
  { emoji: '🖐️', name: 'Open palm', effect: palmEffect },
  { emoji: '☝️', name: 'Index finger up', effect: 'Opens a photo; tilt the finger left or right to change it' },
  { emoji: '👋', name: 'Wave left or right', effect: waveEffect },
  { emoji: '✌️', name: 'V sign', effect: 'Saves a picture after a 3-second countdown' },
  { emoji: '🤲', name: 'Two hands', effect: 'Move them apart to zoom in, together to zoom out' },
];

export function OnboardingDialog() {
  const open = useUiStore((s) => s.onboardingOpen);
  const { closeOnboarding } = useOnboarding();
  const { theme } = useAppServices();

  return (
    <div id="onboarding" hidden={!open}>
      <div className="onboarding-card">
        <h2>{theme.guideTitle}</h2>
        <ul className="gesture-list">
          {gestures(theme).map(({ emoji, name, effect }) => (
            <li key={name}>
              <span className="gesture-emoji">{emoji}</span>
              <strong>{name}</strong>
              <span>{effect}</span>
            </li>
          ))}
        </ul>
        <p className="onboarding-note">
          Start turns on your camera. The video never leaves your browser.
          <br />
          No camera? Drag, scroll, and press <kbd>T</kbd> <kbd>S</kbd> to switch shapes or <kbd>P</kbd>{' '}
          <kbd>←</kbd> <kbd>→</kbd> to view photos.
        </p>
        <button
          className="upload-btn onboarding-start"
          id="onboarding-close"
          type="button"
          onClick={closeOnboarding}
        >
          Start
        </button>
      </div>
    </div>
  );
}
