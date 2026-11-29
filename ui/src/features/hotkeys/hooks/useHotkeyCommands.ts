import { bridge } from '../../../shared/bridge';
import type { HotkeyTarget } from '../../../shared/types';

export function useHotkeyCommands() {
  return {
    /** The core captures the next key combination and checks it for conflicts (architecture D4). */
    record: (target: HotkeyTarget) => bridge.send({ type: 'recordHotkey', target }),
    cancel: () => bridge.send({ type: 'cancelRecord' }),
    setWarnConflicts: (value: boolean) => bridge.send({ type: 'setSetting', key: 'warnConflicts', value }),
  };
}
