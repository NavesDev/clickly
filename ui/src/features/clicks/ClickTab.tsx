import { useT } from '../../shared/i18n';
import { Button, Collapse, SectionTitle, Select } from '../../shared/ui';
import { StatusPanel } from '../status';
import { ClickEditor } from './components/ClickEditor';
import { ClickList } from './components/ClickList';
import { useEditing } from './hooks/useClicks';
import { useClickCommands } from './hooks/useClickCommands';

/** The Click tab. Only this tab has the status panel. */
export function ClickTab() {
  const t = useT();
  const { profiles, profile, click, picking } = useEditing();
  const { add, select } = useClickCommands();
  return (
    <div>
      <StatusPanel />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, gap: 8, flexWrap: 'wrap' }}>
        <SectionTitle style={{ margin: 0 }}>{t('clicks.title')}</SectionTitle>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <Select
            label={t('clicks.editProfile')}
            value={profile.id}
            onChange={(id) => select(id, null)}
            options={profiles.map((p) => ({ value: p.id, label: p.builtin ? t('clicks.profileDefault', { name: p.name }) : p.name }))}
          />
          <Button icon="plus" onClick={() => add(profile.id)}>{t('clicks.add')}</Button>
        </div>
      </div>
      <ClickList profileId={profile.id} selectedId={click?.id ?? null} />
      <Collapse open={click !== null}>
        {click && (
          <div key={click.id} className="fadeIn">
            <ClickEditor click={click} canRemove={profile.clicks.length > 1} picking={picking === click.id} />
          </div>
        )}
      </Collapse>
      {!click && <p className="fadeIn" style={{ fontSize: 12, color: 'var(--text-muted)', textAlign: 'center', margin: '14px 0 0' }}>{t('clicks.selectHint')}</p>}
    </div>
  );
}
