import type { AppState, CoreMessage, Stats } from '../types';

type Listener = () => void;

/**
 * A small store fed by the core's messages (architecture D2).
 * Full snapshots replace the state; ticks only replace the stats, which live in
 * their own slot so a tick doesn't re-render components that ignore counters.
 */
export function createStore() {
  let state: Omit<AppState, 'stats'> | null = null;
  let stats: Stats = { total: 0, elapsedMs: 0, counts: {} };
  const stateListeners = new Set<Listener>();
  const statsListeners = new Set<Listener>();

  const emit = (set: Set<Listener>) => set.forEach((l) => l());

  return {
    getState: () => state,
    getStats: () => stats,
    subscribe(listener: Listener) {
      stateListeners.add(listener);
      return () => stateListeners.delete(listener);
    },
    subscribeStats(listener: Listener) {
      statsListeners.add(listener);
      return () => statsListeners.delete(listener);
    },
    receive(msg: CoreMessage) {
      if (msg.type === 'state') {
        const { type: _type, stats: nextStats, ...rest } = msg;
        state = rest;
        stats = nextStats;
        emit(stateListeners);
        emit(statsListeners);
      } else if (msg.type === 'tick') {
        const { type: _type, ...nextStats } = msg;
        stats = nextStats;
        emit(statsListeners);
      }
    },
    reset() {
      state = null;
      stats = { total: 0, elapsedMs: 0, counts: {} };
      emit(stateListeners);
      emit(statsListeners);
    },
  };
}

export type Store = ReturnType<typeof createStore>;

export const store = createStore();
