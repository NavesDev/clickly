import { useAppState } from '../../../shared/state';

export function useSettings() {
  return useAppState((s) => ({ ...s.settings, startDisabled: s.master.startDisabled, version: s.version }));
}

/** Theme, for the app shell. */
export function useTheme() {
  return useAppState((s) => s.settings.theme);
}
