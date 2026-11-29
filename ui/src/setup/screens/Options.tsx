import { Button, Icon, inputClass, Row, Switch } from '../../shared/ui';
import { ScreenHeader } from '../components/Logo';
import { setupCommands as cmd, useSetupView } from '../hooks/useSetup';
import { t } from '../i18n';
import s from '../SetupApp.module.css';

export function Options() {
  const { options } = useSetupView();
  return (
    <>
      <ScreenHeader title={t('setup.optionsTitle')} hint={t('setup.optionsHint')} />
      <label className={s.muted} htmlFor="folder">{t('setup.folder')}</label>
      <div className={s.folderRow}>
        <input id="folder" type="text" className={inputClass} value={options.folder} spellCheck={false}
          onChange={(e) => cmd.setOption('folder', e.target.value)} />
        <Button icon="folder" onClick={cmd.browse}>{t('setup.browse')}</Button>
      </div>
      <Row label={t('setup.startMenu')}>
        <Switch label={t('setup.startMenu')} checked={options.startMenu} onChange={(v) => cmd.setOption('startMenu', v)} />
      </Row>
      <Row label={t('setup.desktop')}>
        <Switch label={t('setup.desktop')} checked={options.desktop} onChange={(v) => cmd.setOption('desktop', v)} />
      </Row>
      <Row label={t('setup.startWithWindows')} hint={t('setup.startWithWindowsHint')}>
        <Switch label={t('setup.startWithWindows')} checked={options.startWithWindows} onChange={(v) => cmd.setOption('startWithWindows', v)} />
      </Row>
      <div className={s.footer}>
        <Button icon="arrow-left" onClick={() => cmd.go('welcome')}>{t('setup.back')}</Button>
        <button type="button" className={s.primary} onClick={cmd.install} disabled={!options.folder.trim()}>
          <Icon name="download" /> {t('setup.install')}
        </button>
      </div>
    </>
  );
}
