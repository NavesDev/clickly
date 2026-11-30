/** Messages between the Setup UI and setup/SetupBridge.ahk (architecture D11). */

export type SetupAction = 'install' | 'update' | 'repair' | 'uninstall';
export type InstallStep = 'webview2' | 'files' | 'shortcuts' | 'register';

export interface InstallOptions {
  folder: string;
  startMenu: boolean;
  desktop: boolean;
  startWithWindows: boolean;
}

export interface SetupInfo {
  version: string;
  /** "test" installs Clickly Test, next to Clickly (architecture D12). */
  channel: 'stable' | 'test';
  mode: 'install' | 'uninstall';
  installed: { version: string; folder: string } | null;
  appRunning: boolean;
  defaultFolder: string;
}

export type SetupMessage =
  | ({ type: 'state' } & SetupInfo)
  | { type: 'progress'; step: InstallStep; percent: number }
  | { type: 'done'; action: SetupAction }
  | { type: 'error'; action: SetupAction; step: InstallStep | ''; message: string }
  | { type: 'folder'; path: string };

export type SetupCommand =
  | { type: 'ready' }
  | { type: 'install'; options: InstallOptions }
  | { type: 'update' }
  | { type: 'repair' }
  | { type: 'uninstall'; keepSettings: boolean }
  | { type: 'cancel' }
  | { type: 'browse'; current: string }
  | { type: 'launch' }
  | { type: 'window'; action: 'minimize' | 'close' }
  | { type: 'dragWindow' };

/** The installer reports a user cancel as an error with this message. */
export const CANCELLED = 'cancelled';

const TYPES = new Set(['state', 'progress', 'done', 'error', 'folder']);

export function isSetupMessage(value: unknown): value is SetupMessage {
  return !!value && typeof value === 'object' && TYPES.has((value as { type?: string }).type ?? '');
}

export interface SetupTransport {
  readonly isMock: boolean;
  send(cmd: SetupCommand): void;
  onMessage(listener: (msg: SetupMessage) => void): () => void;
}
