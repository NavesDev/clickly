import { useT } from '../../../shared/i18n';
import type { MouseButton } from '../../../shared/types';
import { Card, mouseButtonIcon } from '../../../shared/ui';

const BUTTONS: MouseButton[] = ['left', 'middle', 'right', 'double'];

/** Left / Middle / Right / Double cards. */
export function ButtonPicker({ value, onChange }: { value: MouseButton; onChange: (b: MouseButton) => void }) {
  const t = useT();
  return (
    <div role="radiogroup" aria-label={t('clicks.button')} style={{ display: 'flex', gap: 10, marginBottom: 22 }}>
      {BUTTONS.map((b) => {
        const icon = mouseButtonIcon(b);
        return (
          <Card key={b} selected={value === b} onSelect={() => onChange(b)} icon={icon.name} iconStyle={icon.style}>
            {t(`button.${b}`)}
          </Card>
        );
      })}
    </div>
  );
}
