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

export function Sidebar({ tab, onTab }: { tab: TabId; onTab: (tab: TabId) => void }) {
  const t = useT();
  const active = useActiveProfileName();
  return (
    <nav className={s.nav} role="tablist" aria-orientation="vertical">
      {TABS.map((x) => (
        <button key={x.id} type="button" role="tab" aria-selected={tab === x.id} className={s.navItem} onClick={() => onTab(x.id)}>
          <Icon name={x.icon} />{t(x.label)}
        </button>
      ))}
      <div className={s.sideFoot}>
        {t('nav.activeProfile')}<br />
        <span className={s.sideProfile} data-testid="side-profile">{active ?? t('nav.none')}</span>
      </div>
    </nav>
  );
}
