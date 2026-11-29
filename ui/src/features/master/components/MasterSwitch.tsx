import { useT } from '../../../shared/i18n';
import { Switch } from '../../../shared/ui';
import { useMaster } from '../hooks/useMaster';
import { useMasterCommands } from '../hooks/useMasterCommands';

/** "On / Off" switch in the title bar (rule R5). */
export function MasterSwitch() {
  const t = useT();
  const { enabled } = useMaster();
  const { setMaster } = useMasterCommands();
  return (
    <div
      style={{
        display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, padding: '4px 6px 4px 12px',
        border: '0.5px solid var(--border)', borderRadius: 999, color: 'var(--text-secondary)',
      }}
    >
      <span>{enabled ? t('titlebar.on') : t('titlebar.off')}</span>
      <Switch checked={enabled} onChange={setMaster} label={t('titlebar.master')} tone="success" />
    </div>
  );
}
