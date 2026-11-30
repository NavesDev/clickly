import { Chip, Icon } from '../../shared/ui';
import { Logo } from '../components/Logo';
import { setupCommands as cmd, useSetupView } from '../hooks/useSetup';
import { t } from '../i18n';
import s from '../SetupApp.module.css';

export function Welcome() {
  const { info } = useSetupView();
  return (
    <>
      <div className={s.hero}>
        <Logo />
        <h1 className={s.h1}>{info!.channel === 'test' ? 'Clickly Test' : 'Clickly'}</h1>
        <Chip tone="accent">{t('setup.versionSize', { version: info!.version })}</Chip>
        <p className={s.sub}>{t('setup.tagline')}</p>
      </div>
      <button type="button" className={`${s.primary} ${s.primaryWide}`} onClick={cmd.install}>
        <Icon name="download" /> {t('setup.install')}
      </button>
      <div className={`${s.footer} ${s.footerRule}`}>
        <span className={s.muted}><Icon name="user" /> {t('setup.perUser')}</span>
        <button type="button" className={s.link} onClick={() => cmd.go('options')}>
          <Icon name="adjustments" /> {t('setup.options')}
        </button>
      </div>
      <p className={`${s.muted} ${s.license}`}>{t('setup.license')}</p>
    </>
  );
}
