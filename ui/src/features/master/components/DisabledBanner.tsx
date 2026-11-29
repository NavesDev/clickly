import { useT } from '../../../shared/i18n';
import { Button, Icon } from '../../../shared/ui';
import { useMaster } from '../hooks/useMaster';
import { useMasterCommands } from '../hooks/useMasterCommands';

/** "Clickly is off" banner, shown while the master switch is off. */
export function DisabledBanner() {
  const t = useT();
  const { enabled } = useMaster();
  const { setMaster } = useMasterCommands();
  if (enabled) return null;
  return (
    <div
      role="alert"
      style={{
        display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', background: 'var(--bg-warning)',
        color: 'var(--text-warning)', fontSize: 13, borderBottom: '0.5px solid var(--border-warning)',
      }}
    >
      <Icon name="power" style={{ fontSize: 18 }} />
      <span style={{ flex: 1 }}>{t('banner.text')}</span>
      <Button onClick={() => setMaster(true)}>{t('banner.turnOn')}</Button>
    </div>
  );
}
