import { useLocale, useT } from '../../../shared/i18n';
import type { Click } from '../../../shared/types';
import { Icon, IconTile, Keycap, MouseButtonIcon } from '../../../shared/ui';
import { hotkeyLabel } from '../../hotkeys';
import { useClickCount, useIsRunning } from '../hooks/useClicks';
import s from './ClickRow.module.css';

/** One row: icon, name, counter, hotkey, play button. */
export function ClickRow({ click, selected, onSelect, onToggle }: {
  click: Click;
  selected: boolean;
  onSelect: () => void;
  onToggle: () => void;
}) {
  const t = useT();
  const locale = useLocale();
  const running = useIsRunning(click.id);
  const count = useClickCount(click.id);
  const cls = [s.row, selected && s.selected, running && s.running].filter(Boolean).join(' ');
  return (
    <div
      className={cls}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      data-testid={`click-row-${click.id}`}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === 'Enter') onSelect(); }}
    >
      <IconTile><MouseButtonIcon button={click.button} /></IconTile>
      <div className={s.main}>
        <p className={s.name}>{click.name}</p>
        <p className={s.summary}>
          {t('clicks.rowSummary', { button: t(`button.${click.button}`), cps: click.cps, mode: t(`mode.${click.mode}`).toLowerCase() })}
        </p>
      </div>
      <span className={s.count}>{count.toLocaleString(locale)}</span>
      <Keycap>{hotkeyLabel(click.hotkey) ?? t('hotkeys.none')}</Keycap>
      <button
        type="button"
        className={`${s.play} ${running ? s.on : ''}`}
        aria-label={running ? t('clicks.stop', { name: click.name }) : t('clicks.start', { name: click.name })}
        onClick={(e) => { e.stopPropagation(); onToggle(); }}
      >
        <Icon name={running ? 'player-pause' : 'player-play'} />
      </button>
    </div>
  );
}
