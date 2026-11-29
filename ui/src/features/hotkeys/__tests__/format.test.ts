import { describe, expect, it } from 'vitest';
import { conflictMessage } from '../utils/conflict';
import { hotkeyLabel, sameTarget } from '../utils/format';

describe('hotkeyLabel', () => {
  it.each([
    ['^!F6', 'Ctrl+Alt+F6'],
    ['~Esc', 'Esc'],
    ['^Up', 'Ctrl+↑'],
    ['^Down', 'Ctrl+↓'],
    ['F6', 'F6'],
    ['+!a', 'Shift+Alt+A'],
    ['#Space', 'Win+Space'],
  ])('%s → %s', (ahk, label) => expect(hotkeyLabel(ahk)).toBe(label));

  it('returns null for no hotkey', () => expect(hotkeyLabel('')).toBeNull());
});

describe('sameTarget', () => {
  it('compares targets by kind and identity', () => {
    expect(sameTarget({ kind: 'master' }, { kind: 'master' })).toBe(true);
    expect(sameTarget({ kind: 'click', clickId: 'a' }, { kind: 'click', clickId: 'b' })).toBe(false);
    expect(sameTarget({ kind: 'global', name: 'panic' }, { kind: 'global', name: 'panic' })).toBe(true);
    expect(sameTarget(null, { kind: 'master' })).toBe(false);
  });
});

describe('conflictMessage', () => {
  const t = (key: string, vars?: Record<string, string | number>) => `${key}:${vars?.key}`;
  const result = (conflict: 'gameKey' | 'duplicate' | null) => ({
    target: { kind: 'click' as const, clickId: 'c1' }, hotkey: 'E', conflict, applied: conflict !== 'duplicate',
  });

  it('warns about game keys only when the setting is on', () => {
    expect(conflictMessage(result('gameKey'), true, t)).toBe('conflict.gameKey:E');
    expect(conflictMessage(result('gameKey'), false, t)).toBeNull();
  });

  it('always reports duplicates', () => {
    expect(conflictMessage(result('duplicate'), false, t)).toBe('conflict.duplicate:E');
  });

  it('is silent without a conflict', () => {
    expect(conflictMessage(result(null), true, t)).toBeNull();
    expect(conflictMessage(null, true, t)).toBeNull();
  });
});
