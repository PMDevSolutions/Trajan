import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { APP_NAME } from '../shared/product';
import { activeManifest, chosenProductId } from './active-product';
import { App } from './App';
import './styles/app.css';

// The window is titled after the app and the toolkit it is showing; index.html names neither.
document.title = chosenProductId ? `${APP_NAME} · ${activeManifest.displayName}` : APP_NAME;

const container = document.getElementById('root');
if (!container) throw new Error('Root element #root not found');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
