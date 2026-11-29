import { Icon } from '../../shared/ui';
import { ScreenHeader } from '../components/Logo';
import { compareVersions, setupCommands as cmd, useSetupView } from '../hooks/useSetup';
import { t } from '../i18n';
import s from '../SetupApp.module.css';

/** Clickly is already installed: update (or install an older version anyway), repair, or uninstall. */
export function Existing() {
  const { info } = useSetupView();
  const installed = info!.installed!;
  const order = compareVersions(info!.version, installed.version);
  return (
    <>
      <ScreenHeader
        title={t('setup.installedTitle', { version: installed.version })}
        hint={t('setup.installedHint', { version: info!.version })}
      />
      <div className={s.choices}>
        {order > 0 && (
          <Choice icon="arrow-up" title={t('setup.update', { version: info!.version })} hint={t('setup.updateHint')} recommended onClick={cmd.update} />
        )}
        <Choice icon="tool" title={t('setup.repair')} hint={t('setup.repairHint')} recommended={order === 0} onClick={cmd.repair} />
        {order < 0 && (
          <Choice icon="arrow-down" title={t('setup.downgrade', { version: info!.version })} hint={t('setup.downgradeHint')} onClick={cmd.update} />
        )}
        <Choice icon="trash" title={t('setup.uninstall')} hint={t('setup.uninstallHint')} onClick={() => cmd.go('uninstall')} />
      </div>
      {info!.appRunning && (
        <div className={s.banner} role="status">
          <Icon name="info-circle" style={{ fontSize: 16 }} />
          <span>{t('setup.appRunning')}</span>
        </div>
      )}
    </>
  );
}

function Choice({ icon, title, hint, recommended, onClick }: {
  icon: string; title: string; hint: string; recommended?: boolean; onClick: () => void;
}) {
  return (
    <button type="button" className={`${s.choice} ${recommended ? s.recommended : ''}`} onClick={onClick}>
      <span className={s.choiceIcon}><Icon name={icon} /></span>
      <span>
        <span className={s.choiceTitle} style={{ display: 'block' }}>{title}</span>
        <span className={s.muted}>{hint}</span>
      </span>
    </button>
  );
}
