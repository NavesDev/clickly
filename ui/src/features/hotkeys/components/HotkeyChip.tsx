import { useT } from '../../../shared/i18n';
import type { HotkeyTarget } from '../../../shared/types';
import { Keycap } from '../../../shared/ui';
import { useIsRecording } from '../hooks/useHotkeys';
import { useHotkeyCommands } from '../hooks/useHotkeyCommands';
import { hotkeyLabel } from '../utils/format';

/** A keycap that records a new hotkey when clicked. Click it again to cancel. */
export function HotkeyChip({ target, hotkey, name }: { target: HotkeyTarget; hotkey: string; name: string }) {
  const t = useT();
  const recording = useIsRecording(target);
  const { record, cancel } = useHotkeyCommands();
  return (
    <Keycap
      active={recording}
      onClick={() => (recording ? cancel() : record(target))}
      label={t('hotkeys.record', { name })}
    >
      {recording ? t('hotkeys.press') : hotkeyLabel(hotkey) ?? t('hotkeys.none')}
    </Keycap>
  );
}
