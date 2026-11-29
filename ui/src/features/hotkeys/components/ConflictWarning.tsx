import { useT } from '../../../shared/i18n';
import { useLastRecord } from '../hooks/useHotkeys';
import { conflictMessage } from '../utils/conflict';

/** Shows the result of the last hotkey recording, if it conflicts. */
export function ConflictWarning() {
  const t = useT();
  const { result, warnConflicts } = useLastRecord();
  const message = conflictMessage(result, warnConflicts, t);
  return (
    <p role="status" style={{ fontSize: 12, color: 'var(--text-danger)', margin: '8px 0 0', minHeight: 16 }}>
      {message}
    </p>
  );
}
