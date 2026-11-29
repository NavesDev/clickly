import type { TranslationKey } from '../../shared/i18n';
import { Button, Icon, Keycap } from '../../shared/ui';
import type { SetupAction } from '../bridge/messages';
import { setupCommands as cmd, useSetupView } from '../hooks/useSetup';
import { t } from '../i18n';
import s from '../SetupApp.module.css';

const TITLES: Record<SetupAction, TranslationKey> = {
  install: 'setup.doneInstall',
  update: 'setup.doneUpdate',
  repair: 'setup.doneRepair',
  uninstall: 'setup.doneUninstall',
};

export function Done() {
  const { action } = useSetupView();
  const removed = action === 'uninstall';
  // Split around {hotkey} so the shortcut renders as a keycap.
  const [before, after] = t('setup.doneHint', { hotkey: '\u0000' }).split('\u0000');
  return (
    <>
      <div className={s.hero}>
        <div className={s.check}><Icon name="check" /></div>
        <h1 className={`${s.h1} ${s.h1Small}`}>{t(TITLES[action ?? 'install'])}</h1>
        <p className={s.sub}>
          {removed ? t('setup.doneUninstallHint') : <>{before}<Keycap>Ctrl+Alt+F6</Keycap>{after}</>}
        </p>
      </div>
      <div className={s.actions}>
        <Button onClick={cmd.close} style={{ height: 40, padding: '0 18px' }}>{t('setup.close')}</Button>
        {!removed && (
          <button type="button" className={s.primary} onClick={cmd.launch} autoFocus>
            <Icon name="player-play" /> {t('setup.open')}
          </button>
        )}
      </div>
    </>
  );
}
