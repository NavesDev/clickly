import { useState } from 'react';
import { useT } from '../shared/i18n';
import { Icon, Select } from '../shared/ui';
import s from './App.module.css';
import { useGameExes, useWindow } from './useWindow';

/** Select values can't be empty, so "another window" has its own value. */
const OTHER = '__other__';

/** Shown only with the mock core: simulates which window is focused, like the mockup. */
export function DevBar() {
  const t = useT();
  const w = useWindow();
  const games = useGameExes();
  const [focused, setFocused] = useState(OTHER);
  if (!w.isMock) return null;
  return (
    <div className={s.devBar}>
      <Icon name="flask" />{t('dev.simulate')}
      <Select
        label={t('dev.simulate')}
        value={focused}
        onChange={(exe) => { setFocused(exe); w.simulateFocus(exe === OTHER ? null : exe); }}
        options={[
          { value: OTHER, label: t('dev.other') },
          ...games.map((g) => ({ value: g.exe, label: g.name })),
          ...(games.some((g) => g.exe === 'newgame.exe') ? [] : [{ value: 'newgame.exe', label: 'newgame.exe' }]),
        ]}
      />
      <span style={{ marginLeft: 'auto', color: 'var(--text-muted)' }}>{t('dev.hint')}</span>
    </div>
  );
}
