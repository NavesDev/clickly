import { CANCELLED, type InstallStep, type SetupAction, type SetupCommand, type SetupInfo, type SetupMessage, type SetupTransport } from './messages';

/**
 * A stand-in for ClicklySetup.exe, so `npm run dev:setup` and the tests run without AutoHotkey.
 * Nothing is installed. In the browser, ?installed=0.9.0 and ?uninstall simulate those cases.
 */

export interface MockSetupOptions {
  info?: Partial<SetupInfo>;
  /** Time per progress tick, in ms. 0 finishes synchronously (tests). */
  tickMs?: number;
  /** Makes this step fail, to try the error screen. */
  failAt?: InstallStep;
}

export interface MockSetup extends SetupTransport {
  readonly sent: SetupCommand[];
  dispose(): void;
}

const INSTALL_STEPS: InstallStep[] = ['webview2', 'files', 'shortcuts', 'register'];
const UNINSTALL_STEPS: InstallStep[] = ['files', 'shortcuts', 'register'];

export function infoFromUrl(search: string): Partial<SetupInfo> {
  const q = new URLSearchParams(search);
  const installed = q.get('installed');
  return {
    mode: q.has('uninstall') ? 'uninstall' : 'install',
    installed: installed || q.has('uninstall') ? { version: installed || '1.0.0', folder: 'C:\\Users\\you\\AppData\\Local\\Programs\\Clickly' } : null,
    appRunning: q.has('running'),
  };
}

export function createMockSetup(options: MockSetupOptions = {}): MockSetup {
  const info: SetupInfo = {
    version: '1.0.0',
    channel: 'stable',
    mode: 'install',
    installed: null,
    appRunning: false,
    defaultFolder: '%LOCALAPPDATA%\\Programs\\Clickly',
    ...options.info,
  };
  const tickMs = options.tickMs ?? 90;
  const listeners = new Set<(m: SetupMessage) => void>();
  const sent: SetupCommand[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let cancelled = false;

  const emit = (m: SetupMessage) => listeners.forEach((l) => l(m));

  function run(action: SetupAction) {
    cancelled = false;
    const steps = action === 'uninstall' ? UNINSTALL_STEPS : INSTALL_STEPS;
    let percent = 0;
    const tick = () => {
      if (cancelled) { emit({ type: 'error', action, step: '', message: CANCELLED }); return; }
      percent = Math.min(100, percent + (tickMs ? 4 : 25));
      const step = steps[Math.min(steps.length - 1, Math.floor((percent / 100) * steps.length))];
      if (options.failAt === step) {
        emit({ type: 'error', action, step, message: 'Access is denied.' });
        return;
      }
      emit({ type: 'progress', step, percent });
      if (percent < 100) {
        if (tickMs) timer = setTimeout(tick, tickMs);
        else tick();
        return;
      }
      info.installed = action === 'uninstall' ? null : { version: info.version, folder: info.defaultFolder };
      emit({ type: 'done', action });
    };
    tick();
  }

  function handle(cmd: SetupCommand) {
    sent.push(cmd);
    switch (cmd.type) {
      case 'ready': emit({ type: 'state', ...structuredClone(info) }); break;
      case 'install': info.defaultFolder = cmd.options.folder; run('install'); break;
      case 'update': run('update'); break;
      case 'repair': run('repair'); break;
      case 'uninstall': run('uninstall'); break;
      case 'cancel': cancelled = true; break;
      case 'browse': emit({ type: 'folder', path: 'D:\\Apps\\Clickly' }); break;
      default: break;
    }
  }

  return {
    isMock: true,
    sent,
    send: (cmd) => queueMicrotask(() => handle(cmd)),
    onMessage(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose() {
      if (timer) clearTimeout(timer);
      listeners.clear();
    },
  };
}
