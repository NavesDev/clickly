import { useT } from '../../shared/i18n';
import type { Notice } from '../../shared/types';
import { Button, Row, SectionTitle, Switch } from '../../shared/ui';
import { LinkGameButton } from './components/LinkGameButton';
import { ProfileList } from './components/ProfileList';
import { useProfiles } from './hooks/useProfiles';
import { useProfileCommands } from './hooks/useProfileCommands';

const NOTICE_KEYS = {
  noGameFocused: 'notice.noGameFocused',
  gameLinked: 'notice.gameLinked',
  gameAlreadyLinked: 'notice.gameAlreadyLinked',
  exported: 'notice.exported',
} as const;

export function ProfilesTab() {
  const t = useT();
  const p = useProfiles();
  const { exportProfiles, setAutoSwitch, setPauseOnFocusChange } = useProfileCommands();
  const notice = (n: Notice) => t(NOTICE_KEYS[n.kind], { detail: n.detail ?? '' });
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <SectionTitle style={{ margin: 0 }}>{t('profiles.title')}</SectionTitle>
        <div style={{ display: 'flex', gap: 8 }}>
          <LinkGameButton />
          <Button icon="download" aria-label={t('profiles.export')} title={t('profiles.export')} onClick={exportProfiles} />
        </div>
      </div>
      {p.notice && (
        <p role="status" key={p.notice.id} style={{ fontSize: 12, color: 'var(--text-accent)', margin: '0 0 10px' }}>
          {notice(p.notice)}
        </p>
      )}
      <ProfileList profiles={p.profiles} activeProfileId={p.activeProfileId} />
      <p style={{ fontSize: 12, color: 'var(--text-muted)', margin: '4px 0 0', lineHeight: 1.6 }}>
        {t('profiles.help1')}<br />{t('profiles.help2')}
      </p>
      <SectionTitle style={{ marginTop: 28 }}>{t('profiles.auto')}</SectionTitle>
      <Row label={t('profiles.autoSwitch')} hint={t('profiles.autoSwitchHint')}>
        <Switch checked={p.autoSwitch} onChange={setAutoSwitch} label={t('profiles.autoSwitch')} />
      </Row>
      <Row label={t('profiles.pause')} hint={t('profiles.pauseHint')}>
        <Switch checked={p.pauseOnFocusChange} onChange={setPauseOnFocusChange} label={t('profiles.pause')} />
      </Row>
    </div>
  );
}
