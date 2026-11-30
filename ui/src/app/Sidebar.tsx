import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { useActiveProfileName } from '../features/status';
import { useT, type TranslationKey } from '../shared/i18n';
import { Icon } from '../shared/ui';
import s from './App.module.css';

export type TabId = 'click' | 'profiles' | 'hotkeys' | 'settings';

const TABS: { id: TabId; icon: string; label: TranslationKey }[] = [
  { id: 'click', icon: 'click', label: 'nav.click' },
  { id: 'profiles', icon: 'device-gamepad-2', label: 'nav.profiles' },
  { id: 'hotkeys', icon: 'command', label: 'nav.hotkeys' },
  { id: 'settings', icon: 'settings', label: 'nav.settings' },
];

/** Width limits in px. Below COMPACT only the icons are shown. */
export const SIDEBAR = { min: 64, max: 280, initial: 180, compact: 120 };
const STORAGE_KEY = 'clickly.sidebarWidth';

function savedWidth() {
  try {
    const n = Number(localStorage.getItem(STORAGE_KEY));
    if (n >= SIDEBAR.min && n <= SIDEBAR.max) return n;
  } catch { /* storage unavailable */ }
  return SIDEBAR.initial;
}

/** Sidebar width, remembered between sessions. */
export function useSidebarWidth() {
  const [width, setWidth] = useState(savedWidth);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, String(width)); } catch { /* storage unavailable */ }
  }, [width]);
  return [width, setWidth] as const;
}

export function Sidebar({ tab, onTab, width, onResize }: {
  tab: TabId;
  onTab: (tab: TabId) => void;
  width: number;
  onResize: (width: number) => void;
}) {
  const t = useT();
  const active = useActiveProfileName();
  const drag = useRef<{ x: number; width: number } | null>(null);
  const compact = width < SIDEBAR.compact;

  const clamp = (w: number) => Math.round(Math.min(SIDEBAR.max, Math.max(SIDEBAR.min, w)));
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, width };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) onResize(clamp(drag.current.width + e.clientX - drag.current.x));
  };
  const onUp = () => { drag.current = null; };

  return (
    <nav className={`${s.nav} ${compact ? s.compact : ''}`} role="tablist" aria-orientation="vertical">
      {TABS.map((x) => (
        <button
          key={x.id}
          type="button"
          role="tab"
          aria-selected={tab === x.id}
          className={s.navItem}
          title={compact ? t(x.label) : undefined}
          onClick={() => onTab(x.id)}
        >
          <Icon name={x.icon} /><span className={s.navLabel}>{t(x.label)}</span>
        </button>
      ))}
      <div className={s.sideFoot}>
        {t('nav.activeProfile')}<br />
        <span className={s.sideProfile} data-testid="side-profile">{active ?? t('nav.none')}</span>
      </div>
      <div
        className={s.resizer}
        role="separator"
        aria-orientation="vertical"
        aria-label={t('nav.resize')}
        aria-valuemin={SIDEBAR.min}
        aria-valuemax={SIDEBAR.max}
        aria-valuenow={width}
        tabIndex={0}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onDoubleClick={() => onResize(SIDEBAR.initial)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') onResize(clamp(width - 10));
          if (e.key === 'ArrowRight') onResize(clamp(width + 10));
        }}
      />
    </nav>
  );
}
