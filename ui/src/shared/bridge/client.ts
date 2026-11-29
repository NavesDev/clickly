import type { Store } from '../state';
import type { Command } from '../types';
import { isCoreMessage, type Transport } from './messages';
import { createMockCore } from './mockCore';

interface WebView {
  postMessage(message: unknown): void;
  addEventListener(type: 'message', listener: (e: { data: unknown }) => void): void;
  removeEventListener(type: 'message', listener: (e: { data: unknown }) => void): void;
}

function getWebView(): WebView | null {
  const w = window as unknown as { chrome?: { webview?: WebView } };
  return w.chrome?.webview ?? null;
}

/** Talks to the AutoHotkey core through WebView2 (architecture D2). */
export function createWebViewTransport(webview: WebView): Transport {
  return {
    isMock: false,
    send: (cmd) => webview.postMessage(cmd),
    onMessage(listener) {
      const handler = (e: { data: unknown }) => {
        if (isCoreMessage(e.data)) listener(e.data);
      };
      webview.addEventListener('message', handler);
      return () => webview.removeEventListener('message', handler);
    },
  };
}

/** The real core inside Clickly.exe, or the mock core in a regular browser. */
export function createDefaultTransport(): Transport {
  const webview = getWebView();
  return webview ? createWebViewTransport(webview) : createMockCore({ keyboard: true });
}

let current: Transport | null = null;
let disconnect: (() => void) | null = null;

/** Feeds the store from a transport and asks the core for its first snapshot. */
export function connectBridge(store: Store, transport: Transport = createDefaultTransport()) {
  disconnect?.();
  current = transport;
  const off = transport.onMessage((msg) => store.receive(msg));
  disconnect = () => {
    off();
    if (current === transport) current = null;
  };
  transport.send({ type: 'ready' });
  return disconnect;
}

/** The only way UI code sends commands. Use it from a feature's command hooks. */
export const bridge = {
  send(cmd: Command) {
    current?.send(cmd);
  },
  get isMock() {
    return current?.isMock ?? false;
  },
};
