import type {
  AppState,
  Click,
  ClickPatch,
  Command,
  CoreMessage,
  HotkeyConflict,
  HotkeyTarget,
  Profile,
  Stats,
} from '../types';
import type { Transport } from './messages';

/**
 * A stand-in for the AutoHotkey core that reproduces the mockup's behavior,
 * so `npm run dev` and the tests run without AutoHotkey (architecture D10).
 * Clicks are simulated: nothing is sent to the system.
 */

const GAME_KEYS = ['W', 'A', 'S', 'D', 'E', 'Q', 'Space', 'Shift'];
const KEY_TO_AHK: Record<string, string> = {
  ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
  Escape: 'Esc', ' ': 'Space', Enter: 'Enter', Tab: 'Tab', Backspace: 'Backspace',
  Delete: 'Delete', Insert: 'Insert', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn',
};

/** Converts a browser key event to AutoHotkey hotkey syntax, or null for a lone modifier. */
export function keyEventToAhk(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'shiftKey' | 'altKey' | 'metaKey'>): string | null {
  if (['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) return null;
  const key = KEY_TO_AHK[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key);
  return (e.ctrlKey ? '^' : '') + (e.altKey ? '!' : '') + (e.shiftKey ? '+' : '') + (e.metaKey ? '#' : '') + key;
}

export function baseKey(hotkey: string): string {
  return hotkey.replace(/^[~*$<>^!+#]+/, '');
}

let nextId = 100;
const newId = (prefix: string) => `${prefix}${nextId++}`;

function makeClick(partial: Partial<Click> & Pick<Click, 'name'>): Click {
  return {
    id: newId('c'), button: 'left', cps: 10, hotkey: '', mode: 'toggle', jitter: true, hold: false,
    fixedPoint: null, stopAfter: null, ...partial,
  };
}

export function createSeedState(): Omit<AppState, 'stats'> {
  const general: Profile = {
    id: 'general', name: 'General', builtin: true, enabled: true, exe: null,
    clicks: [makeClick({ id: 'c1', name: 'Click', hotkey: 'F6' })],
  };
  return {
    version: '1.0.0',
    channel: 'stable',
    master: { enabled: true, hotkey: '^!F6', startDisabled: false },
    settings: {
      theme: 'system', language: 'system', sounds: false, notifyProfileSwitch: true, maxTotalCps: 100,
      sendMode: 'input', startWithWindows: false, minimizeToTray: true, autoSwitchProfile: true,
      pauseOnFocusChange: true, warnConflicts: true,
    },
    globalHotkeys: { panic: '~Esc', markPoint: '^F6', faster: '^Up', slower: '^Down' },
    profiles: [
      general,
      { id: 'p_minecraft', name: 'Minecraft', builtin: false, enabled: true, exe: 'javaw.exe', clicks: [
        makeClick({ id: 'c2', name: 'Attack', hotkey: 'F6' }),
        makeClick({ id: 'c3', name: 'Place blocks', button: 'right', cps: 5, hotkey: 'F7', mode: 'hold' }),
      ] },
      { id: 'p_cookie', name: 'Cookie Clicker', builtin: false, enabled: true, exe: 'Cookie Clicker.exe', clicks: [
        makeClick({ id: 'c4', name: 'Cookie', cps: 50, hotkey: 'F6' }),
      ] },
      { id: 'p_roblox', name: 'Roblox', builtin: false, enabled: false, exe: 'RobloxPlayerBeta.exe', clicks: [
        makeClick({ id: 'c5', name: 'Fish', button: 'right', cps: 1, hotkey: 'F8' }),
        makeClick({ id: 'c6', name: 'Collect', cps: 4, hotkey: 'F9' }),
      ] },
    ],
    runtime: {
      update: { status: 'idle', latest: null, error: null },
      activeProfileId: 'general', focusedGameProfileId: null,
      editing: { profileId: 'general', clickId: null },
      running: [], recording: null, lastRecord: null, picking: null, pinned: false, notice: null,
    },
  };
}

export interface MockCoreOptions {
  /** Listen to document key presses to emulate hotkeys, like the mockup. */
  keyboard?: boolean;
  initial?: Omit<AppState, 'stats'>;
  /** What "Check for updates" finds: a newer version, or null for "up to date". */
  latestVersion?: string | null;
}

export interface MockCore extends Transport {
  /** Advances simulated clicks by the given time. Used by tests. */
  advance(ms: number): void;
  dispose(): void;
}

export function createMockCore(options: MockCoreOptions = {}): MockCore {
  const s = structuredClone(options.initial ?? createSeedState());
  const stats: Stats = { total: 0, elapsedMs: 0, counts: {} };
  const listeners = new Set<(m: CoreMessage) => void>();
  const progress: Record<string, number> = {};
  let focusedExe: string | null = null;
  let startedAt = 0;
  let timer: ReturnType<typeof setInterval> | null = null;
  let noticeId = 0;
  let recordingDown = false;

  const all = () => s.profiles.flatMap((p) => p.clicks);
  const findClick = (id: string) => all().find((c) => c.id === id);
  const profileOf = (clickId: string) => s.profiles.find((p) => p.clicks.some((c) => c.id === clickId));
  const general = () => s.profiles.find((p) => p.builtin)!;

  // Rule R1 (with R3's "Switch to the game's profile").
  function activeProfile(): Profile | null {
    if (!s.master.enabled) return null;
    const game = focusedGame();
    if (game && game.enabled && s.settings.autoSwitchProfile) return game;
    return general().enabled ? general() : null;
  }
  function focusedGame(): Profile | null {
    if (!focusedExe) return null;
    return s.profiles.find((p) => !p.builtin && p.exe?.toLowerCase() === focusedExe!.toLowerCase()) ?? null;
  }

  function snapshot(): CoreMessage {
    s.runtime.activeProfileId = activeProfile()?.id ?? null;
    s.runtime.focusedGameProfileId = focusedGame()?.id ?? null;
    return { type: 'state', ...structuredClone(s), stats: structuredClone(stats) };
  }
  const push = () => { const m = snapshot(); listeners.forEach((l) => l(m)); };
  const pushTick = () => { const m: CoreMessage = { type: 'tick', ...structuredClone(stats) }; listeners.forEach((l) => l(m)); };

  function advance(ms: number) {
    if (!s.runtime.running.length) return;
    stats.elapsedMs = Math.max(stats.elapsedMs, Date.now() - startedAt);
    const sum = s.runtime.running.map(findClick).filter((c) => c && !c.hold).reduce((a, c) => a + c!.cps, 0);
    const limit = s.settings.maxTotalCps;
    const factor = limit > 0 && sum > limit ? limit / sum : 1;
    for (const id of [...s.runtime.running]) {
      const c = findClick(id);
      if (!c || c.hold) continue;
      progress[id] = (progress[id] ?? 0) + (ms / 1000) * c.cps * factor;
      const n = Math.floor(progress[id]);
      if (n > 0) {
        progress[id] -= n;
        stats.counts[id] = (stats.counts[id] ?? 0) + n;
        stats.total += n;
      }
    }
  }

  function syncTimer() {
    if (s.runtime.running.length && !timer) {
      timer = setInterval(() => { advance(100); pushTick(); }, 100);
    } else if (!s.runtime.running.length && timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function start(c: Click) {
    if (!s.master.enabled || s.runtime.running.includes(c.id)) return;
    if (!s.runtime.running.length) { startedAt = Date.now(); stats.elapsedMs = 0; }
    s.runtime.running.push(c.id);
    progress[c.id] = 0;
    syncTimer();
  }
  function stop(id: string) {
    s.runtime.running = s.runtime.running.filter((x) => x !== id);
    syncTimer();
  }
  function stopAll() { s.runtime.running = []; syncTimer(); }

  function setEditing(profileId: string, clickId: string | null) {
    const p = s.profiles.find((x) => x.id === profileId);
    if (!p) return;
    // No click is opened until the user picks one (null closes the editor).
    const id = clickId && p.clicks.some((c) => c.id === clickId) ? clickId : null;
    s.runtime.editing = { profileId, clickId: id };
  }
  function followActive() {
    const p = activeProfile();
    if (p) setEditing(p.id, null);
  }

  function conflictFor(target: HotkeyTarget, hotkey: string): HotkeyConflict {
    if (target.kind === 'click') {
      const p = profileOf(target.clickId);
      if (p?.clicks.some((c) => c.id !== target.clickId && c.hotkey === hotkey)) return 'duplicate';
    }
    return GAME_KEYS.includes(hotkey) ? 'gameKey' : null;
  }

  function applyRecord(hotkey: string) {
    const target = s.runtime.recording;
    if (!target) return;
    const conflict = conflictFor(target, hotkey);
    const applied = conflict !== 'duplicate';
    if (applied) {
      if (target.kind === 'master') s.master.hotkey = hotkey;
      else if (target.kind === 'global') s.globalHotkeys[target.name] = target.name === 'panic' ? '~' + hotkey : hotkey;
      else { const c = findClick(target.clickId); if (c) c.hotkey = hotkey; }
    }
    s.runtime.lastRecord = { target, hotkey, conflict, applied };
    s.runtime.recording = null;
  }

  function notice(kind: NonNullable<AppState['runtime']['notice']>['kind'], detail?: string) {
    s.runtime.notice = { id: ++noticeId, kind, detail };
  }

  function patchClick(c: Click, patch: ClickPatch) {
    if (patch.name !== undefined) c.name = patch.name.slice(0, 40) || 'Untitled';
    if (patch.button) c.button = patch.button;
    if (patch.cps !== undefined) c.cps = Math.min(100, Math.max(1, Math.round(patch.cps)));
    if (patch.mode) c.mode = patch.mode;
    if (patch.jitter !== undefined) c.jitter = patch.jitter;
    if (patch.hold !== undefined) c.hold = patch.hold;
    if (patch.fixedPoint !== undefined) c.fixedPoint = patch.fixedPoint;
    if (patch.stopAfter !== undefined) c.stopAfter = patch.stopAfter === null ? null : Math.max(1, Math.round(patch.stopAfter));
  }

  function handle(cmd: Command) {
    switch (cmd.type) {
      case 'ready': break;
      case 'setMaster':
        s.master.enabled = cmd.enabled;
        if (!cmd.enabled) stopAll();
        followActive();
        break;
      case 'toggleClick': {
        const c = findClick(cmd.clickId);
        if (c) s.runtime.running.includes(c.id) ? stop(c.id) : start(c);
        break;
      }
      case 'startAll': s.profiles.find((p) => p.id === cmd.profileId)?.clicks.forEach(start); break;
      case 'stopAll': stopAll(); break;
      case 'selectClick': setEditing(cmd.profileId, cmd.clickId); break;
      case 'addClick': {
        const p = s.profiles.find((x) => x.id === cmd.profileId);
        if (!p) break;
        const c = makeClick({ name: `Click ${p.clicks.length + 1}` });
        p.clicks.push(c);
        setEditing(p.id, c.id);
        break;
      }
      case 'removeClick': {
        const p = profileOf(cmd.clickId);
        if (!p || p.clicks.length < 2) break;
        stop(cmd.clickId);
        p.clicks = p.clicks.filter((c) => c.id !== cmd.clickId);
        setEditing(p.id, null);
        break;
      }
      case 'updateClick': {
        const c = findClick(cmd.clickId);
        if (c) patchClick(c, cmd.patch);
        break;
      }
      case 'setProfileEnabled': {
        const p = s.profiles.find((x) => x.id === cmd.profileId);
        if (!p) break;
        p.enabled = cmd.enabled;
        if (!cmd.enabled) p.clicks.forEach((c) => stop(c.id));
        followActive();
        break;
      }
      case 'linkActiveGame': {
        if (!focusedExe) { notice('noGameFocused'); break; }
        const existing = focusedGame();
        if (existing) { existing.enabled = true; notice('gameAlreadyLinked', existing.name); break; }
        const name = focusedExe.replace(/\.exe$/i, '');
        s.profiles.push({ id: newId('p_'), name, builtin: false, enabled: true, exe: focusedExe,
          clicks: [makeClick({ name: 'Click', hotkey: 'F6' })] });
        notice('gameLinked', name);
        break;
      }
      case 'removeProfile': {
        const p = s.profiles.find((x) => x.id === cmd.profileId);
        if (!p || p.builtin) break;
        p.clicks.forEach((c) => stop(c.id));
        s.profiles = s.profiles.filter((x) => x !== p);
        if (s.runtime.editing.profileId === p.id) setEditing(general().id, null);
        break;
      }
      case 'exportProfiles': notice('exported', 'clickly-profiles.json'); break;
      case 'recordHotkey': s.runtime.recording = cmd.target; s.runtime.lastRecord = null; break;
      case 'cancelRecord': s.runtime.recording = null; break;
      case 'pickPoint': {
        const c = findClick(cmd.clickId);
        if (c) c.fixedPoint = { x: 960, y: 540 };
        break;
      }
      case 'setSetting':
        if (cmd.key === 'startDisabled') s.master.startDisabled = Boolean(cmd.value);
        else (s.settings as unknown as Record<string, unknown>)[cmd.key] = cmd.value;
        if (cmd.key === 'autoSwitchProfile') followActive();
        break;
      case 'checkUpdate': {
        const latest = options.latestVersion ?? null;
        s.runtime.update = latest ? { status: 'available', latest, error: null } : { status: 'upToDate', latest: null, error: null };
        break;
      }
      case 'installUpdate':
        // Nothing to install in a browser: the real core downloads the setup and restarts.
        if (s.runtime.update.status === 'available') s.runtime.update = { ...s.runtime.update, status: 'installing' };
        break;
      case 'window': if (cmd.action === 'pin') s.runtime.pinned = !s.runtime.pinned; break;
      case 'dragWindow': break;
      case 'simulateFocus': {
        const before = activeProfile()?.id;
        focusedExe = cmd.exe;
        if (activeProfile()?.id !== before) {
          if (s.settings.pauseOnFocusChange) stopAll();
          followActive();
        }
        break;
      }
    }
    push();
  }

  // ── Keyboard emulation (dev only) ──
  function onKeyDown(e: KeyboardEvent) {
    const hotkey = keyEventToAhk(e);
    if (!hotkey) return;
    if (s.runtime.recording) {
      e.preventDefault();
      recordingDown = true;
      applyRecord(hotkey);
      push();
      return;
    }
    if (hotkey === s.master.hotkey) { e.preventDefault(); handle({ type: 'setMaster', enabled: !s.master.enabled }); return; }
    if (!s.master.enabled) return;
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT')) return;
    if (hotkey === baseKey(s.globalHotkeys.panic)) { stopAll(); push(); return; }
    const p = activeProfile();
    if (!p || e.repeat) return;
    const c = p.clicks.find((x) => x.hotkey === hotkey);
    if (!c) return;
    e.preventDefault();
    if (c.mode === 'hold') start(c);
    else s.runtime.running.includes(c.id) ? stop(c.id) : start(c);
    push();
  }
  function onKeyUp(e: KeyboardEvent) {
    if (recordingDown) { recordingDown = false; return; }
    const hotkey = keyEventToAhk(e);
    const p = activeProfile();
    if (!hotkey || !p) return;
    const c = p.clicks.find((x) => x.hotkey === hotkey && x.mode === 'hold');
    if (c) { stop(c.id); push(); }
  }
  if (options.keyboard && typeof document !== 'undefined') {
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
  }

  return {
    isMock: true,
    send: (cmd) => queueMicrotask(() => handle(cmd)),
    onMessage(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    advance(ms) { advance(ms); pushTick(); },
    dispose() {
      if (timer) clearInterval(timer);
      timer = null;
      listeners.clear();
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    },
  };
}
