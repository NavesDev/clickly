import { useSyncExternalStore } from 'react';
import {
  CANCELLED,
  type InstallOptions,
  type InstallStep,
  type SetupAction,
  type SetupCommand,
  type SetupInfo,
  type SetupMessage,
  type SetupTransport,
} from '../bridge/messages';

export type Screen = 'welcome' | 'options' | 'installing' | 'done' | 'existing' | 'uninstall';

export interface SetupView {
  info: SetupInfo | null;
  screen: Screen;
  /** Where Cancel or Back returns to. */
  home: Screen;
  options: InstallOptions;
  action: SetupAction | null;
  step: InstallStep | null;
  percent: number;
  error: { step: InstallStep | ''; message: string } | null;
  keepSettings: boolean;
}

const initial = (): SetupView => ({
  info: null,
  screen: 'welcome',
  home: 'welcome',
  options: { folder: '', startMenu: true, desktop: false, startWithWindows: false },
  action: null,
  step: null,
  percent: 0,
  error: null,
  keepSettings: true,
});

/** Setup's whole UI state. The installer is the source of truth; this only tracks the screens. */
export function createSetupStore() {
  let view = initial();
  let transport: SetupTransport | null = null;
  let off: (() => void) | null = null;
  const listeners = new Set<() => void>();

  const set = (patch: Partial<SetupView>) => {
    view = { ...view, ...patch };
    listeners.forEach((l) => l());
  };
  const send = (cmd: SetupCommand) => transport?.send(cmd);

  function receive(msg: SetupMessage) {
    switch (msg.type) {
      case 'state': {
        const { type: _, ...info } = msg;
        const home: Screen = info.mode === 'uninstall' ? 'uninstall' : info.installed ? 'existing' : 'welcome';
        // Later snapshots only refresh the info; the first one also picks the screen.
        if (view.info) set({ info });
        else set({ info, home, screen: home, options: { ...view.options, folder: info.installed?.folder ?? info.defaultFolder } });
        break;
      }
      case 'progress': set({ step: msg.step, percent: msg.percent }); break;
      case 'done': set({ screen: 'done', percent: 100, step: null }); break;
      case 'error':
        if (msg.message === CANCELLED) set({ screen: view.home, action: null });
        else set({ error: { step: msg.step, message: msg.message } });
        break;
      case 'folder': set({ options: { ...view.options, folder: msg.path } }); break;
    }
  }

  function start(action: SetupAction, cmd: SetupCommand) {
    set({ screen: 'installing', action, step: null, percent: 0, error: null });
    send(cmd);
  }

  const commands = {
    go: (screen: Screen) => set({ screen }),
    setOption: <K extends keyof InstallOptions>(key: K, value: InstallOptions[K]) => set({ options: { ...view.options, [key]: value } }),
    setKeepSettings: (keepSettings: boolean) => set({ keepSettings }),
    install: () => start('install', { type: 'install', options: view.options }),
    update: () => start('update', { type: 'update' }),
    repair: () => start('repair', { type: 'repair' }),
    uninstall: () => start('uninstall', { type: 'uninstall', keepSettings: view.keepSettings }),
    retry: () => {
      const a = view.action;
      if (a === 'install') commands.install();
      else if (a === 'update') commands.update();
      else if (a === 'repair') commands.repair();
      else if (a === 'uninstall') commands.uninstall();
    },
    cancel: () => send({ type: 'cancel' }),
    browse: () => send({ type: 'browse', current: view.options.folder }),
    launch: () => send({ type: 'launch' }),
    close: () => send({ type: 'window', action: 'close' }),
    minimize: () => send({ type: 'window', action: 'minimize' }),
    drag: () => send({ type: 'dragWindow' }),
  };

  return {
    getView: () => view,
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    connect(t: SetupTransport) {
      off?.();
      view = initial();
      transport = t;
      off = t.onMessage(receive);
      t.send({ type: 'ready' });
      return () => { off?.(); off = null; transport = null; };
    },
    get isMock() {
      return transport?.isMock ?? false;
    },
    commands,
  };
}

export type SetupStore = ReturnType<typeof createSetupStore>;

export const setupStore = createSetupStore();

export function useSetupView(): SetupView {
  return useSyncExternalStore(setupStore.subscribe, setupStore.getView);
}

export const setupCommands = setupStore.commands;

/** -1, 0, or 1, comparing dotted versions such as 1.0.0 and 0.9.1. */
export function compareVersions(a: string, b: string): number {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return Math.sign(d);
  }
  return 0;
}
