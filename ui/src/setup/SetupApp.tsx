import { Icon } from '../shared/ui';
import { t } from './i18n';
import { setupCommands as cmd, setupStore, useSetupView, type Screen } from './hooks/useSetup';
import { Done } from './screens/Done';
import { Existing } from './screens/Existing';
import { Installing } from './screens/Installing';
import { Options } from './screens/Options';
import { Uninstall } from './screens/Uninstall';
import { Welcome } from './screens/Welcome';
import s from './SetupApp.module.css';

const SCREENS: Record<Screen, () => JSX.Element> = {
  welcome: Welcome,
  options: Options,
  installing: Installing,
  done: Done,
  existing: Existing,
  uninstall: Uninstall,
};

/** Renders nothing until ClicklySetup sent its first snapshot. */
export function SetupApp() {
  const view = useSetupView();
  if (!view.info) return null;
  const Content = SCREENS[view.screen];
  return (
    <div className={s.window}>
      <TitleBar busy={view.screen === 'installing' && !view.error} />
      <main className={s.screen} key={view.screen}>
        <Content />
      </main>
      {setupStore.isMock && <span className={s.mock}>{t('setup.mock')}</span>}
    </div>
  );
}

/** Drag the empty area to move the window. Close cancels while installing. */
function TitleBar({ busy }: { busy: boolean }) {
  return (
    <header className={s.titleBar} onMouseDown={(e) => { if (e.button === 0 && e.target === e.currentTarget) cmd.drag(); }}>
      <span onMouseDown={(e) => { if (e.button === 0) cmd.drag(); }}>{t('setup.title')}</span>
      <div className={s.winButtons}>
        <button type="button" className={s.winButton} aria-label={t('setup.minimize')} title={t('setup.minimize')} onClick={cmd.minimize}>
          <Icon name="minus" />
        </button>
        <button type="button" className={`${s.winButton} ${s.winClose}`} aria-label={t('setup.close')} title={t('setup.close')}
          disabled={busy} onClick={cmd.close}>
          <Icon name="x" />
        </button>
      </div>
    </header>
  );
}

