import { useAppState } from '../../../shared/state';

export function useProfiles() {
  return useAppState((s) => ({
    profiles: s.profiles,
    activeProfileId: s.runtime.activeProfileId,
    notice: s.runtime.notice,
    autoSwitch: s.settings.autoSwitchProfile,
    pauseOnFocusChange: s.settings.pauseOnFocusChange,
  }));
}
