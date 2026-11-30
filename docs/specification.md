# Functional specification

This document describes **what** Clickly does. **How** it does it is in [architecture.md](architecture.md).
The visual reference is the [approved mockup](mockup/index.html); open it in a browser.

## Concepts

| Term | Meaning |
|---|---|
| **Click** | One automated action: mouse button, speed, hotkey, and options. A profile can have several. |
| **Profile** | A set of clicks. Either the General profile or a profile linked to a game. |
| **General profile** | Built-in profile that applies to any window without its own profile. It can be edited and disabled, but not removed. |
| **Game profile** | A profile linked to an executable (e.g. `javaw.exe`). Optional. |
| **Active profile** | The profile whose hotkeys are live right now. |
| **Master switch** | Turns all of Clickly on or off. While it's off, no click hotkey works. |

## Rules

### R1. Which profile is active

Evaluated every time the foreground window changes:

1. If the master switch is **off**, no profile is active.
2. If the foreground window belongs to a game whose profile is **enabled**, that profile is active.
3. Otherwise, if the General profile is **enabled**, it's active.
4. Otherwise, no profile is active.

A disabled game profile is never used, so that game falls through to rule 3.

### R2. Clicks

- Each click has:
  - a name;
  - a mouse button: `Left`, `Middle`, `Right`, or `Double` (two left clicks);
  - a speed from 1 to 100 clicks per second;
  - a hotkey;
  - a hotkey mode;
  - the options below.
- The **hotkey mode** is one of:
  - **Toggle**: pressing the hotkey switches the click on or off.
  - **Hold**: the click runs while the key is held down.
- **Per-click options:**
  - **Fixed point**: always clicks at the saved X and Y coordinates instead of at the cursor.
  - **Random jitter**: each interval varies by up to ±15% around the configured value.
  - **Hold button**: keeps the mouse button pressed instead of clicking repeatedly.
  - **Stop after N clicks**: turns itself off after N clicks.
- Several clicks can run at the same time, including clicks on different buttons.
- Only the hotkeys of the **active profile** work.
- Two clicks in the same profile can't share a hotkey. The UI prevents it.

### R3. Window switching

- With "Pause on window switch" on (default): whenever the active profile changes, every running click stops.
- With "Switch to the game's profile" off: rule R1 ignores game profiles and always uses the General profile.

### R4. Global hotkeys

| Action | Default | Behavior |
|---|---|---|
| Turn Clickly on or off | `Ctrl+Alt+F6` | Flips the master switch. **Works even while Clickly is off.** |
| Panic | `Esc` | Stops every click. Hotkeys stay live. The key still reaches the game. |
| Set fixed point | `Ctrl+F6` | Saves the current mouse position to the selected click. |
| Faster or slower | `Ctrl+↑` / `Ctrl+↓` | ±1 click per second on the selected click. |

- Global hotkeys work in any window.
- Every hotkey can be re-recorded.
- If the chosen key is a common game key, the UI warns about the conflict. The initial list is `W A S D E Q Space Shift`.

### R5. Master switch

- Always visible in the title bar, on every tab.
- When it's turned off:
  - every click stops;
  - no click hotkey works, and the keys go back to doing what they normally do in the game;
  - a warning banner appears in the window;
  - the tray icon turns gray.
- It can also be flipped by clicking the tray icon.
- With "Start disabled" on, the app opens with the switch off.

### R6. Safety

- The **clicks-per-second limit** applies to the **sum** of all running clicks. It can be 50, 100 (default), 200, or unlimited. If the sum exceeds the limit, every speed is scaled down by the same ratio.

## Screens

| Tab | Contents |
|---|---|
| **Click** | Status panel with start/stop all, the active profile, and stats (active, clicks, time); the profile's click list; editor for the selected click. **Only this tab has the start panel.** |
| **Profiles** | Profile list (General first, with a "Default" badge), each with an on/off switch; "Link open game" button; export; auto-activation options. |
| **Hotkeys** | Each profile's click hotkeys and the global hotkeys, all re-recordable. |
| **Settings** | Theme, language, sounds, profile-switch notice, clicks-per-second limit, send mode, start with Windows, start disabled, minimize to tray, version. |

The title bar holds the name, the version, the master switch, and the pin-on-top, minimize, and close buttons.

## Settings and defaults

| Setting | Default |
|---|---|
| Theme | Follow Windows |
| Language | Follow Windows (English or Portuguese) |
| Sound on toggle | On |
| Profile-switch notice | On |
| Clicks-per-second limit | 100 |
| Send mode | Standard (Compatibility for games that ignore clicks) |
| Start with Windows | Off |
| Start disabled | Off |
| Minimize to tray | On |
| Switch to the game's profile | On |
| Pause on window switch | On |

Built-in General profile: one click named "Click", left button, 10 clicks per second, hotkey `F6`, toggle mode, random jitter on.

## Out of scope

- Keyboard automation (key repeat, sequences, macros). Dropped during mockup review.
- A hotkey to show or hide the window.
- Any attempt to bypass anti-cheat.
