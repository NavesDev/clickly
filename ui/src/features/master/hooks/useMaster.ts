import { useAppState } from '../../../shared/state';

/** Reads master.enabled and its hotkey. */
export function useMaster() {
  return useAppState((s) => ({ enabled: s.master.enabled, hotkey: s.master.hotkey }));
}
