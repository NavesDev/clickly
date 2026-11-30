// Types that mirror the core's state snapshot and the config.json schema (architecture D2, D6).
// Hotkeys are always in AutoHotkey syntax ("^!F6"); the UI converts them for display.

export type MouseButton = 'left' | 'middle' | 'right' | 'double';
export type HotkeyMode = 'toggle' | 'hold';
export type Theme = 'system' | 'light' | 'dark';
export type Language = 'system' | 'en' | 'pt-BR';
export type SendMode = 'input' | 'event';
/** Release line (architecture D12): stable from main, test from the test branch. */
export type Channel = 'stable' | 'test';

export interface Point {
  x: number;
  y: number;
}

export interface Click {
  id: string;
  name: string;
  button: MouseButton;
  /** Clicks per second, 1 to 100. */
  cps: number;
  /** AutoHotkey syntax, or "" when no hotkey is set. */
  hotkey: string;
  mode: HotkeyMode;
  jitter: boolean;
  hold: boolean;
  fixedPoint: Point | null;
  stopAfter: number | null;
}

export interface Profile {
  id: string;
  name: string;
  builtin: boolean;
  enabled: boolean;
  /** Executable name for game profiles, null for the General profile. */
  exe: string | null;
  /** URL of the game's own .exe icon, once the core has saved it (null until then). */
  icon?: string | null;
  clicks: Click[];
}

export interface Settings {
  theme: Theme;
  language: Language;
  sounds: boolean;
  notifyProfileSwitch: boolean;
  /** Limit for the sum of all running clicks. 0 means unlimited. */
  maxTotalCps: number;
  sendMode: SendMode;
  startWithWindows: boolean;
  minimizeToTray: boolean;
  autoSwitchProfile: boolean;
  pauseOnFocusChange: boolean;
  warnConflicts: boolean;
}

export interface Master {
  enabled: boolean;
  hotkey: string;
  startDisabled: boolean;
}

export type GlobalHotkeyName = 'panic' | 'markPoint' | 'faster' | 'slower';
export type GlobalHotkeys = Record<GlobalHotkeyName, string>;

export type HotkeyTarget =
  | { kind: 'master' }
  | { kind: 'global'; name: GlobalHotkeyName }
  | { kind: 'click'; clickId: string };

export type HotkeyConflict = 'gameKey' | 'duplicate' | null;

export interface RecordResult {
  target: HotkeyTarget;
  hotkey: string;
  conflict: HotkeyConflict;
  /** False when the core rejected the key (e.g. a duplicate in the same profile). */
  applied: boolean;
}

export type NoticeKind = 'noGameFocused' | 'gameLinked' | 'gameAlreadyLinked' | 'exported';

export interface Notice {
  id: number;
  kind: NoticeKind;
  detail?: string;
}

export type UpdateStatus = 'idle' | 'checking' | 'upToDate' | 'available' | 'downloading' | 'installing' | 'error';

/** The updater's progress (architecture D12). It checks on startup and when asked. */
export interface UpdateInfo {
  status: UpdateStatus;
  /** Newest version found for this channel. */
  latest: string | null;
  /** Why the last check or update failed, in English, for the tooltip. */
  error: string | null;
}

export interface Runtime {
  update: UpdateInfo;
  /** Profile chosen by rule R1, or null when none is active. */
  activeProfileId: string | null;
  /** Game profile linked to the focused window, even if it is disabled. */
  focusedGameProfileId: string | null;
  /** Profile and click shown in the Click tab editor; global hotkeys act on this click. */
  editing: { profileId: string; clickId: string | null };
  /** Ids of the clicks currently running. */
  running: string[];
  recording: HotkeyTarget | null;
  lastRecord: RecordResult | null;
  /** Click waiting for a point to be picked on screen. */
  picking: string | null;
  pinned: boolean;
  notice: Notice | null;
}

export interface Stats {
  total: number;
  elapsedMs: number;
  counts: Record<string, number>;
}

export interface AppState {
  version: string;
  channel: Channel;
  master: Master;
  settings: Settings;
  globalHotkeys: GlobalHotkeys;
  profiles: Profile[];
  runtime: Runtime;
  stats: Stats;
}

// ── Messages ────────────────────────────────────────────────────────────────

export type SettingKey = keyof Settings | 'startDisabled';

export type WindowAction = 'pin' | 'minimize' | 'close';

/** UI → core. */
export type Command =
  | { type: 'ready' }
  | { type: 'setMaster'; enabled: boolean }
  | { type: 'toggleClick'; clickId: string }
  | { type: 'startAll'; profileId: string }
  | { type: 'stopAll' }
  | { type: 'selectClick'; profileId: string; clickId: string | null }
  | { type: 'addClick'; profileId: string }
  | { type: 'removeClick'; clickId: string }
  | { type: 'updateClick'; clickId: string; patch: ClickPatch }
  | { type: 'setProfileEnabled'; profileId: string; enabled: boolean }
  | { type: 'linkActiveGame' }
  | { type: 'removeProfile'; profileId: string }
  | { type: 'exportProfiles' }
  | { type: 'recordHotkey'; target: HotkeyTarget }
  | { type: 'cancelRecord' }
  | { type: 'pickPoint'; clickId: string }
  | { type: 'setSetting'; key: SettingKey; value: string | number | boolean }
  | { type: 'checkUpdate' }
  | { type: 'installUpdate' }
  | { type: 'window'; action: WindowAction }
  | { type: 'dragWindow' }
  /** Only understood by the mock core, to try profile switching in a browser. */
  | { type: 'simulateFocus'; exe: string | null };

export type ClickPatch = Partial<Pick<Click, 'name' | 'button' | 'cps' | 'mode' | 'jitter' | 'hold' | 'fixedPoint' | 'stopAfter'>>;

/** Core → UI. */
export type CoreMessage =
  | ({ type: 'state' } & Omit<AppState, 'stats'> & { stats: Stats })
  | ({ type: 'tick' } & Stats);
