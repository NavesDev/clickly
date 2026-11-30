import { describe, expect, it } from 'vitest';
import { clampCps, intervalMs, parseStopAfter } from '../utils/format';

describe('clicks format', () => {
  it('converts cps to an interval in ms', () => {
    expect(intervalMs(10)).toBe(100);
    expect(intervalMs(50)).toBe(20);
    expect(intervalMs(7)).toBe(143);
  });

  it('clamps cps to 1..100', () => {
    expect(clampCps(0)).toBe(1);
    expect(clampCps(99)).toBe(99);
    expect(clampCps(250)).toBe(100);
    expect(clampCps(12.6)).toBe(13);
    expect(clampCps(Number.NaN)).toBe(1);
  });

  it('parses the stop-after count', () => {
    expect(parseStopAfter('250')).toBe(250);
    expect(parseStopAfter(' 3 ')).toBe(3);
    expect(parseStopAfter('0')).toBeNull();
    expect(parseStopAfter('1.5')).toBeNull();
    expect(parseStopAfter('abc')).toBeNull();
  });
});
