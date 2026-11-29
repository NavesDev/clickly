import { useRef, useSyncExternalStore } from 'react';
import type { AppState, Stats } from '../types';
import { store } from './store';

export type CoreState = Omit<AppState, 'stats'>;

/**
 * Reads a slice of the app state. The result is cached per (state, selector),
 * so selectors may build new objects without causing render loops.
 * Only call it under <App>, which renders once the first snapshot arrived.
 */
export function useAppState<T>(selector: (s: CoreState) => T): T {
  const cache = useRef<{ state: CoreState | null; selector: unknown; value: T } | null>(null);
  const get = () => {
    const s = store.getState();
    if (!s) throw new Error('useAppState used before the first state snapshot');
    const c = cache.current;
    if (c && c.state === s && c.selector === selector) return c.value;
    const value = selector(s);
    cache.current = { state: s, selector, value };
    return value;
  };
  return useSyncExternalStore(store.subscribe, get);
}

/** True once the core sent its first snapshot. */
export function useHasState(): boolean {
  return useSyncExternalStore(store.subscribe, () => store.getState() !== null);
}

/** Reads counters and elapsed time, which change up to 10 times per second. */
export function useStats<T>(selector: (s: Stats) => T): T {
  return useSyncExternalStore(store.subscribeStats, () => selector(store.getStats()));
}
