import { useT } from '../../../shared/i18n';
import type { Profile } from '../../../shared/types';
import { IconTile, MouseButtonIcon, Row } from '../../../shared/ui';
import { HotkeyChip } from './HotkeyChip';

/** The click hotkeys of one profile, each re-recordable. */
export function ClickHotkeys({ profile }: { profile: Profile }) {
  const t = useT();
  return (
    <div>
      {profile.clicks.map((c, i) => (
        <Row
          key={c.id}
          flush={i === 0}
          label={
            <span style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <IconTile small><MouseButtonIcon button={c.button} /></IconTile>
              <span>
                {c.name}
                <small style={{ display: 'block', fontSize: 12, color: 'var(--text-muted)' }}>
                  {t(`button.${c.button}`)} · {t(`mode.${c.mode}`).toLowerCase()}
                </small>
              </span>
            </span>
          }
        >
          <HotkeyChip target={{ kind: 'click', clickId: c.id }} hotkey={c.hotkey} name={c.name} />
        </Row>
      ))}
    </div>
  );
}
