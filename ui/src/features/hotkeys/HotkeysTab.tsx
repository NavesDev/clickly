import { useState } from 'react';
import { useT } from '../../shared/i18n';
import { SectionTitle, Select } from '../../shared/ui';
import { ClickHotkeys } from './components/ClickHotkeys';
import { ConflictWarning } from './components/ConflictWarning';
import { GlobalHotkeys } from './components/GlobalHotkeys';
import { useHotkeyProfiles } from './hooks/useHotkeys';

export function HotkeysTab() {
  const t = useT();
  const { profiles, editingProfileId } = useHotkeyProfiles();
  const [chosen, setChosen] = useState<string | null>(null);
  const profile = profiles.find((p) => p.id === (chosen ?? editingProfileId)) ?? profiles[0];
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <SectionTitle style={{ margin: 0 }}>{t('hotkeys.title')}</SectionTitle>
        <Select
          label={t('hotkeys.profile')}
          value={profile.id}
          onChange={setChosen}
          options={profiles.map((p) => ({ value: p.id, label: p.builtin ? t('clicks.profileDefault', { name: p.name }) : p.name }))}
        />
      </div>
      <ClickHotkeys profile={profile} />
      <ConflictWarning />
      <SectionTitle style={{ marginTop: 20 }}>{t('hotkeys.global')}</SectionTitle>
      <GlobalHotkeys />
    </div>
  );
}
