import { useAppState, useStats } from '../../../shared/state';

export function useStatus() {
  return useAppState((s) => {
    const find = (id: string | null) => s.profiles.find((p) => p.id === id) ?? null;
    return {
      masterOn: s.master.enabled,
      masterHotkey: s.master.hotkey,
      runningCount: s.runtime.running.length,
      active: find(s.runtime.activeProfileId),
      focusedGame: find(s.runtime.focusedGameProfileId),
      editingProfileId: s.runtime.editing.profileId,
    };
  });
}

export function useStatusStats() {
  const total = useStats((s) => s.total);
  const elapsedMs = useStats((s) => s.elapsedMs);
  return { total, elapsedMs };
}

/** Name of the active profile, for the sidebar. */
export function useActiveProfileName() {
  return useAppState((s) => s.profiles.find((p) => p.id === s.runtime.activeProfileId)?.name ?? null);
}
