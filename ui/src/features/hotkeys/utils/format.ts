import type { HotkeyTarget } from '../../../shared/types';

const MODIFIERS: [string, string][] = [['^', 'Ctrl'], ['+', 'Shift'], ['!', 'Alt'], ['#', 'Win']];
const KEY_LABELS: Record<string, string> = {
  up: '↑', down: '↓', left: '←', right: '→', esc: 'Esc', escape: 'Esc', space: 'Space',
  enter: 'Enter', tab: 'Tab', backspace: 'Backspace', delete: 'Del', del: 'Del', insert: 'Ins', ins: 'Ins',
  home: 'Home', end: 'End', pgup: 'PgUp', pgdn: 'PgDn', lbutton: 'Mouse L', rbutton: 'Mouse R',
  mbutton: 'Mouse M', xbutton1: 'Mouse 4', xbutton2: 'Mouse 5',
};

/**
 * Converts AutoHotkey hotkey syntax to the display format (architecture D6):
 * "^!F6" → "Ctrl+Alt+F6", "~Esc" → "Esc", "^Up" → "Ctrl+↑". Returns null for an empty hotkey.
 */
export function hotkeyLabel(ahk: string): string | null {
  if (!ahk) return null;
  const match = /^([~*$<>^!+#]*)(.+)$/.exec(ahk);
  if (!match) return ahk;
  const [, prefix, key] = match;
  const parts = MODIFIERS.filter(([sym]) => prefix.includes(sym)).map(([, name]) => name);
  const named = KEY_LABELS[key.toLowerCase()];
  parts.push(named ?? (key.length === 1 ? key.toUpperCase() : key));
  return parts.join('+');
}

export function sameTarget(a: HotkeyTarget | null | undefined, b: HotkeyTarget): boolean {
  if (!a || a.kind !== b.kind) return false;
  if (a.kind === 'global' && b.kind === 'global') return a.name === b.name;
  if (a.kind === 'click' && b.kind === 'click') return a.clickId === b.clickId;
  return true;
}
