import { isSetupMessage, type SetupTransport } from './messages';
import { createMockSetup, infoFromUrl } from './mockSetup';

interface WebView {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (e: { data: unknown }) => void): void;
  removeEventListener(type: 'message', listener: (e: { data: unknown }) => void): void;
}

/** ClicklySetup.exe through WebView2, or the mock setup in a regular browser. */
export function createSetupTransport(): SetupTransport {
  const webview = (window as unknown as { chrome?: { webview?: WebView } }).chrome?.webview;
  if (!webview) return createMockSetup({ info: infoFromUrl(window.location.search) });
  return {
    isMock: false,
    send: (cmd) => webview.postMessage(cmd),
    onMessage(listener) {
      const handler = (e: { data: unknown }) => {
        if (isSetupMessage(e.data)) listener(e.data);
      };
      webview.addEventListener('message', handler);
      return () => webview.removeEventListener('message', handler);
    },
  };
}
