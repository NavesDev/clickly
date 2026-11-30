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
        <Select aria-label={t('settings.theme')} value={st.theme} onChange={(e) => set('theme', e.target.value as Theme)}>
          <option value="system">{t('settings.theme.system')}</option>
          <option value="light">{t('settings.theme.light')}</option>
          <option value="dark">{t('settings.theme.dark')}</option>
        </Select>
      </Row>
      <Row label={t('settings.language')}>
        <Select aria-label={t('settings.language')} value={st.language} onChange={(e) => set('language', e.target.value as Language)}>
          <option value="system">{t('settings.language.system')}</option>
          <option value="en">English</option>
          <option value="pt-BR">Português</option>
        </Select>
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
        <Select aria-label={t('settings.limit')} value={String(st.maxTotalCps)} onChange={(e) => set('maxTotalCps', Number(e.target.value))}>
          <option value="50">50</option>
          <option value="100">100</option>
          <option value="0">{t('settings.unlimited')}</option>
        </Select>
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
        <Select aria-label={t('settings.sendMode')} value={st.sendMode} onChange={(e) => set('sendMode', e.target.value as SendMode)}>
          <option value="input">{t('settings.sendMode.input')}</option>
          <option value="event">{t('settings.sendMode.event')}</option>
        </Select>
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
