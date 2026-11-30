# Architecture

> **Status: accepted** (2026-11-29). D1, D6, and D8 were confirmed after review. D11 (installer) was approved with [its mockup](mockup/installer.html).

Expected behavior lives in [specification.md](specification.md). This document explains how Clickly is built to meet it.

## Overview

```
┌──────────────────────── Clickly.exe (AutoHotkey v2) ────────────────────────┐
│                                                                             │
│   UI (WebView2)                     Core (AutoHotkey)                       │
│  ┌───────────────────┐   JSON    ┌──────────────────────────────────────┐   │
│  │ React + TS        │ ───────▶  │ Bridge        receives UI commands   │   │
│  │ features/         │ ◀───────  │               and sends back state   │   │
│  │ shared/           │  state    ├──────────────────────────────────────┤   │
│  └───────────────────┘           │ State         profiles, clicks, R1   │   │
│                                  │ HotkeyManager registers hotkeys      │   │
│   Tray  ───────────────────────▶ │ FocusWatcher  reports window changes │   │
│                                  │ ClickEngine   schedules and sends    │   │
│                                  │ Config        reads and writes JSON  │   │
│                                  └──────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
```

- The **core** is the source of truth and runs without the window. Hotkeys and clicks keep working while the app is minimized to the tray.
- The **UI** only renders state and sends commands. It holds no business rules.

## Decisions

### D1. HTML UI inside WebView2

**Decision:** the window is a borderless AutoHotkey `Gui` filled by a WebView2 control, the same engine as Microsoft Edge. The UI is a **React + TypeScript** app built with **Vite**, based on the [mockup](mockup/index.html). Its internal structure is described in D10.

| Option | Pros | Cons |
|---|---|---|
| **WebView2** (chosen) | Looks exactly like the mockup, easy light and dark themes, the mockup becomes code | Depends on the WebView2 Runtime (ships with Windows 11) and a third-party library; uses more memory (~60–100 MB) |
| Native AHK `Gui` | Lightweight, no dependencies | Can't reproduce the mockup: no rounded corners, switches, or cards, and dark theme support is limited |
| Electron or Tauri + AHK | Rich UI | Two processes and two runtimes, heavy installer |

