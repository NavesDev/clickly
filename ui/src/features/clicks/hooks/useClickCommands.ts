import { bridge } from '../../../shared/bridge';
import type { ClickPatch } from '../../../shared/types';

export function useClickCommands() {
  return {
    toggle: (clickId: string) => bridge.send({ type: 'toggleClick', clickId }),
    update: (clickId: string, patch: ClickPatch) => bridge.send({ type: 'updateClick', clickId, patch }),
    add: (profileId: string) => bridge.send({ type: 'addClick', profileId }),
    remove: (clickId: string) => bridge.send({ type: 'removeClick', clickId }),
    select: (profileId: string, clickId: string | null) => bridge.send({ type: 'selectClick', profileId, clickId }),
    pickPoint: (clickId: string) => bridge.send({ type: 'pickPoint', clickId }),
  };
}
