import { useOnboarding } from '../hooks/useOnboarding';
import { useUiStore } from '../hooks/useUiStore';

const GESTURES = [
  { emoji: '✊', name: 'Closed fist', effect: 'Gathers the particles into a tree' },
  { emoji: '🖐️', name: 'Open palm', effect: 'Bursts into a nebula; move your hand to turn the view' },
  { emoji: '☝️', name: 'Index finger up', effect: 'Brings a random photo up close' },
  { emoji: '👋', name: 'Wave left or right', effect: 'Spins the tree, or changes the photo you are viewing' },
  { emoji: '✌️', name: 'V sign', effect: 'Saves a picture after a 3-second countdown' },
  { emoji: '🤲', name: 'Two hands', effect: 'Move them apart to zoom in, together to zoom out' },
];

export function OnboardingDialog() {
  const open = useUiStore((s) => s.onboardingOpen);
  const { closeOnboarding } = useOnboarding();

  return (
    <div id="onboarding" hidden={!open}>
      <div className="onboarding-card">
        <h2>Control the Tree by Hand</h2>
        <ul className="gesture-list">
          {GESTURES.map(({ emoji, name, effect }) => (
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
