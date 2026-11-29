import '@tabler/icons-webfont/dist/tabler-icons.min.css';
import './shared/styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { connectBridge } from './shared/bridge';
import { store } from './shared/state';

connectBridge(store);

// The WebView2 context menu and browser shortcuts don't belong in a desktop app.
if (!import.meta.env.DEV) {
  document.addEventListener('contextmenu', (e) => {
    const t = e.target as HTMLElement;
    if (t.tagName !== 'INPUT') e.preventDefault();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
