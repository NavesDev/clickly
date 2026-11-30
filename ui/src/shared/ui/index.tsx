import * as RadixSelect from '@radix-ui/react-select';
import * as RadixSlider from '@radix-ui/react-slider';
import { useEffect, useRef, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react';
import type { MouseButton } from '../types';
import s from './ui.module.css';

const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(' ');

/** A Tabler icon. Decorative unless a label is given. */
export function Icon({ name, style, label }: { name: string; style?: CSSProperties; label?: string }) {
  return <i className={`ti ti-${name}`} style={style} aria-hidden={label ? undefined : true} aria-label={label} />;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  icon?: string;
  variant?: 'default' | 'danger' | 'ghost';
};

export function Button({ icon, variant = 'default', className, children, type = 'button', ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={cx(s.button, variant === 'danger' && s.danger, variant === 'ghost' && s.ghost, !children && s.iconOnly, className)}
      {...rest}
    >
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export function Switch({ checked, onChange, label, tone = 'accent' }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  tone?: 'accent' | 'success';
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cx(s.switch, tone === 'success' && s.success)}
      onClick={() => onChange(!checked)}
    />
  );
}

export type ChipTone = 'success' | 'neutral' | 'accent' | 'danger';

export function Chip({ tone = 'neutral', icon, small, children }: { tone?: ChipTone; icon?: string; small?: boolean; children: ReactNode }) {
  return (
    <span className={cx(s.chip, s[`chip-${tone}`], small && s.chipSmall)}>
      {icon && <Icon name={icon} />}
      {children}
    </span>
  );
}

/** A selectable choice card, used as a radio button. */
export function Card({ selected, onSelect, icon, iconStyle, children }: {
  selected: boolean;
  onSelect: () => void;
  icon: string;
  iconStyle?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <button type="button" role="radio" aria-checked={selected} className={s.card} onClick={onSelect}>
      <Icon name={icon} style={iconStyle} />
      {children}
    </button>
  );
}

export interface SelectOption<T extends string> {
  value: T;
  label: ReactNode;
}

/** A dropdown in the shadcn/ui style, on Radix Select. Values can't be empty strings. */
export function Select<T extends string>({ value, onChange, options, label, className }: {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  label: string;
  className?: string;
}) {
  return (
    <RadixSelect.Root value={value} onValueChange={(v) => onChange(v as T)}>
      <RadixSelect.Trigger className={cx(s.select, className)} aria-label={label}>
        <RadixSelect.Value />
        <RadixSelect.Icon className={s.selectIcon}><Icon name="chevron-down" /></RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content className={s.selectContent} position="popper" sideOffset={6}>
          <RadixSelect.Viewport className={s.selectViewport}>
            {options.map((o) => (
              <RadixSelect.Item key={o.value} value={o.value} className={s.selectItem}>
                <RadixSelect.ItemText>{o.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator className={s.selectCheck}><Icon name="check" /></RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  );
}

/** A single-thumb slider in the shadcn/ui style, on Radix Slider. */
export function Slider({ value, onChange, min, max, step = 1, label, disabled }: {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  label: string;
  disabled?: boolean;
}) {
  return (
    <RadixSlider.Root className={s.slider} disabled={disabled} value={[value]} min={min} max={max} step={step} onValueChange={([v]) => onChange(v)}>
      <RadixSlider.Track className={s.sliderTrack}>
        <RadixSlider.Range className={s.sliderRange} />
      </RadixSlider.Track>
      <RadixSlider.Thumb className={s.sliderThumb} aria-label={label} />
    </RadixSlider.Root>
  );
}

export const inputClass = s.input;

/** A key label. With onClick it becomes a button (used by the hotkey recorder). */
export function Keycap({ children, onClick, active, label }: {
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  label?: string;
}) {
  if (!onClick) return <span className={s.keycap}>{children}</span>;
  return (
    <button type="button" className={cx(s.keycap, active && s.active)} onClick={onClick} aria-label={label} aria-pressed={active}>
      {children}
    </button>
  );
}

/** A settings-style row: label and hint on the left, control on the right. */
export function Row({ label, hint, children, flush }: { label: ReactNode; hint?: ReactNode; children?: ReactNode; flush?: boolean }) {
  return (
    <div className={cx(s.row, flush && s.flush)}>
      <div>
        <p className={s.rowLabel}>{label}</p>
        {hint && <small className={s.rowHint}>{hint}</small>}
      </div>
      {children}
    </div>
  );
}

export function IconTile({ children, small }: { children: ReactNode; small?: boolean }) {
  return <div className={cx(s.iconTile, small && s.iconTileSmall)}>{children}</div>;
}

const BUTTON_ICONS: Record<MouseButton, { name: string; style?: CSSProperties }> = {
  left: { name: 'mouse' },
  middle: { name: 'mouse-2' },
  right: { name: 'mouse', style: { transform: 'scaleX(-1)' } },
  double: { name: 'click' },
};

/** Icon for a mouse button. Used by the click list, the button picker, and the hotkeys tab. */
export function MouseButtonIcon({ button }: { button: MouseButton }) {
  const icon = BUTTON_ICONS[button];
  return <Icon name={icon.name} style={icon.style} />;
}

export function mouseButtonIcon(button: MouseButton) {
  return BUTTON_ICONS[button];
}

/**
 * Opens and closes its content with a height and fade animation. While closing, it keeps showing
 * the last content and hides it from assistive technology, then unmounts it.
 */
export function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  const [mounted, setMounted] = useState(open);
  const [expanded, setExpanded] = useState(false);
  const last = useRef<ReactNode>(children);
  if (open) last.current = children;
  useEffect(() => {
    if (open) {
      setMounted(true);
      // One frame collapsed first, so the opening animates.
      const id = requestAnimationFrame(() => setExpanded(true));
      return () => cancelAnimationFrame(id);
    }
    setExpanded(false);
    const timer = setTimeout(() => setMounted(false), COLLAPSE_MS);
    return () => clearTimeout(timer);
  }, [open]);
  if (!mounted && !open) return null;
  return (
    <div className={s.collapse} data-open={open && expanded} aria-hidden={!open || undefined}>
      <div className={s.collapseInner}>{open ? children : last.current}</div>
    </div>
  );
}
const COLLAPSE_MS = 260;

export function SectionTitle({ children, style }: { children: ReactNode; style?: CSSProperties }) {
  return <p className="sectionTitle" style={style}>{children}</p>;
}
