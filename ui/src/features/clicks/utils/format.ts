/** Interval between clicks, e.g. 10 cps → 100 (ms). */
export function intervalMs(cps: number): number {
  return Math.round(1000 / Math.max(1, cps));
}

export function clampCps(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(100, Math.max(1, Math.round(value)));
}

/** Parses the "Stop after" field. Returns null for anything that isn't a positive whole number. */
export function parseStopAfter(text: string): number | null {
  const n = Number(text.trim());
  return Number.isInteger(n) && n >= 1 ? n : null;
}
