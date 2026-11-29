# Architecture

> **Status: accepted** (2026-11-29). D1, D6, and D8 were confirmed after review.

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
    "notifyProfileSwitch": true, "maxTotalCps": 50, "sendMode": "input",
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

### D8. Ship as a compiled .exe

- `npm run build` in `ui/` compiles the React app into `ui/dist/`. **Ahk2Exe** then produces a single `Clickly.exe` with `ui/dist/` embedded as resources, served to WebView2 from memory or a temp folder.
- End users **don't need to install AutoHotkey**.
- If the WebView2 Runtime is missing (rare, only on some Windows 10 machines), the app shows a message with Microsoft's official download link.
- Releases are published on GitHub with the `.exe` and its SHA-256 hash.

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
│  │  └─ Config.ahk          load, atomic save, migration
│  └─ app/
│     ├─ MainWindow.ahk      borderless Gui, WebView2, dragging, pin on top
│     ├─ Bridge.ahk          UI ↔ core messages
│     └─ Tray.ahk            icon, menu, click to toggle
├─ ui/                       React + TypeScript app (its own Node toolchain)
│  ├─ index.html             Vite entry page: an empty shell that loads src/main.tsx
│  ├─ package.json
│  ├─ tsconfig.json
│  ├─ vite.config.ts
│  └─ src/
│     ├─ main.tsx            mounts <App /> and connects the bridge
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
├─ tests/                    AHK core tests (R1, CPS limit, config migration)
├─ build/                    build script: ui build, then Ahk2Exe, plus icons
└─ docs/
   ├─ specification.md
   ├─ architecture.md
   └─ mockup/index.html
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

## Next steps

1. Vendor `WebView2.ahk` and `JSON.ahk` into `lib/` after checking their licenses.
2. Proof of concept: a WebView2 window showing the mockup and exchanging one message with AHK.
3. Core: `State` + `Config` + tests for rule R1.
4. `ClickEngine` + `HotkeyManager` + `FocusWatcher`.
5. Wire the real UI to the core and add the tray.
6. Ahk2Exe build and first release.
