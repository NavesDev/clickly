import { useClicks } from '../hooks/useClicks';
import { useClickCommands } from '../hooks/useClickCommands';
import { ClickRow } from './ClickRow';

/** Clicks of the profile being edited. */
export function ClickList({ profileId, selectedId }: { profileId: string; selectedId: string | null }) {
  const clicks = useClicks(profileId);
  const { select, toggle } = useClickCommands();
  return (
    <div>
      {clicks.map((c) => (
        <ClickRow
          key={c.id}
          click={c}
          selected={c.id === selectedId}
          onSelect={() => select(profileId, c.id === selectedId ? null : c.id)}
          onToggle={() => toggle(c.id)}
        />
      ))}
    </div>
  );
}
