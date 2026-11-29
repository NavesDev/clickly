import { useT } from '../../../shared/i18n';
import { Row, Switch } from '../../../shared/ui';
import { useGlobalHotkeys, useWarnConflicts } from '../hooks/useHotkeys';
import { useHotkeyCommands } from '../hooks/useHotkeyCommands';
import { HotkeyChip } from './HotkeyChip';

export function GlobalHotkeys() {
  const t = useT();
  const keys = useGlobalHotkeys();
  const warn = useWarnConflicts();
  const { setWarnConflicts } = useHotkeyCommands();
  return (
    <>
      <Row label={t('hotkeys.master')} hint={t('hotkeys.masterHint')} flush>
        <HotkeyChip target={{ kind: 'master' }} hotkey={keys.master} name={t('hotkeys.master')} />
      </Row>
      <Row label={t('hotkeys.panic')} hint={t('hotkeys.panicHint')}>
        <HotkeyChip target={{ kind: 'global', name: 'panic' }} hotkey={keys.panic} name={t('hotkeys.panic')} />
      </Row>
      <Row label={t('hotkeys.markPoint')} hint={t('hotkeys.markPointHint')}>
        <HotkeyChip target={{ kind: 'global', name: 'markPoint' }} hotkey={keys.markPoint} name={t('hotkeys.markPoint')} />
      </Row>
      <Row label={t('hotkeys.speed')} hint={t('hotkeys.speedHint')}>
        <div style={{ display: 'flex', gap: 6 }}>
          <HotkeyChip target={{ kind: 'global', name: 'faster' }} hotkey={keys.faster} name="+1" />
          <HotkeyChip target={{ kind: 'global', name: 'slower' }} hotkey={keys.slower} name="-1" />
        </div>
      </Row>
      <Row label={t('hotkeys.warn')}>
        <Switch checked={warn} onChange={setWarnConflicts} label={t('hotkeys.warn')} />
      </Row>
    </>
  );
}
