import { useEffect, useState, type CSSProperties } from 'react';
import { ClickTab } from '../features/clicks';
import { HotkeysTab } from '../features/hotkeys';
import { DisabledBanner } from '../features/master';
import { ProfilesTab } from '../features/profiles';
import { SettingsTab, useTheme } from '../features/settings';
import { useLocale } from '../shared/i18n';
import { useHasState } from '../shared/state';
import s from './App.module.css';
import { DevBar } from './DevBar';
import { Sidebar, useSidebarWidth, type TabId } from './Sidebar';
import { TitleBar } from './TitleBar';

const TAB_CONTENT: Record<TabId, () => JSX.Element> = {
  click: ClickTab,
  profiles: ProfilesTab,
  hotkeys: HotkeysTab,
  settings: SettingsTab,
};

/** Renders nothing until the core sent its first snapshot. */
export function App() {
  return useHasState() ? <Shell /> : null;
}

function Shell() {
  const [tab, setTab] = useState<TabId>('click');
  const [sideWidth, setSideWidth] = useSidebarWidth();
  const theme = useTheme();
  const locale = useLocale();
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    root.lang = locale;
  }, [theme, locale]);

  const Content = TAB_CONTENT[tab];
  return (
    <div className={s.window}>
      <TitleBar />
      <DisabledBanner />
      <DevBar />
      <div className={s.body} style={{ '--side-w': `${sideWidth}px` } as CSSProperties}>
        <Sidebar tab={tab} onTab={setTab} width={sideWidth} onResize={setSideWidth} />
        <main className={s.main} role="tabpanel">
          <div key={tab} className="tabEnter">
            <Content />
          </div>
        </main>
      </div>
    </div>
  );
}
