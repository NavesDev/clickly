import { useAppState } from '../../../shared/state';
import type { HotkeyTarget } from '../../../shared/types';
import { sameTarget } from '../utils/format';

export function useGlobalHotkeys() {
  return useAppState((s) => ({ master: s.master.hotkey, ...s.globalHotkeys }));
}

export function useIsRecording(target: HotkeyTarget) {
  return useAppState((s) => sameTarget(s.runtime.recording, target));
}

export function useLastRecord() {
  return useAppState((s) => ({ result: s.runtime.lastRecord, warnConflicts: s.settings.warnConflicts }));
}

export function useWarnConflicts() {
  return useAppState((s) => s.settings.warnConflicts);
}

export function useHotkeyProfiles() {
  return useAppState((s) => ({ profiles: s.profiles, editingProfileId: s.runtime.editing.profileId }));
}
