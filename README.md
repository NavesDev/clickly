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

## Requirements
- Windows 10 or 11
- [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/) (preinstalled on Windows 11)

### For development
- [AutoHotkey v2](https://www.autohotkey.com/) for the core (`src/`)
- [Node.js](https://nodejs.org/) for the React + TypeScript UI (`ui/`)

## Disclaimer
Online games with anti-cheat may ban accounts that use automated clicks. Check the game's rules before using Clickly.

## License
[MIT](LICENSE)
