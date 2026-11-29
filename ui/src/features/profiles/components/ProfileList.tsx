import type { Profile } from '../../../shared/types';
import { useProfileCommands } from '../hooks/useProfileCommands';
import { ProfileCard } from './ProfileCard';

/** General first, then game profiles. */
export function ProfileList({ profiles, activeProfileId }: { profiles: Profile[]; activeProfileId: string | null }) {
  const { setEnabled, remove } = useProfileCommands();
  const ordered = [...profiles].sort((a, b) => Number(b.builtin) - Number(a.builtin));
  return (
    <div>
      {ordered.map((p) => (
        <ProfileCard
          key={p.id}
          profile={p}
          live={p.id === activeProfileId}
          onToggle={(on) => setEnabled(p.id, on)}
          onRemove={() => remove(p.id)}
        />
      ))}
    </div>
  );
}
