import { useT } from '../../../shared/i18n';
import type { Language, SendMode, Theme, UpdateInfo } from '../../../shared/types';
import { Button, Chip, Row, SectionTitle, Select, Switch } from '../../../shared/ui';
import { useSettings } from '../hooks/useSettings';
import { useSettingCommands } from '../hooks/useSettingCommands';
import { useUpdate, useUpdateCommands } from '../hooks/useUpdate';

export function AppearanceSection() {
  const t = useT();
  const st = useSettings();
  const { set } = useSettingCommands();
  return (
    <section>
      <SectionTitle>{t('settings.appearance')}</SectionTitle>
      <Row label={t('settings.theme')} flush>
        <Select<Theme>
          label={t('settings.theme')}
          value={st.theme}
          onChange={(v) => set('theme', v)}
          options={[
            { value: 'system', label: t('settings.theme.system') },
            { value: 'light', label: t('settings.theme.light') },
            { value: 'dark', label: t('settings.theme.dark') },
          ]}
        />
      </Row>
      <Row label={t('settings.language')}>
        <Select<Language>
          label={t('settings.language')}
          value={st.language}
          onChange={(v) => set('language', v)}
          options={[
            { value: 'system', label: t('settings.language.system') },
            { value: 'en', label: 'English' },
            { value: 'pt-BR', label: 'Português' },
          ]}
        />
      </Row>
      <Row label={t('settings.sounds')}>
        <Switch checked={st.sounds} onChange={(v) => set('sounds', v)} label={t('settings.sounds')} />
      </Row>
      <Row label={t('settings.notify')} hint={t('settings.notifyHint')}>
        <Switch checked={st.notifyProfileSwitch} onChange={(v) => set('notifyProfileSwitch', v)} label={t('settings.notify')} />
      </Row>
    </section>
  );
}

export function SafetySection() {
  const t = useT();
  const st = useSettings();
  const { set } = useSettingCommands();
  return (
    <section>
      <SectionTitle style={{ marginTop: 28 }}>{t('settings.safety')}</SectionTitle>
      <Row label={t('settings.limit')} hint={t('settings.limitHint')} flush>
        <Select
          label={t('settings.limit')}
          value={String(st.maxTotalCps)}
          onChange={(v) => set('maxTotalCps', Number(v))}
          options={[{ value: '50', label: '50' }, { value: '100', label: '100' }, { value: '200', label: '200' }, { value: '0', label: t('settings.unlimited') }]}
        />
      </Row>
    </section>
  );
}

export function SystemSection() {
  const t = useT();
  const st = useSettings();
  const { set } = useSettingCommands();
  return (
    <section>
      <SectionTitle style={{ marginTop: 28 }}>{t('settings.system')}</SectionTitle>
      <Row label={t('settings.sendMode')} hint={t('settings.sendModeHint')} flush>
        <Select<SendMode>
          label={t('settings.sendMode')}
          value={st.sendMode}
          onChange={(v) => set('sendMode', v)}
          options={[{ value: 'input', label: t('settings.sendMode.input') }, { value: 'event', label: t('settings.sendMode.event') }]}
        />
      </Row>
      <Row label={t('settings.startWithWindows')}>
        <Switch checked={st.startWithWindows} onChange={(v) => set('startWithWindows', v)} label={t('settings.startWithWindows')} />
      </Row>
      <Row label={t('settings.startDisabled')} hint={t('settings.startDisabledHint')}>
        <Switch checked={st.startDisabled} onChange={(v) => set('startDisabled', v)} label={t('settings.startDisabled')} />
      </Row>
      <Row label={t('settings.minimizeToTray')} hint={t('settings.minimizeToTrayHint')}>
        <Switch checked={st.minimizeToTray} onChange={(v) => set('minimizeToTray', v)} label={t('settings.minimizeToTray')} />
      </Row>
    </section>
  );
}

const BUSY: UpdateInfo['status'][] = ['checking', 'downloading', 'installing'];

/** Version and updates. Clickly checks on startup; this is the manual check (architecture D12). */
export function UpdatesSection() {
  const t = useT();
  const { version, channel, update } = useUpdate();
  const { check, install } = useUpdateCommands();
  const hint = {
    idle: t('settings.versionHint'),
    checking: t('settings.update.checking'),
    upToDate: t('settings.update.upToDate'),
    available: t('settings.update.available', { version: update.latest ?? '' }),
    downloading: t('settings.update.downloading', { version: update.latest ?? '' }),
    installing: t('settings.update.installing'),
    error: t('settings.update.error'),
  }[update.status];
  return (
    <section>
      <SectionTitle style={{ marginTop: 28 }}>{t('settings.updates')}</SectionTitle>
      <Row
        flush
        label={
          <>
            {t('settings.version', { version })}
            {channel === 'test' && <> <Chip small tone="accent">{t('channel.test')}</Chip></>}
          </>
        }
        hint={<span aria-live="polite" title={update.error ?? undefined}>{hint}</span>}
      >
        {update.status === 'available' ? (
          <Button icon="download" onClick={install}>{t('settings.update.install')}</Button>
        ) : (
          <Button icon="refresh" disabled={BUSY.includes(update.status)} onClick={check}>{t('settings.update.check')}</Button>
        )}
      </Row>
      {channel === 'test' && <Row label={t('channel.testHint')} />}
    </section>
  );
}
