import { useEffect, useState } from 'react';
import { useT } from '../../../shared/i18n';
import type { Click, HotkeyMode } from '../../../shared/types';
import { Button, Icon, Row, SectionTitle, Select, Switch, inputClass } from '../../../shared/ui';
import { ConflictWarning, HotkeyChip } from '../../hotkeys';
import { useClickCommands } from '../hooks/useClickCommands';
import { parseStopAfter } from '../utils/format';
import { ButtonPicker } from './ButtonPicker';
import { SpeedSlider } from './SpeedSlider';
import s from './ClickEditor.module.css';

const DEFAULT_STOP_AFTER = 100;

/** Editor for the selected click. */
export function ClickEditor({ click, canRemove, picking }: { click: Click; canRemove: boolean; picking: boolean }) {
  const t = useT();
  const { update, remove, pickPoint } = useClickCommands();
  const set = (patch: Parameters<typeof update>[1]) => update(click.id, patch);

  // Text fields keep a local value so typing never fights the core's echo.
  const [name, setName] = useState(click.name);
  const [editingName, setEditingName] = useState(false);
  const [stopAfter, setStopAfter] = useState(String(click.stopAfter ?? DEFAULT_STOP_AFTER));
  useEffect(() => { if (!editingName) setName(click.name); }, [click.id, click.name, editingName]);
  useEffect(() => setStopAfter(String(click.stopAfter ?? DEFAULT_STOP_AFTER)), [click.id, click.stopAfter]);

  const point = click.fixedPoint;
  return (
    <div className={s.editor}>
      <div className={s.header}>
        <Icon name="pencil" style={{ color: 'var(--text-muted)' }} />
        <input
          type="text"
          className={`${inputClass} ${s.name}`}
          aria-label={t('clicks.name')}
          value={name}
          maxLength={40}
          onFocus={() => setEditingName(true)}
          onBlur={() => setEditingName(false)}
          onChange={(e) => {
            setName(e.target.value);
            if (e.target.value.trim()) set({ name: e.target.value.trim() });
          }}
        />
        <Button icon="trash" variant="danger" disabled={!canRemove} onClick={() => remove(click.id)}>
          {t('clicks.remove')}
        </Button>
      </div>

      <SectionTitle>{t('clicks.button')}</SectionTitle>
      <ButtonPicker value={click.button} onChange={(button) => set({ button })} />

      <SpeedSlider value={click.cps} onChange={(cps) => set({ cps })} disabled={click.hold} />

      <Row label={t('clicks.hotkey')} hint={t('clicks.hotkeyHint')}>
        <HotkeyChip target={{ kind: 'click', clickId: click.id }} hotkey={click.hotkey} name={click.name} />
      </Row>
      <ConflictWarning />
      <Row label={t('clicks.mode')}>
        <Select<HotkeyMode>
          label={t('clicks.mode')}
          value={click.mode}
          onChange={(mode) => set({ mode })}
          options={[{ value: 'toggle', label: t('mode.toggle') }, { value: 'hold', label: t('mode.hold') }]}
        />
      </Row>
      <Row
        label={t('clicks.fixedPoint')}
        hint={
          picking ? <span className={s.picking}>{t('clicks.picking')}</span> : (
            <>
              {point ? t('clicks.fixedPointAt', { x: point.x, y: point.y }) : t('clicks.fixedPointNone')}
              {' · '}
              <button type="button" className={s.link} onClick={() => pickPoint(click.id)}>{t('clicks.pick')}</button>
            </>
          )
        }
      >
        <Switch
          checked={point !== null}
          label={t('clicks.fixedPoint')}
          onChange={(on) => (on ? pickPoint(click.id) : set({ fixedPoint: null }))}
        />
      </Row>
      <Row label={t('clicks.jitter')} hint={t('clicks.jitterHint')}>
        <Switch checked={click.jitter} label={t('clicks.jitter')} onChange={(jitter) => set({ jitter })} />
      </Row>
      <Row label={t('clicks.holdButton')} hint={t('clicks.holdHint')}>
        <Switch checked={click.hold} label={t('clicks.holdButton')} onChange={(hold) => set({ hold })} />
      </Row>
      <Row label={t('clicks.stopAfter')}>
        <div className={s.controls}>
          {click.stopAfter !== null && (
            <input
              type="number"
              min={1}
              className={`${inputClass} ${s.stopAfter}`}
              aria-label={t('clicks.stopAfterCount')}
              value={stopAfter}
              onChange={(e) => {
                setStopAfter(e.target.value);
                const n = parseStopAfter(e.target.value);
                if (n !== null) set({ stopAfter: n });
              }}
            />
          )}
          <Switch
            checked={click.stopAfter !== null}
            label={t('clicks.stopAfter')}
            onChange={(on) => set({ stopAfter: on ? parseStopAfter(stopAfter) ?? DEFAULT_STOP_AFTER : null })}
          />
        </div>
      </Row>
    </div>
  );
}
