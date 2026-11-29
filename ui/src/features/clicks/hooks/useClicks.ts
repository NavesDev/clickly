import { useAppState, useStats } from '../../../shared/state';
import type { Click } from '../../../shared/types';

const NONE: Click[] = [];

/** Clicks of a profile. */
export function useClicks(profileId: string) {
  return useAppState((s) => s.profiles.find((p) => p.id === profileId)?.clicks ?? NONE);
}

/** The profile and click shown in the editor, plus the profile list for the picker. */
export function useEditing() {
  return useAppState((s) => {
    const profile = s.profiles.find((p) => p.id === s.runtime.editing.profileId) ?? s.profiles[0];
    const click = profile.clicks.find((c) => c.id === s.runtime.editing.clickId) ?? null;
    return { profiles: s.profiles, profile, click, picking: s.runtime.picking };
  });
}

export function useIsRunning(clickId: string) {
  return useAppState((s) => s.runtime.running.includes(clickId));
}

export function useClickCount(clickId: string) {
  return useStats((s) => s.counts[clickId] ?? 0);
}
