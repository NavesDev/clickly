import '@tabler/icons-webfont/dist/tabler-icons.min.css';
import '../shared/styles/global.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createSetupTransport } from './bridge/transport';
import { setupStore } from './hooks/useSetup';
import { SetupApp } from './SetupApp';

setupStore.connect(createSetupTransport());
document.documentElement.lang = navigator.language.toLowerCase().startsWith('pt') ? 'pt-BR' : 'en';

// The WebView2 context menu doesn't belong in a desktop app, except in the folder field.
if (!import.meta.env.DEV) {
  document.addEventListener('contextmenu', (e) => {
    if ((e.target as HTMLElement).tagName !== 'INPUT') e.preventDefault();
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SetupApp />
  </StrictMode>,
);
