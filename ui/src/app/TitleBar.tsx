import { MasterSwitch } from '../features/master';
import { useT } from '../shared/i18n';
import { Icon } from '../shared/ui';
import s from './App.module.css';
import { useWindow } from './useWindow';

/** Name, version, master switch, and pin / minimize / close. Drag the empty area to move the window. */
export function TitleBar() {
  const t = useT();
  const w = useWindow();
  return (
    <header className={s.titleBar} onMouseDown={(e) => { if (e.button === 0 && e.target === e.currentTarget) w.drag(); }}>
      <div className={s.brand} onMouseDown={(e) => { if (e.button === 0) w.drag(); }}>
        <Icon name="pointer" style={{ fontSize: 17, color: 'var(--text-accent)' }} />
        Clickly{w.channel === 'test' && ` ${t('channel.test')}`}{' '}
        <span className={s.version}>{t('app.version', { version: w.version.replace(/\.0$/, '') })}</span>
      </div>
      <div className={s.controls}>
        <MasterSwitch />
        <button type="button" className={s.winButton} aria-label={t('titlebar.pin')} title={t('titlebar.pin')} aria-pressed={w.pinned} onClick={() => w.action('pin')}>
          <Icon name={w.pinned ? 'pinned' : 'pin'} />
        </button>
        <button type="button" className={s.winButton} aria-label={t('titlebar.minimize')} title={t('titlebar.minimize')} onClick={() => w.action('minimize')}>
          <Icon name="minus" />
        </button>
        <button type="button" className={`${s.winButton} ${s.close}`} aria-label={t('titlebar.close')} title={t('titlebar.close')} onClick={() => w.action('close')}>
          <Icon name="x" />
        </button>
      </div>
    </header>
  );
}
