import { useLocale, useT } from '../../../shared/i18n';
import { Chip, Icon, type ChipTone } from '../../../shared/ui';
import { hotkeyLabel } from '../../hotkeys';
import { useStatus, useStatusStats } from '../hooks/useStatus';
import { useStatusCommands } from '../hooks/useStatusCommands';
import { formatElapsed } from '../utils/format';
import s from './StatusPanel.module.css';

/** Status panel on the Click tab: start/stop all, active profile, and stats. */
export function StatusPanel() {
  const t = useT();
  const locale = useLocale();
  const st = useStatus();
  const stats = useStatusStats();
  const { turnOn, startAll, stopAll } = useStatusCommands();

  const running = st.runningCount > 0;
  let goIcon = 'player-play';
  let goLabel = t('status.startAll');
  let goClass = s.go;
  let statusText = t('status.ready');
  let statusClass = s.status;
  if (!st.masterOn) {
    goIcon = 'power'; goLabel = t('status.turnOn'); goClass += ` ${s.off}`;
    statusText = t('status.off'); statusClass += ` ${s.off}`;
  } else if (running) {
    goIcon = 'player-stop'; goLabel = t('status.stopAll'); goClass += ` ${s.stop}`;
    statusText = st.runningCount === 1 ? t('status.runningOne') : t('status.runningMany', { n: st.runningCount });
    statusClass += ` ${s.running}`;
  }

  const onGo = () => {
    if (!st.masterOn) turnOn();
    else if (running) stopAll();
    else startAll(st.editingProfileId);
  };

  const keys = (st.active?.clicks ?? [])
    .map((c) => hotkeyLabel(c.hotkey))
    .filter(Boolean)
    .join(t('status.and')) || t('status.chip.noKeys');
  let chip: { tone: ChipTone; icon: string; text: string };
  if (!st.masterOn) {
    chip = { tone: 'danger', icon: 'power', text: t('status.chip.masterOff', { hotkey: hotkeyLabel(st.masterHotkey) ?? '' }) };
  } else if (!st.active) {
    chip = { tone: 'neutral', icon: 'zzz', text: st.focusedGame ? t('status.chip.bothOff', { game: st.focusedGame.name }) : t('status.chip.generalOff') };
  } else if (st.active.builtin) {
    chip = {
      tone: 'accent', icon: 'world',
      text: st.focusedGame
        ? t('status.chip.generalGameOff', { keys, game: st.focusedGame.name })
        : t('status.chip.general', { keys }),
    };
  } else {
    chip = { tone: 'success', icon: 'device-gamepad-2', text: t('status.chip.game', { game: st.active.name, keys }) };
  }

  return (
    <div className={s.hero}>
      <button type="button" className={goClass} onClick={onGo} aria-label={goLabel} title={goLabel}>
        <Icon name={goIcon} />
      </button>
      <div className={s.info}>
        <p className={statusClass} data-testid="status-text">{statusText}</p>
        <Chip tone={chip.tone} icon={chip.icon}>{chip.text}</Chip>
      </div>
      <div className={s.stats}>
        <div><p className={s.k}>{t('status.stat.active')}</p><p className={s.v} data-testid="stat-active">{st.runningCount}</p></div>
        <div><p className={s.k}>{t('status.stat.clicks')}</p><p className={s.v} data-testid="stat-total">{stats.total.toLocaleString(locale)}</p></div>
        <div><p className={s.k}>{t('status.stat.time')}</p><p className={s.v}>{formatElapsed(stats.elapsedMs)}</p></div>
      </div>
    </div>
  );
}
