import { bridge } from '../../../shared/bridge';
import { useAppState } from '../../../shared/state';

/** Version, channel, and the updater's progress (architecture D12). */
export function useUpdate() {
  const version = useAppState((s) => s.version);
  const channel = useAppState((s) => s.channel);
  const update = useAppState((s) => s.runtime.update);
  return { version, channel, update };
}

export function useUpdateCommands() {
  return {
    check: () => bridge.send({ type: 'checkUpdate' }),
    install: () => bridge.send({ type: 'installUpdate' }),
  };
}
