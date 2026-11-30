import { bridge } from '../shared/bridge';
import { useAppState } from '../shared/state';
import type { WindowAction } from '../shared/types';

/** Window chrome state and commands for the borderless window (MainWindow.ahk). */
export function useWindow() {
  const pinned = useAppState((s) => s.runtime.pinned);
  const version = useAppState((s) => s.version);
  const channel = useAppState((s) => s.channel);
  return {
    pinned,
    version,
    channel,
    isMock: bridge.isMock,
    action: (action: WindowAction) => bridge.send({ type: 'window', action }),
    drag: () => bridge.send({ type: 'dragWindow' }),
    simulateFocus: (exe: string | null) => bridge.send({ type: 'simulateFocus', exe }),
  };
}

export function useGameExes() {
  return useAppState((s) => s.profiles.filter((p) => !p.builtin && p.exe).map((p) => ({ name: p.name, exe: p.exe! })));
}
