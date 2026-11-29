import { bridge } from '../../../shared/bridge';
import type { SettingKey } from '../../../shared/types';

export function useSettingCommands() {
  return {
    set: (key: SettingKey, value: string | number | boolean) => bridge.send({ type: 'setSetting', key, value }),
  };
}
