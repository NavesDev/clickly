import { useState } from 'react';
import type { Profile } from '../../../shared/types';
import { Icon } from '../../../shared/ui';
import { knownGame } from '../utils/knownGames';
import s from './ProfileCard.module.css';

/**
 * A profile's picture: the game's own .exe icon once the core has saved it, else a known game's
 * logo, else a gamepad (a globe for General).
 */
export function ProfileIcon({ profile }: { profile: Profile }) {
  const [broken, setBroken] = useState<string | null>(null);
  let content;
  if (profile.builtin) {
    content = <Icon name="world" />;
  } else if (profile.icon && broken !== profile.icon) {
    content = <img className={s.gameIcon} src={profile.icon} alt="" data-testid={`profile-icon-${profile.id}`} onError={() => setBroken(profile.icon ?? null)} />;
  } else {
    const game = knownGame(profile.exe);
    content = <Icon name={game?.icon ?? 'device-gamepad-2'} style={game ? { color: game.color, ...game.style } : undefined} />;
  }
  return <div className={s.avatar}>{content}</div>;
}
