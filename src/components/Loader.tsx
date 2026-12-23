import { useEffect, useState } from 'react';
import { useUiStore } from '../hooks/useUiStore';

// Matches the #loader opacity transition in style.css
const FADE_MS = 800;

/** Keep the markup in sync with the static loader in index.html. */
export function Loader() {
  const visible = useUiStore((s) => s.loaderVisible);
  const [removed, setRemoved] = useState(false);

  useEffect(() => {
    if (visible) return;
    const timer = setTimeout(() => setRemoved(true), FADE_MS);
    return () => clearTimeout(timer);
  }, [visible]);

  if (removed) return null;
  return (
    <div id="loader" style={{ opacity: visible ? 1 : 0 }}>
      <div className="spinner" />
      <div className="loader-text">Loading Memories</div>
    </div>
  );
}
