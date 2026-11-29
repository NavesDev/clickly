import { bridge } from '../../../shared/bridge';

export function useMasterCommands() {
  return {
    setMaster: (enabled: boolean) => bridge.send({ type: 'setMaster', enabled }),
  };
}
