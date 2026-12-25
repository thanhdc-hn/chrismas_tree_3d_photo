// A separate page, so writing a card does not load the 3D scene or the hand model
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { CardForm } from './components/CardForm';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <CardForm />
  </StrictMode>,
);
