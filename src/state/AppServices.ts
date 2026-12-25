import { createContext, useContext, type RefObject } from 'react';
import type { Theme } from '../core/theme';
import type { CaptureController } from '../services/CaptureController';
import type { SceneController } from '../three/SceneController';
import type { AppState } from '../types';
import type { UiStore } from './uiStore';

export interface AppServices {
  appState: AppState;
  uiStore: UiStore;
  theme: Theme;
  controllerRef: RefObject<SceneController | null>;
  captureRef: RefObject<CaptureController | null>;
  videoRef: RefObject<HTMLVideoElement | null>;
  overlayRef: RefObject<HTMLCanvasElement | null>;
}

const AppServicesContext = createContext<AppServices | null>(null);

export const AppServicesProvider = AppServicesContext.Provider;

export function useAppServices(): AppServices {
  const services = useContext(AppServicesContext);
  if (!services) throw new Error('useAppServices must be used inside AppServicesProvider');
  return services;
}
