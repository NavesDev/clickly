import { useEffect, useState } from 'react';
import { useT } from '../../../shared/i18n';
import { SectionTitle, Slider } from '../../../shared/ui';
import { clampCps, intervalMs } from '../utils/format';

/** Clicks per second slider plus the interval in ms. */
/** disabled: the click keeps its button pressed, so the speed is not used. */
export function SpeedSlider({ value, onChange, disabled }: { value: number; onChange: (cps: number) => void; disabled?: boolean }) {
  const t = useT();
  // Local value keeps dragging smooth while the core round-trips the change.
  const [local, setLocal] = useState(value);
  useEffect(() => setLocal(value), [value]);
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
        <SectionTitle style={{ margin: 0 }}>{t('clicks.speed')}</SectionTitle>
        <p style={{ margin: 0, fontSize: 13 }}>
          <span data-testid="cps-value" style={{ fontSize: 20, fontWeight: 500, fontFamily: 'var(--font-mono)' }}>{local}</span>{' '}
          <span style={{ color: 'var(--text-muted)' }}>{t('clicks.perSecond')} · {intervalMs(local)} ms</span>
        </p>
      </div>
      <Slider
        min={1}
        max={100}
        value={local}
        label={t('clicks.speed')}
        disabled={disabled}
        onChange={(v) => {
          const cps = clampCps(v);
          setLocal(cps);
          onChange(cps);
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, color: 'var(--text-muted)', margin: '6px 0 10px' }}>
        <span>1</span><span>{disabled ? t('clicks.speedHeld') : t('clicks.human')}</span><span>100</span>
      </div>
    </div>
  );
}
