# Clickly

A modern, open-source auto clicker for Windows, built with [AutoHotkey v2](https://github.com/AutoHotkey/AutoHotkey).

> Work in progress.

## Planned features

### Clicks
- Multiple clicks per profile, each with its own mouse button (left, middle, right, or double), speed, and hotkey. They can run at the same time, for example attacking with the left button and placing blocks with the right button in Minecraft.
- Hotkey mode: **toggle** or **hold to click**.
- Speed in clicks per second (1 to 50), with the interval shown in ms.
- Fixed point, random interval jitter, hold the button down, and stop after N clicks.
- Status panel with active clicks, total clicks, and running time.

### Profiles
- A built-in **General profile** that works in any window, with no setup needed.
- Optional per-game profiles, linked by executable (e.g. `javaw.exe`). A game's profile takes over while its window is focused, and the General profile comes back when you leave.
- Every profile can be turned on or off. A disabled game profile makes that game use the General profile.
- Automatic pause when you switch windows (Alt+Tab).

### Hotkeys
- A master **On / Off** switch (default `Ctrl+Alt+F6`). While it's off, no hotkey works and the keys stay free for the game.
- Panic key (`Esc`): stops every click.
- Keyboard shortcuts to set the fixed point and to raise or lower the speed.
- Every key can be re-recorded, with a warning when it conflicts with common game keys.

### Settings
- Light, dark, or system theme; language; sounds.
- Maximum total clicks per second (the sum of all running clicks).
- **Compatibility** send mode for games that ignore regular clicks.
- Start with Windows, start disabled, and minimize to the tray.

## Documentation
- [Specification](docs/specification.md): what Clickly does.
- [Architecture](docs/architecture.md): how it's built.
- [Interactive mockup](docs/mockup/index.html): open it in a browser.

## Download
Get `ClicklySetup.exe` from the [latest release](https://github.com/NavesDev/clickly/releases/latest).
Each release also has `ClicklySetup.exe.sha256` to check the download. What changed is in the
[changelog](CHANGELOG.md). Clickly checks for updates when it starts, and from **Settings → Updates**.

### Test builds
Every push to the `test` branch publishes **Clickly Test** as a
[pre-release](https://github.com/NavesDev/clickly/releases) (`ClicklyTestSetup.exe`). It installs next
to Clickly with its own settings, and updates from the newest test pre-release. These builds aren't
tested yet: use them to try changes before they reach a stable release. Only one of the two runs at a time.

## Requirements
- Windows 10 or 11
- [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (preinstalled on Windows 11)

### For development
- [AutoHotkey v2](https://www.autohotkey.com/) for the core (`src/`)
- [Node.js](https://nodejs.org/) for the React + TypeScript UI (`ui/`)

## Development

```powershell
cd ui
npm install
npm run dev        # UI in a browser against the mock core, http://localhost:5173
npm test           # UI tests (Vitest + React Testing Library)
npm run build      # ui/dist, loaded by the app
npm run dev:setup  # Setup UI against a simulated installer, http://localhost:5175/setup.html
                   #   ?installed=0.9.0  ?uninstall  ?running  simulate those cases
npm run build:setup  # ui/dist-setup, loaded by Setup
```

```powershell
AutoHotkey64.exe src\Clickly.ahk            # the real app, using ui\dist
AutoHotkey64.exe src\Clickly.ahk --dev      # the real core with the Vite dev server
AutoHotkey64.exe setup\ClicklySetup.ahk     # the real installer: installs build\out\Clickly.exe for your user
AutoHotkey64.exe /ErrorStdOut tests\run.ahk # core and installer tests (exit code = failures)
powershell -ExecutionPolicy Bypass -File build\build.ps1   # Clickly.exe and ClicklySetup.exe (needs Ahk2Exe)
```

The installer (`ClicklySetup.exe`) installs per user, without admin rights, and adds Clickly to
"Installed apps". See D11 in the [architecture](docs/architecture.md).

> On Windows 11 with **Smart App Control** on, Windows blocks unsigned executables, including
> `AutoHotkey64.exe` and unsigned `Clickly.exe` and `ClicklySetup.exe`. See the Risks table in the architecture.

## Releases
Releases are automated with [release-please](https://github.com/googleapis/release-please)
(`.github/workflows/release.yml`):

1. Commits to `main` follow [Conventional Commits](https://www.conventionalcommits.org/):
   `feat:` makes a minor release, `fix:` a patch, `feat!:` or a `BREAKING CHANGE:` footer a major one.
2. release-please keeps a `chore: release x.y.z` pull request open with the next version and the
   `CHANGELOG.md` entry, and bumps the version in `src/Clickly.ahk`, `setup/ClicklySetup.ahk` and
   `ui/package.json` (the lines marked `x-release-please`).
3. Merging that pull request tags the release and publishes it on GitHub. A Windows job then builds
   `ClicklySetup.exe` with `build\build.ps1` and attaches it, with its SHA-256, to the release.

To rebuild the files of an existing release, run the **Release** workflow by hand with its tag.

## Disclaimer
Online games with anti-cheat may ban accounts that use automated clicks. Check the game's rules before using Clickly.

## License
[MIT](LICENSE)
