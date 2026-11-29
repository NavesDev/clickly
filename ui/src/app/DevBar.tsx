import { useT } from '../shared/i18n';
import { Icon, Select } from '../shared/ui';
import s from './App.module.css';
import { useGameExes, useWindow } from './useWindow';

/** Shown only with the mock core: simulates which window is focused, like the mockup. */
export function DevBar() {
  const t = useT();
  const w = useWindow();
  const games = useGameExes();
  if (!w.isMock) return null;
  return (
    <div className={s.devBar}>
      <Icon name="flask" />{t('dev.simulate')}
      <Select aria-label={t('dev.simulate')} onChange={(e) => w.simulateFocus(e.target.value || null)} defaultValue="">
        <option value="">{t('dev.other')}</option>
        {games.map((g) => <option key={g.exe} value={g.exe}>{g.name}</option>)}
        <option value="newgame.exe">newgame.exe</option>
      </Select>
      <span style={{ marginLeft: 'auto', color: 'var(--text-muted)' }}>{t('dev.hint')}</span>
    </div>
  );
}
