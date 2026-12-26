import { useLayoutEffect, type ChangeEvent } from 'react';
import { occasionParam, type Occasion } from '../core/occasion';
import { useOnboarding } from '../hooks/useOnboarding';
import { useUiStore } from '../hooks/useUiStore';
import { useAppServices } from '../state/AppServices';
import { CameraControls } from './CameraControls';
import { SaveButton } from './SaveButton';

function useBodyClass(name: string, active: boolean): void {
  useLayoutEffect(() => {
    document.body.classList.toggle(name, active);
    return () => document.body.classList.remove(name);
  }, [name, active]);
}

export function UILayer({ occasion }: { occasion: Occasion }) {
  const param = occasionParam(occasion);
  const { controllerRef, theme } = useAppServices();
  const { openOnboarding } = useOnboarding();
  useBodyClass('ui-hidden-all', useUiStore((s) => s.uiHidden));
  useBodyClass('camera-hidden', useUiStore((s) => s.cameraHidden));
  useBodyClass('debug-visible', useUiStore((s) => s.debugVisible));

  const addPhotos = ({ currentTarget: input }: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(input.files ?? []);
    // Otherwise picking the same folder again fires no change event
    input.value = '';
    controllerRef.current?.photos.addFiles(files);
  };

  return (
    <div id="ui-layer">
      <h1 className={theme.title.length > 16 ? 'long-title' : undefined}>{theme.title}</h1>

      <div className="controls-wrapper">
        <div className="btn-group">
          <label className="upload-btn">
            Select Folder
            <input type="file" id="folder-input" webkitdirectory="" multiple onChange={addPhotos} />
          </label>
          <label className="upload-btn">
            Select Files
            <input type="file" id="file-input" multiple accept="image/*" onChange={addPhotos} />
          </label>
        </div>
        <div className="btn-group">
          <SaveButton />
          <button className="upload-btn" id="help-btn" type="button" onClick={openOnboarding}>
            Controls
          </button>
          <a className="upload-btn" id="create-card-link" href={`/create/${param ? `?${param.join('=')}` : ''}`}>
            Create Card
          </a>
        </div>
        <CameraControls />
        <p className="hint-text">
          Drag to rotate · Scroll to zoom
          <br />
          H hide UI · C camera · {theme.shortcuts} · P photo · D debug
        </p>
      </div>
    </div>
  );
}
