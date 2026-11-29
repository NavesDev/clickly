import type { TranslationKey } from '../../shared/i18n';
import { Button, Icon } from '../../shared/ui';
import type { InstallStep, SetupAction } from '../bridge/messages';
import { ScreenHeader } from '../components/Logo';
import { setupCommands as cmd, useSetupView } from '../hooks/useSetup';
import { t } from '../i18n';
import s from '../SetupApp.module.css';

const TITLES: Record<SetupAction, TranslationKey> = {
  install: 'setup.installingTitle',
  update: 'setup.updatingTitle',
  repair: 'setup.repairingTitle',
  uninstall: 'setup.uninstallingTitle',
};

const INSTALL: [InstallStep, TranslationKey][] = [
  ['webview2', 'setup.step.webview2'],
  ['files', 'setup.step.files'],
  ['shortcuts', 'setup.step.shortcuts'],
  ['register', 'setup.step.register'],
];
const UNINSTALL: [InstallStep, TranslationKey][] = [
  ['files', 'setup.step.removeFiles'],
  ['shortcuts', 'setup.step.removeShortcuts'],
  ['register', 'setup.step.unregister'],
];

type StepState = 'todo' | 'doing' | 'done' | 'failed';
const ICONS: Record<StepState, string> = { todo: 'circle', doing: 'loader-2', done: 'circle-check-filled', failed: 'alert-circle-filled' };

export function Installing() {
  const { action, step, percent, error } = useSetupView();
  const steps = action === 'uninstall' ? UNINSTALL : INSTALL;
  const failedAt = error ? steps.findIndex(([id]) => id === error.step) : -1;
  const current = error ? failedAt : step ? steps.findIndex(([id]) => id === step) : 0;
  const finished = percent >= 100 && !error;

  const stateOf = (i: number): StepState => {
    if (finished || i < current) return 'done';
    if (i === current) return error ? 'failed' : 'doing';
    return 'todo';
  };
  const status = error ? t('setup.failed') : finished ? t('setup.finishing') : step ? t(steps[Math.max(0, current)][1]) + '…' : t('setup.preparing');

  return (
    <>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div className={s.progressHead}>
          <div style={{ flex: 1 }}>
            <ScreenHeader title={t(TITLES[action ?? 'install'])} hint={status} />
          </div>
          <span className={s.percent} aria-live="polite">{Math.round(percent)}%</span>
        </div>
        <div className={s.bar} role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
          <div className={`${s.barFill} ${error ? s.barError : ''}`} style={{ width: `${percent}%` }} />
        </div>
        <ul className={s.steps}>
          {steps.map(([id, label], i) => {
            const st = stateOf(i);
            const cls = st === 'doing' ? s.stepDoing : st === 'done' ? s.stepDone : st === 'failed' ? s.stepFailed : undefined;
            return (
              <li key={id} className={cls}>
                <i className={`ti ti-${ICONS[st]} ${st === 'doing' ? s.spin : ''}`} aria-hidden="true" />
                {t(label)}
              </li>
            );
          })}
        </ul>
        {error && <p className={s.errorBox} role="alert">{error.message}</p>}
      </div>
      <div className={s.footer}>
        {error ? (
          <>
            <Button onClick={cmd.close}>{t('setup.close')}</Button>
            <button type="button" className={s.primary} onClick={cmd.retry}>
              <Icon name="refresh" /> {t('setup.tryAgain')}
            </button>
          </>
        ) : (
          <>
            <span className={s.muted}>{t('setup.fewSeconds')}</span>
            {action !== 'uninstall' && <Button onClick={cmd.cancel} disabled={finished}>{t('setup.cancel')}</Button>}
          </>
        )}
      </div>
    </>
  );
}
