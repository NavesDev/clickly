import type { CSSProperties } from 'react';

/**
 * Games often played with an auto clicker. Until Clickly has seen the game's own .exe icon
 * (core GameIcons), its profile shows this Tabler icon, a brand logo where Tabler has one.
 */
export interface KnownGame {
  icon: string;
  color: string;
  style?: CSSProperties;
}

const GAMES: Record<string, KnownGame> = {};
const add = (exes: string[], game: KnownGame) => exes.forEach((exe) => { GAMES[exe] = game; });

add(['javaw.exe', 'minecraft.windows.exe', 'minecraftlauncher.exe', 'minecraft.exe'], { icon: 'brand-minecraft', color: '#5d9c3f' });
add(['robloxplayerbeta.exe', 'windows10universal.exe'], { icon: 'square-dot', color: '#e2231a', style: { transform: 'rotate(-15deg)' } });
add(['cookie clicker.exe'], { icon: 'cookie', color: '#b7793f' });
add(['fortniteclient-win64-shipping.exe'], { icon: 'brand-fortnite', color: '#6c5ce7' });
add(['valorant-win64-shipping.exe', 'valorant.exe'], { icon: 'brand-valorant', color: '#ff4655' });
add(['among us.exe'], { icon: 'brand-among-us', color: '#c51111' });
add(['osu!.exe'], { icon: 'circle-dot', color: '#ff66aa' });
add(['terraria.exe'], { icon: 'trees', color: '#3f8f3f' });
add(['cs2.exe', 'csgo.exe'], { icon: 'crosshair', color: '#de9b35' });
add(['clicker heroes.exe'], { icon: 'sword', color: '#c0392b' });
add(['stumble guys.exe'], { icon: 'run', color: '#f39c12' });

export function knownGame(exe: string | null): KnownGame | null {
  return exe ? GAMES[exe.toLowerCase()] ?? null : null;
}
