import { Button, Icon, Row, Switch } from '../../shared/ui';
import { ScreenHeader } from '../components/Logo';
import { setupCommands as cmd, useSetupView } from '../hooks/useSetup';
import { t } from '../i18n';
import s from '../SetupApp.module.css';

export function Uninstall() {
  const { keepSettings, info } = useSetupView();
  // Opened from "Installed apps" (--uninstall) there's no screen to go back to, so Back closes Setup.
  const back = info!.mode === 'uninstall' ? cmd.close : () => cmd.go('existing');
  return (
    <>
      <ScreenHeader
        title={t('setup.uninstallTitle')}
        hint={t('setup.uninstallText')}
        icon={<div className={`${s.logo} ${s.logoSmall} ${s.logoNeutral}`}><Icon name="trash" /></div>}
      />
      <Row label={t('setup.keepSettings')} hint={t('setup.keepSettingsHint')}>
        <Switch label={t('setup.keepSettings')} checked={keepSettings} onChange={cmd.setKeepSettings} />
      </Row>
      {info!.appRunning && (
        <div className={s.banner} role="status">
          <Icon name="info-circle" style={{ fontSize: 16 }} />
          <span>{t('setup.appRunning')}</span>
        </div>
      )}
      <div className={s.footer}>
        <Button icon={info!.mode === 'uninstall' ? undefined : 'arrow-left'} onClick={back}>
          {info!.mode === 'uninstall' ? t('setup.cancel') : t('setup.back')}
        </Button>
        <button type="button" className={`${s.primary} ${s.dangerButton}`} onClick={cmd.uninstall}>
          <Icon name="trash" /> {t('setup.uninstall')}
        </button>
      </div>
    </>
  );
}
