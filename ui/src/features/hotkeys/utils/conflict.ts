import type { TFunction } from '../../../shared/i18n';
import type { RecordResult } from '../../../shared/types';
import { hotkeyLabel } from './format';

/**
 * Turns the core's conflict check result into a message (rule R4).
 * Duplicates are always reported, since the core rejected the key;
 * game-key warnings respect the "Warn when the game already uses a hotkey" setting.
 */
export function conflictMessage(result: RecordResult | null, warnConflicts: boolean, t: TFunction): string | null {
  if (!result || !result.conflict) return null;
  const key = hotkeyLabel(result.hotkey) ?? result.hotkey;
  if (result.conflict === 'duplicate') return t('conflict.duplicate', { key });
  return warnConflicts ? t('conflict.gameKey', { key }) : null;
}
