import { bridge } from '../../../shared/bridge';

export function useProfileCommands() {
  return {
    setEnabled: (profileId: string, enabled: boolean) => bridge.send({ type: 'setProfileEnabled', profileId, enabled }),
    linkActiveGame: () => bridge.send({ type: 'linkActiveGame' }),
    remove: (profileId: string) => bridge.send({ type: 'removeProfile', profileId }),
    exportProfiles: () => bridge.send({ type: 'exportProfiles' }),
    setAutoSwitch: (value: boolean) => bridge.send({ type: 'setSetting', key: 'autoSwitchProfile', value }),
    setPauseOnFocusChange: (value: boolean) => bridge.send({ type: 'setSetting', key: 'pauseOnFocusChange', value }),
  };
}