**Library:** `WebView2.ahk` from [thqby/ahk2_lib](https://github.com/thqby/ahk2_lib). Its version and license must be checked before vendoring it into `lib/`.

### D2. UI ↔ core messaging

- **UI → core:** `window.chrome.webview.postMessage({type, ...})`. `Bridge.ahk` receives it, validates it, and calls into the core.
- **Core → UI:** after any change, the core pushes a **full state snapshot** (`{type:"state", ...}`), and React re-renders from it. Counters and elapsed time go in lightweight `{type:"tick", ...}` messages, at most 10 times per second.
- Example commands: `setMaster`, `toggleClick`, `updateClick`, `addClick`, `removeClick`, `setProfileEnabled`, `linkActiveGame`, `recordHotkey`, `setSetting`.

### D3. Click engine with a single scheduler

Windows `SetTimer` has a resolution of about 15.6 ms. With one timer per click, 50 clicks per second (20 ms) would really run at 32 or 64.

**Decision:**
- A **single scheduler** ticks every ~5 ms, after requesting 1 ms timer resolution with `timeBeginPeriod(1)`. The request is released whenever no click is running, to save battery.
- Each click tracks its next due time, measured with `QueryPerformanceCounter`. On every tick the scheduler fires the clicks that are due and computes their next due time, applying random jitter.
- Windows doesn't always honor the 1 ms request (measured on Windows 11: ticks still arrive every 15.6 ms), so a tick sends **every** click that came due since the last tick, not just one. Without this, 100 clicks per second (10 ms) ran at about 64. If a click falls more than 50 ms behind (the PC stalled), it resyncs instead of bursting.
- The **global clicks-per-second limit** (rule R6) is enforced here, by scaling every speed down by the same ratio.

**Sending:**

| Mode | Implementation |
|---|---|
| Standard | `SendMode "Input"` + `Click` |
| Compatibility | `SendMode "Event"` with `SetMouseDelay`, for games that ignore SendInput |
| Hold button | `Click "Down"` when started and `Click "Up"` when stopped. The button must always be released: on exit, on panic, and on window switch. |
| Fixed point | `Click x, y` with `CoordMode "Mouse", "Screen"` |

### D4. Hotkeys registered at runtime, scoped by profile

- Hotkeys are created at runtime with `Hotkey()`, always from state.
- Each game profile registers its hotkeys inside `HotIf(fn)`, where `fn` checks whether the foreground window belongs to that executable.
- The General profile uses a `HotIf` that applies when **no** enabled game profile is focused. That lets Minecraft's F6 and the General profile's F6 coexist.
- **Hold mode:** registers both the key and `key up`.
- **Master switch:** uses `Suspend`, which disables every hotkey at once. The master hotkey is exempt via `#SuspendExempt`. `Suspend` doesn't stop timers, so turning the switch off also stops the engine.
- **Panic:** registered as `~Esc`. The `~` lets Esc through to the game, so it still opens the pause menu.
- **Recording a hotkey:** the UI sends `recordHotkey`. The core captures the next key combination with `InputHook`, checks for conflicts, and returns the result.

### D5. Event-driven window detection, not polling

`FocusWatcher.ahk` uses `SetWinEventHook(EVENT_SYSTEM_FOREGROUND)` with a callback (`CallbackCreate`): Windows reports every foreground change, with no polling. On each change it:

1. applies rule R1 to find the active profile;
2. stops running clicks if the profile changed and "Pause on window switch" is on;
3. pushes the new state to the UI and, if enabled, shows the profile-switch notice.

The `HotIf` callbacks still check the foreground window when a key is pressed, so a hotkey never fires in the wrong window, even if an event is missed.

### D6. JSON configuration in AppData

- **Location:** `%APPDATA%\Clickly\config.json`. There is no portable mode; a single location keeps loading and support simple.
- The file carries a `schemaVersion` field, and `Config.ahk` migrates older versions.
- Writes are atomic: write to a `.tmp` file, then rename it, so a power cut can't corrupt the config.
- JSON parsing uses `JSON.ahk` (also from ahk2_lib, license to be checked) or a small in-house parser.

```json
{
  "schemaVersion": 1,
  "master": { "enabled": true, "hotkey": "^!F6", "startDisabled": false },
  "settings": {
    "theme": "system", "language": "system", "sounds": true,
    "notifyProfileSwitch": true, "maxTotalCps": 100, "sendMode": "input",
    "startWithWindows": false, "minimizeToTray": true,
    "autoSwitchProfile": true, "pauseOnFocusChange": true
  },
  "globalHotkeys": { "panic": "~Esc", "markPoint": "^F6", "faster": "^Up", "slower": "^Down" },
  "profiles": [
    { "id": "general", "name": "General", "builtin": true, "enabled": true, "exe": null,
      "clicks": [
        { "id": "c1", "name": "Click", "button": "left", "cps": 10, "hotkey": "F6",
          "mode": "toggle", "jitter": true, "hold": false,
          "fixedPoint": null, "stopAfter": null }
      ] },
    { "id": "p_minecraft", "name": "Minecraft", "enabled": true, "exe": "javaw.exe", "clicks": [ ] }
  ]
}
```

Hotkeys are stored in AutoHotkey syntax (`^!F6`) and converted to the display format (`Ctrl+Alt+F6`) in the UI.

### D7. Start with Windows

A shortcut to the `.exe` in the user's `shell:startup` folder. No registry changes and no admin rights needed.

The app is the only owner of this shortcut. When the user picks "Start with Windows" in Setup (D11), Setup runs `Clickly.exe --set-startup=on`, which saves the setting, creates the shortcut, and exits without opening the window. That keeps the setting and the shortcut from disagreeing.

### D8. Ship as a compiled .exe

- `npm run build` in `ui/` compiles the React app into `ui/dist/`. **Ahk2Exe** then produces a single `Clickly.exe` with `ui/dist/` embedded as resources, served to WebView2 from memory or a temp folder.
- End users **don't need to install AutoHotkey**.
- If the WebView2 Runtime is missing (rare, only on some Windows 10 machines), the app shows a message with Microsoft's official download link. With Setup (D11) this almost never happens, because Setup installs the runtime first.
- Releases are published on GitHub with `ClicklySetup.exe` as the main download (D11), plus `Clickly.exe`, each with its SHA-256 hash.

### D9. Language

- Code, comments, identifiers, commit messages, and documentation are in **English**.
- UI strings live in translation files (`ui/src/shared/i18n/en.json`, `ui/src/shared/i18n/pt-BR.json`), with English as the source language.

### D10. UI organized by feature

The UI is split by **feature** (what the user does), not by file type. Each feature owns its components, hooks, styles, and tests.

| Feature | Covers |
|---|---|
| `master` | Master switch in the title bar, "Clickly is off" banner |
| `status` | Status panel on the Click tab: start/stop all, active profile, stats |
| `clicks` | Click list, click editor, mouse button picker, speed slider, per-click options |
| `profiles` | Profile list and cards, per-profile switch, "Link open game", auto-activation options |
| `hotkeys` | Hotkey recorder chip, click hotkeys per profile, global hotkeys, conflict warning |
| `settings` | Appearance, safety, and system settings |

**Rules:**
- A feature exposes a public API through its `index.ts`. Other code imports only from there, never from files inside the feature.
- Features may import from `shared/` and from another feature's `index.ts` (for example, `clicks` reuses `HotkeyChip` from `hotkeys`). `shared/` never imports from features.
- Business rules stay in the AHK core. Features only render state and send commands through `shared/bridge`.

**Shared building blocks (`shared/`):**
- `bridge/`: typed client for `chrome.webview` messages, plus a **mock core** that reproduces the mockup's behavior, so `npm run dev` runs the UI in a regular browser without AutoHotkey.
- `state/`: a small store fed by state snapshots, read with `useSyncExternalStore` (no extra state library).
- `types/`: `Profile`, `Click`, `Settings`, and message types, mirroring the `config.json` schema.
- `ui/`: design system primitives (`Switch`, `Chip`, `Card`, `Button`, `Select`, `Keycap`).
- `i18n/`: translation files and a `useT()` hook.
- `styles/`: theme tokens (light and dark) and global styles.

**Styling:** CSS Modules (`Component.module.css`) next to each component, using the tokens from `shared/styles/tokens.css`.

**Testing:** Vitest + React Testing Library, running against the mock core.

**Development needs Node.js.** End users don't: the release `.exe` already contains the compiled UI.

### D11. Installer: ClicklySetup.exe

**Decision:** a second program, `ClicklySetup.exe`, built the same way as the app: an AutoHotkey core and a React UI in a borderless WebView2 window, with the same design system. It installs, updates, repairs, and uninstalls Clickly **for the current user, without admin rights**. The approved look is [mockup/installer.html](mockup/installer.html).

```
┌──────────────────────── ClicklySetup.exe (AutoHotkey v2) ────────────────────────┐
│  ClicklySetup.ahk  entry point: arguments, self-copy for uninstall               │
│        ├─▶ WebView2Check ── runtime missing? → native window → Microsoft installer│
│        ▼                                                                         │
│   UI (WebView2)                        Setup core (AHK)                          │
│  ┌──────────────────────┐   commands   ┌────────────────────────────────────┐    │
│  │ SetupApp (React+TS)  │ ───────────▶ │ SetupBridge  validates messages    │    │
│  │ ui/src/setup/        │ ◀─────────── │ Installer    Detect, Install,      │    │
│  │ uses shared/ui       │  state and   │              Uninstall, rollback   │    │
│  └──────────────────────┘  progress    └────────────────────────────────────┘    │
│  Embedded: ui/dist-setup  +  Clickly.exe (the payload)                           │
└──────────────────────────────────────────────────────────────────────────────────┘
```

| Alternative | Why not |
|---|---|
| Inno Setup / NSIS | Quick, but a classic wizard that doesn't look like Clickly, and a second toolchain |
| WiX / MSI | Built for admin and enterprise installs; heavy for a per-user app |
| MSIX | Needs a certificate and packaging identity, and changes how `shell:startup` and files work |

**What gets installed:**

```
%LOCALAPPDATA%\Programs\Clickly\Clickly.exe        the app (folder can be changed in Options)
%LOCALAPPDATA%\Programs\Clickly\ClicklySetup.exe   a copy of Setup, used as the uninstaller
Start menu\Programs\Clickly.lnk                    and Desktop\Clickly.lnk if chosen
HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\Clickly   the "Installed apps" entry
```

The app still creates `%APPDATA%\Clickly` (D6), `%LOCALAPPDATA%\Clickly` (UI cache and WebView2 data, D8), and the startup shortcut (D7).

**Flows** (all in `Installer.ahk`):
- **Install / update / repair:** check WebView2, close a running Clickly (by closing its hidden main window, so `OnExit` releases held buttons and saves; forced after 5 s), copy the files, set the shortcuts, write the registry entry, ask the app to apply "Start with Windows" if chosen (D7), and delete UI caches of older versions. Update and repair reuse the installed folder and shortcuts.
- **Rollback:** each finished step registers an undo action. A failure or a cancel undoes them in reverse order. Files being replaced are kept as `.old` until the registry step succeeds, so a failed update leaves the old version working.
- **Uninstall:** deletes `Clickly.exe` and `ClicklySetup.exe`, the install folder only if it's then empty (the user may have picked a shared folder), the three shortcuts, the cache, the registry entry, and `%APPDATA%\Clickly` only if the user turns off "Keep my profiles and settings". Setup can't delete itself while running from the install folder, so it copies itself to `%TEMP%` and runs from there; that copy deletes itself on exit.

**WebView2:** Setup itself draws with WebView2, so `WebView2Check` runs first. If the runtime is missing, a native AHK window downloads Microsoft's Evergreen bootstrapper, checks its Microsoft signature, and installs it per user (`/silent /install`). The app's window falls back to the same check if the runtime disappears later.

**WebView2Loader.dll:** WebView2.ahk finds it in `lib/WebView2/<bits>bit/` when running from source, but a compiled .exe has no `lib/` folder. `build.ps1` embeds the DLL matching the base AutoHotkey.exe (resource `webview2/WebView2Loader.dll`) in both executables, and `WebViewWindow.LoaderDll` unpacks it next to the UI files before the window opens.

**Messages** (same pattern as D2):
- UI → Setup: `ready`, `install {options}`, `update`, `repair`, `uninstall {keepSettings}`, `cancel`, `browse`, `launch`, `window`, `dragWindow`.
- Setup → UI: `state {version, mode, installed, appRunning, defaultFolder}`, `progress {step, percent}`, `done {action}`, `error {action, step, message}` (`message: "cancelled"` for a cancel), `folder {path}`.

**Command line:** `--uninstall` (the "Installed apps" entry), `--silent` (no window: install with defaults or uninstall keeping settings), `--launch` (with `--silent`: open the app afterwards, used by the updater, D12), `--dev` (UI from `npm run dev:setup`), `--payload=<path>` (from source; default `build\out\Clickly.exe`), `--channel=test` (from source, D12).

**Rules:**
- `setup/` uses only `lib/` and `src/common/` from the AHK code. It never includes `src/core/` or `src/app/`.
- `src/common/` (the WebView2 window and resource extraction) knows nothing about the app or Setup.
- `ui/src/setup/` imports only from `shared/` (design system, styles, i18n), never from `app/` or `features/`. It has its own bridge and mock, since its messages differ from the app's.
- The version shown and registered is read from the embedded `Clickly.exe`, so it can't disagree with the app.

### D12. Release channels and the updater

**Decision:** two release lines that install side by side, and an updater in the app that follows its own line.

| | Stable | Test |
|---|---|---|
| Built from | every push to `main` with a `feat` or `fix` commit (`release.yml` merges the release-please PR by itself) | every push to the `test` branch (`test-release.yml`) |
| Published as | a GitHub release `vX.Y.Z`, marked latest | a pre-release `vX.Y.Z-test.N` (N = workflow run number), never latest; only the newest 5 are kept |
| App | Clickly, `Clickly.exe` | Clickly Test, `ClicklyTest.exe` |
| Setup | `ClicklySetup.exe` | `ClicklyTestSetup.exe` |
| Install folder | `%LOCALAPPDATA%\Programs\Clickly` | `%LOCALAPPDATA%\Programs\Clickly Test` |
| Settings (D6) | `%APPDATA%\Clickly` | `%APPDATA%\Clickly Test` |
| Cache (D8) | `%LOCALAPPDATA%\Clickly` | `%LOCALAPPDATA%\Clickly Test` |
| Registry, shortcuts | `Uninstall\Clickly`, `Clickly.lnk` | `Uninstall\Clickly Test`, `Clickly Test.lnk` |

`X.Y.Z` of a test build is the latest stable release (or `.release-please-manifest.json`, if that's newer): release-please bumps the manifest only on `main`, so on `test` it lags behind. Test builds don't touch the changelog, the version files, or release-please.

**Promotion and release notes:** `test` goes to `main` through a pull request merged with a merge commit. The `main` ruleset allows only merge commits, and `release.yml` merges release-please's own pull request with `--merge` too. A squash would hand release-please one commit for a batch of changes: v1.2.0 shipped with a one-line changelog that way, and the first promotion of 1.2.1 (#18, reverted) released nothing, because its squash commit carried the `chore:` title; with a merge commit `main` keeps every commit, with the same SHAs as `test`, and release-please writes one changelog line per change. `promote-notes.yml` gives that pull request the title `chore: promote test to main for vX.Y.Z` (GitHub copies the title into the merge commit; a `chore` stays out of the changelog, where a `feat:` title would add a duplicate line) and a body listing `origin/main..test` with `build/release-notes.ps1`. After the release, `release.yml` fast-forwards `test` to `main` (or merges `main` into it, if `test` already moved on), so `main..test` is always what isn't stable yet. A test pre-release lists that same range, and `release.yml` adds a download section with the installer's SHA-256 to each stable release.

**How the channel gets into a build:** `build.ps1 -Channel test -Version 1.0.3-test.12` writes `CLICKLY_CHANNEL` and `CLICKLY_BUILD_VERSION` into the generated resource files, and `src/common/Channel.ahk` turns the channel into every name and folder above. Both the app and Setup read it, which is why it lives in `src/common/`. Run from source, the channel is always stable unless `--channel=test` is passed, because a test build's generated file stays in `build\out` and would otherwise leak into later source runs. The `.exe` file version stays the numeric one from the source; the app reports and compares the `-test.N` version.

**Settings are separate on purpose:** a test build may change `config.json` in ways the stable app doesn't understand.

**Only one runs at a time:** both register the same global hotkeys. On startup each one looks for the other's process and offers to close it (the polite way, like Setup does). When started by Windows it doesn't ask: the one already running wins and the new one exits.

**Updater** (`src/core/Updater.ahk`):
- **When:** once on startup (compiled builds only), and from "Check for updates" in Settings. No background polling. A failed startup check stays silent; a failed manual check shows an error.
- **What:** stable asks `GET /releases/latest` (which never returns pre-releases); test lists `GET /releases` and takes the newest pre-release tagged `-test.N`. A release counts only if it has both the setup and its `.sha256` attached, so one that is still uploading is skipped.
- **Install:** downloads the `.sha256` and the setup to `%TEMP%`, compares the SHA-256 (BCrypt), and runs `<setup> --silent --launch`. Setup closes the app (its `OnExit` saves the config), updates it in place, and opens it again. If the update fails, Setup shows the error and reopens the installed version.
- **Without freezing the window:** requests use WinHttp in async mode, polled by a timer every 100 ms.
- **State:** `runtime.update {status, latest, error}` in the snapshot, with status `idle`, `checking`, `upToDate`, `available`, `downloading`, `installing` or `error`. The tray shows one Windows notification per new version found.
- **Messages:** UI → core `checkUpdate`, `installUpdate`. The snapshot also has `channel`.

## Folder structure

```
clickly/
├─ src/
│  ├─ Clickly.ahk            entry point: loads config, builds the core, opens the window
│  ├─ core/
│  │  ├─ State.ahk           profile and click model, rule R1, change events
│  │  ├─ ClickEngine.ahk     single scheduler, sending, global limit
│  │  ├─ HotkeyManager.ahk   creates and removes hotkeys with HotIf, Suspend, key recording
│  │  ├─ FocusWatcher.ahk    SetWinEventHook for the foreground window
│  │  ├─ Config.ahk          load, atomic save, migration
│  │  └─ Updater.ahk         finds, downloads, verifies and runs a newer setup (D12)
│  ├─ common/                shared by the app and Setup (D11)
│  │  ├─ Channel.ahk         stable or test: names and folders of each release line (D12)
│  │  ├─ WebViewWindow.ahk   borderless Gui, WebView2, dragging, embedded WebView2Loader.dll
│  │  ├─ WebView2Check.ahk   detects and installs the WebView2 Runtime
│  │  └─ Resources.ahk       unpacks files embedded by Ahk2Exe
│  └─ app/
│     ├─ MainWindow.ahk      the app window: a resizable WebViewWindow with pin on top
│     ├─ Bridge.ahk          UI ↔ core messages
│     └─ Tray.ahk            icon, menu, click to toggle
├─ setup/                    the installer, ClicklySetup.exe (D11)
│  ├─ ClicklySetup.ahk       entry point: arguments, WebView2 check, window
│  ├─ Installer.ahk          install, update, repair, uninstall, rollback
│  └─ SetupBridge.ahk        Setup UI ↔ Installer messages
├─ ui/                       React + TypeScript (its own Node toolchain), two pages
│  ├─ index.html             app entry page: an empty shell that loads src/main.tsx
│  ├─ setup.html             Setup entry page: loads src/setup/main.tsx
│  ├─ package.json
│  ├─ tsconfig.json
│  ├─ vite.config.ts         default mode → dist/, --mode setup → dist-setup/
│  └─ src/
│     ├─ main.tsx            mounts <App /> and connects the bridge
│     ├─ setup/              the Setup UI: SetupApp, screens/, bridge/ (+ mock), hooks/useSetup.ts
│     ├─ app/
│     │  ├─ App.tsx          window layout: title bar, sidebar, active tab
│     │  ├─ TitleBar.tsx
│     │  └─ Sidebar.tsx
│     ├─ features/
│     │  ├─ master/          MasterSwitch, DisabledBanner
│     │  ├─ status/          StatusPanel
│     │  ├─ clicks/          ClickTab, ClickList, ClickRow, ClickEditor, ButtonPicker, SpeedSlider
│     │  ├─ profiles/        ProfilesTab, ProfileList, ProfileCard, LinkGameButton
│     │  ├─ hotkeys/         HotkeysTab, HotkeyChip, GlobalHotkeys, conflict check
│     │  └─ settings/        SettingsTab and its sections
│     └─ shared/
│        ├─ bridge/          client.ts, messages.ts, mockCore.ts
│        ├─ state/           store.ts, useAppState.ts
│        ├─ types/           Profile, Click, Settings, messages
│        ├─ ui/              Switch, Chip, Card, Button, Select, Keycap
│        ├─ i18n/            en.json, pt-BR.json, useT.ts
│        └─ styles/          tokens.css, global.css
├─ lib/                      pinned third-party AHK libraries (WebView2.ahk, JSON.ahk)
├─ tests/                    AHK tests: core (R1, CPS limit, config migration) and InstallerTest.ahk
├─ build/                    build script: ui builds, then Ahk2Exe for Clickly.exe and ClicklySetup.exe, plus icons
└─ docs/
   ├─ specification.md
   ├─ architecture.md
   └─ mockup/                index.html (app), installer.html (Setup)
```

### Inside a feature

Every feature follows the same shape; only its size changes. `clicks` is the largest:

```
features/clicks/
├─ index.ts                  public API: the only file other code may import from
├─ ClickTab.tsx              the tab's root component: composes parts, no logic of its own
├─ components/
│  ├─ ClickList.tsx          clicks of the profile being edited
│  ├─ ClickRow.tsx           one row: icon, name, counter, hotkey, play button
│  ├─ ClickRow.module.css
│  ├─ ClickEditor.tsx        editor for the selected click
│  ├─ ClickEditor.module.css
│  ├─ ButtonPicker.tsx       Left / Middle / Right / Double cards
│  └─ SpeedSlider.tsx        clicks per second slider plus interval in ms
├─ hooks/
│  ├─ useClicks.ts           read hook: selects this feature's data from app state
│  └─ useClickCommands.ts    command hook: sends toggleClick, updateClick, addClick, removeClick
├─ utils/
│  └─ format.ts              pure functions, e.g. cps → "100 ms"
└─ __tests__/
   ├─ ClickEditor.test.tsx
   └─ format.test.ts
```

| Part | Role | Required |
|---|---|---|
| `index.ts` | Public API. Exports the tab component and anything another feature needs. | Yes |
| `<Name>Tab.tsx` | Root component of a tab. Composes components and other features' exports. | Only for features that are tabs |
| `components/` | Visual parts. Get data through props or this feature's hooks. Styles sit next to them as `.module.css`. | Yes |
| `hooks/` | The feature's only link to the rest of the app (see below). | Yes |
| `utils/` | Pure functions with no React, easy to unit test. | Only when needed |
| `__tests__/` | Tests for the feature, run against the mock core. | Yes |

**Hooks come in two kinds:**
- **Read hooks** (`useClicks`, `useMaster`, ...) select what the feature needs from the app state:
  ```ts
  export function useClicks(profileId: string) {
    return useAppState(s => s.profiles.find(p => p.id === profileId)?.clicks ?? []);
  }
  ```
- **Command hooks** (`useClickCommands`, `useMasterCommands`, ...) send actions to the core:
  ```ts
  export function useClickCommands() {
    return {
      toggle: (clickId: string) => bridge.send({ type: 'toggleClick', clickId }),
      update: (clickId: string, patch: Partial<Click>) => bridge.send({ type: 'updateClick', clickId, patch }),
    };
  }
  ```

Components never call `bridge` or the store directly; they always go through these hooks. When a message changes, only one file changes.

**Smaller features use the same shape.** `master` has no tab, so it has no `MasterTab.tsx`; `app/TitleBar.tsx` places its components:

```
features/master/
├─ index.ts                  exports MasterSwitch and DisabledBanner
├─ components/
│  ├─ MasterSwitch.tsx       "On/Off" switch in the title bar
│  └─ DisabledBanner.tsx     "Clickly is off" banner
├─ hooks/
│  ├─ useMaster.ts           reads master.enabled and its hotkey
│  └─ useMasterCommands.ts   setMaster(on)
└─ __tests__/
```

### Where code belongs

| If the code is... | It goes in | Example |
|---|---|---|
| Used only by one feature | That feature | `ClickEditor`, `ButtonPicker`, `format.ts` |
| Owned by one feature but needed by another | The owner, exported through its `index.ts` | `HotkeyChip` lives in `hotkeys`, used by `clicks` |
| Not owned by any feature | `shared/` | `Switch`, `Card`, `Button`, the bridge |
| A type that mirrors the core's state or `config.json` | `shared/types` | `Click`, `Profile`, `Settings` |
| A type used only inside one feature | That feature | Local props or form state |

**Dependency rules:**
- `src/core/` knows nothing about `src/app/` or `ui/`. `Bridge` and `Tray` talk to the core only through `State`'s public API. That keeps the core testable without a window.
- Inside `ui/src/`, `app/` composes features, features import only `shared/` and other features' `index.ts`, and `shared/` imports nothing from features.

**About `ui/index.html`:** Vite uses it as the entry point. It holds only the page shell (`<div id="root">` and a `<script type="module" src="/src/main.tsx">`). No UI is written in it; React renders everything into `#root`. On build, Vite rewrites it into `ui/dist/index.html` pointing at the bundled, hashed JS and CSS files.

## Risks

| Risk | Mitigation |
|---|---|
| Exclusive fullscreen or protected games ignore simulated clicks | Compatibility mode and documentation. No attempt to bypass anti-cheat. |
| Games running as admin don't receive hotkeys from a non-admin app | Detect it and offer to restart as admin |
| A button stuck down in hold mode | Release the button on every exit path (`OnExit`, panic, window switch, master off) |
| The third-party WebView2 library changes or disappears | Vendor a pinned copy in `lib/`, with its license |
| A click hotkey swallows a key the game needs | Conflict warning in the UI and F-key defaults |
| Smart App Control (Windows 11) blocks unsigned executables, including `AutoHotkey64.exe` and unsigned `Clickly.exe` and `ClicklySetup.exe` | Sign both release builds (`build.ps1 -CertThumbprint`; the app is signed before Setup embeds it). Until then, document it: affected users can't run Clickly. |
| A failed or cancelled install leaves a half-installed app | Every install step has an undo action, run in reverse on failure (D11); an update keeps the old files until it succeeds |
| Uninstall deletes files the user keeps in the install folder | Uninstall deletes only Clickly's own files and removes the folder only when it's empty (D11) |

## Implementation notes

Details settled while implementing, within the decisions above:

- **Vendored libraries** (`lib/`, MIT, pinned to thqby/ahk2_lib commit `06aed7a`): `JSON.ahk`, `WebView2/WebView2.ahk` with `WebView2Loader.dll` (signed by Microsoft), and their dependencies `ComVar.ahk` and `Promise.ahk`. The license is in `lib/LICENSE.ahk2_lib`.
- **Messages** (D2): besides the listed commands, the UI sends `ready` (asks for the first snapshot), `selectClick` (the click the global hotkeys act on), `startAll`/`stopAll`, `removeProfile`, `exportProfiles`, `cancelRecord`, `pickPoint`, `window` (pin, minimize, close), and `dragWindow`. `simulateFocus` exists only in the mock core.
- **Snapshot**: `runtime` carries the active profile, the focused game, the edited click, running clicks, the hotkey being recorded and the last recording's conflict result. `stats` carries counters, also sent alone in ticks.
- **Schema** (D6): `maxTotalCps: 0` means unlimited, and `settings.warnConflicts` stores the Hotkeys tab's "Warn when the game already uses a hotkey". Schema version 0 (files without `schemaVersion`) is migrated by `Config.MigrateV0`.
- **UI files** (D8): the window serves `ui/dist` through the WebView2 virtual host `https://clickly.ui/`, since module scripts don't load from `file://`. The compiled `.exe` unpacks its embedded files to `%LOCALAPPDATA%\Clickly\app\<version>\` on first run.
- **Start with Windows** (D7) lives in `app/Tray.ahk` (`Startup` class); the shortcut passes `--startup`, which keeps the window in the tray.
- **Shared window** (D11): `src/common/WebViewWindow.ahk` holds what the app and Setup windows share; `MainWindow` extends it with the size, resizing, and pin on top. `src/common/Resources.ahk` unpacks embedded files for both.
- **Embedded resources** (D8, D11): `build.ps1` adds every file with an explicit RCDATA type (`;@Ahk2Exe-AddResource *10 ...`); without it Ahk2Exe stores `.ico` and `.html` files as icon and HTML resources, which `Resources.Extract` doesn't look for. Setup unpacks its UI to `%TEMP%\ClicklySetup\ui` on every run and the payload to `%TEMP%\ClicklySetup\payload`.
- **Variable names** (AutoHotkey is case-insensitive): a variable or parameter named `json` hides the `JSON` class, so `JSON.parse(json)` fails. Message handlers name the text `text`.
- **Mouse button icons** are a shared UI primitive (`MouseButtonIcon` in `shared/ui`), since `clicks`, `hotkeys`, and `profiles` all show them.

## Next steps

1. ~~Vendor `WebView2.ahk` and `JSON.ahk` into `lib/` after checking their licenses.~~
2. ~~Core: `State`, `Config`, `ClickEngine`, `HotkeyManager`, `FocusWatcher`, with tests in `tests/run.ahk`.~~
3. ~~React UI by feature, mock core, and UI tests.~~
4. ~~`MainWindow`, `Bridge`, `Tray`, and the build script.~~
5. ~~Run the core tests on a machine where AutoHotkey can run.~~ They run now; one failure is open: `JSON.parse` accepts a corrupt config such as `{nope`, so `Config.Load` doesn't keep it as `.bad`.
6. Run the real app (see the Smart App Control risk).
7. ~~Installer (D11): `setup/`, `ui/src/setup/`, tests, and the build.~~
8. Ahk2Exe build of both `.exe` files, a real install, update, and uninstall on a clean Windows 10 and 11, code signing, and first release.
