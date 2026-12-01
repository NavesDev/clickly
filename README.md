<div align="center">

<img src="docs/images/logo.svg" width="96" height="96" alt="Clickly logo">

# Clickly

**A modern, open-source auto clicker for Windows.**<br>
Several clicks at once, per-game profiles, and hotkeys that get out of the way when you don't need them.

[![License: MIT](https://img.shields.io/badge/license-MIT-2f6fd6)](LICENSE)
![Windows 10 and 11](https://img.shields.io/badge/Windows-10%20%7C%2011-2f6fd6)
![AutoHotkey v2](https://img.shields.io/badge/AutoHotkey-v2-2f6fd6)

[**Download**](https://github.com/NavesDev/clickly/releases/latest) ·
[Website](https://navesdev.github.io/clickly/) ·
[Features](#features) ·
[How it works](#how-profiles-work) ·
[Development](#development) ·
[Changelog](CHANGELOG.md)

<br>

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/images/click-light.png">
  <img src="docs/images/click-dark.png" width="720" alt="Clickly's Click tab: two clicks running in the Minecraft profile, with live counters and the click editor open">
</picture>

</div>

## Features

### Clicks
- **Several clicks per profile, running at the same time.** Each has its own mouse button (left, middle, right, or double), speed, and hotkey. For example, attack with the left button and place blocks with the right button in Minecraft.
- **Speed from 1 to 100 clicks per second**, with the interval shown in ms.
- **Two hotkey modes:** press to turn on and off (**toggle**), or click only **while the key is held**.
- **Per-click options:** click at a **fixed point** instead of at the cursor, **random jitter** (±15% on each interval), **hold the button down** instead of clicking, and **stop after N clicks**.
- **Status panel** with start/stop all, the active profile, and live counters: clicks running, total clicks, and time.
- **Accurate timing:** a single scheduler with 1 ms timer resolution, so 100 clicks per second really means 100.

### Profiles
- A built-in **General profile** that works in any window, with no setup.
- **Per-game profiles**, linked to the game's executable (e.g. `javaw.exe`) with one click on **Link open game**. Each profile shows the game's real icon, taken from its `.exe`.
- The game's profile **takes over while its window is focused**, and the General profile comes back when you leave. An optional notice shows which profile is now in use.
- Every profile can be turned on or off. A disabled game profile makes that game fall back to the General profile.
- **Pause on window switch:** Alt+Tab stops every running click.
- Export your profiles to a file.

<p align="center">
  <img src="docs/images/profiles.png" width="49%" alt="Profiles tab: General, Minecraft (in use), Cookie Clicker and Roblox (off)">
  <img src="docs/images/hotkeys.png" width="49%" alt="Hotkeys tab: click hotkeys for the Minecraft profile and the global hotkeys">
</p>

### Hotkeys
| Action | Default | What it does |
|---|---|---|
| Turn Clickly on or off | `Ctrl+Alt+F6` | The **master switch**. While Clickly is off, no click hotkey works and the keys go back to the game. Works even while off. |
| Panic | `Esc` | Stops every click. The key still reaches the game, so it still opens the pause menu. |
| Set fixed point | `Ctrl+F6` | Saves the mouse position to the selected click. |
| Faster / slower | `Ctrl+↑` / `Ctrl+↓` | ±1 click per second on the selected click. |

Every hotkey can be re-recorded. Clickly warns you when a key is one games commonly use (`W A S D E Q Space Shift`), and two clicks in the same profile can't share a hotkey.

<p align="center">
  <img src="docs/images/off.png" width="49%" alt="Clickly turned off: a banner says no hotkey works and the keys are free for the game">
  <img src="docs/images/settings.png" width="49%" alt="Settings tab: appearance, safety and system settings">
</p>

### Settings
- **Light, dark, or follow Windows** theme; **English or Portuguese** (follows Windows by default); sound on toggle.
- **Clicks-per-second limit** for the sum of all running clicks: 50, 100 (default), 200, or unlimited. Above the limit, every speed is scaled down by the same ratio.
- **Compatibility send mode** for games that ignore regular clicks.
- **Start with Windows**, **start disabled**, and **minimize to the tray**. The tray icon turns gray while Clickly is off, and its menu turns Clickly on or off.
- **Updates:** Clickly checks for a new version when it starts, and from **Settings → Updates**. Updates are verified with SHA-256 before they are installed.

## Download and install

1. Download **`ClicklySetup.exe`** from the [latest release](https://github.com/NavesDev/clickly/releases/latest).
2. Run it and click **Install**. It installs **for your user only, with no admin rights**, and adds Clickly to *Installed apps*, so you can repair or uninstall it from there.

<p align="center">
  <img src="docs/images/setup-welcome.png" width="480" alt="Clickly Setup welcome screen">
</p>

Each release also has `ClicklySetup.exe.sha256` to check the download:
```powershell
(Get-FileHash .\ClicklySetup.exe -Algorithm SHA256).Hash
```

**Requirements:** Windows 10 or 11 and the [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (preinstalled on Windows 11; Setup tells you if it's missing). You don't need AutoHotkey.

> [!WARNING]
> On Windows 11 with **Smart App Control** on, Windows blocks unsigned executables, including `ClicklySetup.exe` and `Clickly.exe`, until the builds are code-signed.

### Test builds
Every change that lands on the `test` branch is published as **Clickly Test**, a [pre-release](https://github.com/NavesDev/clickly/releases) with `ClicklyTestSetup.exe`. It installs next to Clickly with its own settings, and updates from the newest test pre-release. Test builds haven't been approved yet: use them to try changes before they reach a stable release. Only one of the two runs at a time, since both use the same hotkeys.

## How profiles work

When the focused window changes, Clickly picks the active profile:

1. If the master switch is **off**, no profile is active, and every key is free for the game.
2. If the window belongs to a game whose profile is **on**, that profile is active.
3. Otherwise, the **General profile** is active, if it's on.

Only the active profile's hotkeys work, so the same key (say `F6`) can do different things in different games.

## Development

Clickly is an **AutoHotkey v2** core that hosts a **React + TypeScript** UI in WebView2. The core owns all the state and the rules; the UI only renders state snapshots and sends commands.

```
src/        AutoHotkey core: state, click engine, hotkeys, focus watcher, config, updater; window and tray
setup/      the installer (ClicklySetup.exe)
ui/         React + TypeScript + Vite: the app UI (index.html) and the Setup UI (setup.html)
tests/      core and installer tests
site/       the website, published on GitHub Pages
build/      build script, icons, sounds
docs/       specification, architecture, mockups
```

You need [AutoHotkey v2](https://www.autohotkey.com/) for the core and [Node.js](https://nodejs.org/) for the UI.

### UI
The UI runs in a regular browser against a **mock core**, with no AutoHotkey needed. A bar at the top simulates which window is focused.
```powershell
cd ui
npm install
npm run dev          # app UI, http://localhost:5173
npm run dev:setup    # Setup UI, http://localhost:5175/setup.html  (?installed=0.9.0, ?uninstall, ?running)
npm test             # Vitest + React Testing Library
npm run build        # ui/dist, loaded by the app
npm run build:setup  # ui/dist-setup, loaded by Setup
```

### Core, installer and build
```powershell
AutoHotkey64.exe src\Clickly.ahk                 # the real app, using ui\dist
AutoHotkey64.exe src\Clickly.ahk --dev           # the real core with the Vite dev server
AutoHotkey64.exe setup\ClicklySetup.ahk          # the real installer: installs build\out\Clickly.exe for your user
AutoHotkey64.exe /ErrorStdOut tests\run.ahk      # core and installer tests (exit code = failures)
powershell -ExecutionPolicy Bypass -File build\build.ps1   # Clickly.exe and ClicklySetup.exe (needs Ahk2Exe)
```

### Website
The [website](https://navesdev.github.io/clickly/) is static HTML, CSS and JavaScript in `site/`, with no build step. Every push to `main` that changes it (or the screenshots in `docs/images`) publishes it to GitHub Pages. It isn't part of the app, so it doesn't build test releases or count toward versions.
```powershell
python site/serve.py   # http://localhost:5180, screenshots served from docs/images
```

### Contributing and releases
1. Work on a feature branch or directly on `test`.
2. Push or merge into **`test`**. That publishes a Clickly Test pre-release, so the change can be installed and tried.
3. Once the fixes pass and the change is approved, open a pull request from `test` to **`main`** and merge it with **Create a merge commit**, the only merge method `main` allows, so `main` keeps every commit. A workflow fills the pull request with the changes it brings, and release-please turns each commit into a line of the release notes. After the release, `test` is brought up to date with `main` automatically.

Commits follow [Conventional Commits](https://www.conventionalcommits.org/) (`feat:` → minor, `fix:` → patch, `feat!:` → major). Commit subjects are what users read in the release notes, so write them for users. Every push to `main` with a `feat` or `fix` becomes a release on its own: [release-please](https://github.com/googleapis/release-please) bumps the version and the [changelog](CHANGELOG.md), tags it, and a Windows job builds `ClicklySetup.exe` and attaches it to the release with its SHA-256. To rebuild an existing release, run the **Release** workflow by hand with its tag.

Code, comments and docs are in English. UI text lives in `ui/src/shared/i18n/` (`en.json`, `pt-BR.json`).

### Documentation
- [Specification](docs/specification.md): what Clickly does, rule by rule.
- [Architecture](docs/architecture.md): how it's built, and why (decisions D1–D12).
- [Interactive mockup](docs/mockup/index.html): open it in a browser.

## Disclaimer
Online games with anti-cheat may ban accounts that use automated clicks. Clickly makes no attempt to bypass anti-cheat. Check the game's rules before using it.

## License
[MIT](LICENSE). Vendored libraries in `lib/` come from [thqby/ahk2_lib](https://github.com/thqby/ahk2_lib), also MIT.
