# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Clickly is a Windows auto clicker: an **AutoHotkey v2 core** (`src/`) hosting a **React + TypeScript UI** (`ui/`) inside WebView2, plus a per-user installer (`setup/`). What it does is in [docs/specification.md](docs/specification.md); how and why it's built this way is in [docs/architecture.md](docs/architecture.md) (decisions D1–D12, referenced from code comments). Read the relevant decision before changing a subsystem.

## Branch and release workflow

- Work on a feature branch (`feat/...`, `fix/...`) or directly on `test`.
- **Getting a change tested = landing it on `test`** (push, or merge the feature branch into `test`). Every push to `test` runs `.github/workflows/test-release.yml`: UI tests, then a build of **Clickly Test** published as a GitHub pre-release `vX.Y.Z-test.N` (X.Y.Z = latest stable release) with `ClicklyTestSetup.exe` and notes listing every change not yet in a stable release. A human or agent installs that (or lets an installed Clickly Test self-update) to try the change. Clickly Test installs side by side with stable Clickly, with its own settings folder (D12).
- **Only after the fixes pass and a human approves does `test` go to `main`.** Never push or merge to `main` without that approval. `main` only takes pull requests merged with a merge commit (repository ruleset: squash and rebase are off, and `release.yml` merges release-please's own PR with `--merge`). Promotion is a PR from `test` to `main` merged with **Create a merge commit**: release-please reads every commit for the release notes, and after the release `release.yml` fast-forwards `test` to `main`. `promote-notes.yml` sets that PR's title (`chore: promote test to main for vX.Y.Z`) and fills its body with the changes (`build/release-notes.ps1`). Commit subjects are the release notes, so write them for users. Feature branches into `test` can be squashed into one Conventional Commit.
- Every push to `main` with a `feat`/`fix` commit **ships a stable release immediately**: `release.yml` runs release-please and auto-merges its release PR, tags, builds and publishes `ClicklySetup.exe`. To ship several changes as one release, gather them on `test` and merge once.
- Commits follow Conventional Commits (`feat:` minor, `fix:` patch, `feat!:`/`BREAKING CHANGE:` major), since they drive versions and `CHANGELOG.md`. Don't edit versions by hand: release-please bumps the `x-release-please` lines in `src/Clickly.ahk`, `setup/ClicklySetup.ahk` and `ui/package.json`. Test builds take their base version from `.release-please-manifest.json`.
- Code, comments, identifiers, commits and docs are in English (D9). UI strings go in `ui/src/shared/i18n/en.json` and `pt-BR.json`.

## Commands

UI (run in `ui/`):
```powershell
npm install
npm run dev            # app UI in a browser against the mock core, http://localhost:5173
npm run dev:setup      # installer UI against a simulated installer, http://localhost:5175/setup.html
                       #   query params ?installed=0.9.0  ?uninstall  ?running  simulate those cases
npm test               # Vitest + React Testing Library (what CI runs)
npx vitest run src/features/clicks/__tests__/format.test.ts   # one test file
npx vitest run -t "name of the test"                         # by test name
npm run typecheck
npm run build          # ui/dist, loaded by the app
npm run build:setup    # ui/dist-setup, loaded by Setup
```

Core, installer, build (from the repo root; needs AutoHotkey v2):
```powershell
AutoHotkey64.exe src\Clickly.ahk                 # real app, serving ui\dist
AutoHotkey64.exe src\Clickly.ahk --dev           # real core with the Vite dev server
AutoHotkey64.exe src\Clickly.ahk --channel=test  # run from source as the test channel
AutoHotkey64.exe setup\ClicklySetup.ahk          # real installer, installs build\out\Clickly.exe for the user
AutoHotkey64.exe /ErrorStdOut tests\run.ahk      # core + installer tests; exit code = number of failures
powershell -ExecutionPolicy Bypass -File build\build.ps1                                   # Clickly.exe + ClicklySetup.exe (needs Ahk2Exe)
powershell -ExecutionPolicy Bypass -File build\build.ps1 -Channel test -Version 1.1.1-test.1   # what CI does for test builds
```
AHK tests are a single script (`tests/run.ahk`, with `Test(name, fn)` / `Eq` / `IsTrue`); there is no per-test filter. CI only runs the UI tests, so run `tests\run.ahk` locally when touching `src/` or `setup/`. Windows 11 Smart App Control may block unsigned `AutoHotkey64.exe`/`.exe` builds (see Risks in the architecture doc).

## Architecture

**Core is the source of truth; the UI only renders state and sends commands.** No business rules in React.

- **Messaging (D2):** UI → core via `window.chrome.webview.postMessage({type, ...})`, received and validated by `src/app/Bridge.ahk`. Core → UI is always a **full state snapshot** `{type:"state"}` after any change, plus lightweight `{type:"tick"}` stats messages (≤10/s). Adding a command means touching the message types in `ui/src/shared/bridge/messages.ts`, the feature's command hook, `Bridge.ahk`, `State`, **and the mock core** (`ui/src/shared/bridge/mockCore.ts`) so dev mode and tests keep working.
- **Core layers (`src/core/`):** `State` (profiles, clicks, rule R1 active-profile resolution), `ClickEngine` (single ~5 ms scheduler with `timeBeginPeriod(1)` and QPC due-times, global CPS cap — D3), `HotkeyManager` (runtime `Hotkey()` scoped with `HotIf` per profile, master switch via `Suspend` — D4), `FocusWatcher` (`SetWinEventHook`, no polling — D5), `Config` (`%APPDATA%\Clickly\config.json`, atomic `.tmp`+rename writes, `schemaVersion` migrations — D6), `Updater` (async WinHttp, SHA-256 check, runs setup `--silent --launch` — D12). `src/core/` must not depend on `src/app/` or `ui/`; `Bridge` and `Tray` go through `State`'s public API so the core is testable headless.
- **`src/app/`** is the window/tray shell (`MainWindow` extends `src/common/WebViewWindow.ahk`). **`src/common/`** is shared by the app and Setup: `Channel.ahk` derives every name/folder from the build channel (stable vs test), `Resources.ahk` unpacks embedded files.
- **Hold-mode safety:** a held mouse button must be released on every exit path (OnExit, panic, window switch, master off).
- **Build (D8, D11):** `build.ps1` builds the UI, embeds `ui/dist` into `Clickly.exe` as RCDATA resources (explicit `*10` type is required), then embeds the app and `ui/dist-setup` into `ClicklySetup.exe`. The app serves UI files through the WebView2 virtual host `https://clickly.ui/`. The channel and build version are injected into generated resource files; from source the channel is stable unless `--channel=test`.
- **Installer (D11):** per-user, no admin, every install step has an undo action run in reverse on failure; uninstall removes only Clickly's own files. Logic in `setup/Installer.ahk`, UI bridge in `setup/SetupBridge.ahk`, UI in `ui/src/setup/`.

### UI structure (D10)

- Organized by feature in `ui/src/features/<name>/` (`master`, `status`, `clicks`, `profiles`, `hotkeys`, `settings`), each with `index.ts` (public API), `components/`, `hooks/`, optional `utils/`, `__tests__/`.
- Other code imports a feature **only through its `index.ts`**. `shared/` never imports from features. `app/` composes features.
- Components never call `bridge` or the store directly: **read hooks** (`useClicks`) select from `useAppState`, **command hooks** (`useClickCommands`) call `bridge.send`.
- Types mirroring core state / `config.json` live in `shared/types`. Styling is CSS Modules next to components using tokens from `shared/styles/tokens.css`. Tests run against the mock core (`src/test/renderApp.tsx`).

## Gotchas

- AutoHotkey is case-insensitive: a variable named `json` shadows the `JSON` class, so `JSON.parse(json)` breaks. Name message text `text`.
- Hotkeys are stored in AHK syntax (`^!F6`) and converted to display form (`Ctrl+Alt+F6`) only in the UI.
- Vendored libs in `lib/` (thqby/ahk2_lib, pinned) — don't modify them in place.
- Known open failure: `JSON.parse` accepts a corrupt config like `{nope`, so `Config.Load` doesn't keep it as `.bad`.
