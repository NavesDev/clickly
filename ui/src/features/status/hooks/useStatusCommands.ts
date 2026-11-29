import { bridge } from '../../../shared/bridge';

export function useStatusCommands() {
  return {
    turnOn: () => bridge.send({ type: 'setMaster', enabled: true }),
    startAll: (profileId: string) => bridge.send({ type: 'startAll', profileId }),
    stopAll: () => bridge.send({ type: 'stopAll' }),
  };
}
