; State: the profile and click model, rule R1, and change events (architecture D2, D4, D5).
; The core's source of truth. Bridge and Tray talk to the core only through this class.
;
; Internal values use AutoHotkey types: booleans are 1/0 and JSON null is "".
; Snapshot() and ToConfig() convert them back to JSON types.
#Requires AutoHotkey v2.0

class Model {
    static BUTTONS := ["left", "middle", "right", "double"]
    static MODES := ["toggle", "hold"]
    static THEMES := ["system", "light", "dark"]
    static LANGUAGES := ["system", "en", "pt-BR"]
    static SEND_MODES := ["input", "event"]
    static CPS_LIMITS := [0, 50, 100, 200]         ; 0 means unlimited (rule R6)
    static GAME_KEYS := ["W", "A", "S", "D", "E", "Q", "Space", "Shift"]  ; rule R4
    static GLOBAL_HOTKEYS := ["panic", "markPoint", "faster", "slower"]
    static MIN_CPS := 1
    static MAX_CPS := 100
    static MAX_NAME := 40

    static DefaultSettings() => {
        theme: "system", language: "system", sounds: false, notifyProfileSwitch: true,
        maxTotalCps: 100, sendMode: "input", startWithWindows: false, minimizeToTray: true,
        autoSwitchProfile: true, pauseOnFocusChange: true, warnConflicts: true
    }

    static DefaultGlobalHotkeys() => { panic: "~Esc", markPoint: "^F6", faster: "^Up", slower: "^Down" }

    static DefaultClick(id, name := "Click", hotkey := "") => {
        id: id, name: name, button: "left", cps: 10, hotkey: hotkey, mode: "toggle",
        jitter: true, hold: false, fixedPoint: "", stopAfter: ""
    }

    ; The built-in General profile from the specification.
    static DefaultConfig() => {
        master: { enabled: true, hotkey: "^!F6", startDisabled: false },
        settings: Model.DefaultSettings(),
        globalHotkeys: Model.DefaultGlobalHotkeys(),
        profiles: [Model.GeneralProfile([Model.DefaultClick("c1", "Click", "F6")])]
    }

    static GeneralProfile(clicks) => { id: "general", name: "General", builtin: true, enabled: true, exe: "", clicks: clicks }

    static Has(list, value) {
        for v in list
            if v == value
                return true
        return false
    }

    ; Converts parsed JSON (Maps and Arrays from JSON.parse) into a valid config object.
    ; Unknown or invalid values fall back to defaults, so a hand-edited file can't break the app.
    static NormalizeConfig(raw) {
        d := Model.DefaultConfig()
        cfg := { master: d.master, settings: d.settings, globalHotkeys: d.globalHotkeys, profiles: [] }
        if !(raw is Map)
            raw := Map()

        m := Model.Get(raw, "master", Map())
        cfg.master.enabled := Model.Bool(m, "enabled", true)
        cfg.master.hotkey := Model.Hotkey(Model.Get(m, "hotkey", "^!F6"), "^!F6")
        cfg.master.startDisabled := Model.Bool(m, "startDisabled", false)

        s := Model.Get(raw, "settings", Map())
        for key, def in d.settings.OwnProps() {
            if !(s is Map) || !s.Has(key)
                continue
            v := Model.ValidSetting(key, s[key])
            if v != "__invalid__"
                cfg.settings.%key% := v
        }

        g := Model.Get(raw, "globalHotkeys", Map())
        for key in Model.GLOBAL_HOTKEYS
            cfg.globalHotkeys.%key% := Model.Hotkey(Model.Get(g, key, d.globalHotkeys.%key%), d.globalHotkeys.%key%)

        ids := Map()
        general := ""
        for p in Model.Get(raw, "profiles", []) {
            if !(p is Map)
                continue
            profile := Model.NormalizeProfile(p, ids)
            if profile.builtin {
                if general != ""
                    continue                    ; only one General profile
                general := profile
            } else if profile.exe = "" {
                continue                        ; a game profile needs an executable
            }
            cfg.profiles.Push(profile)
        }
        if general = "" {
            general := Model.GeneralProfile([Model.DefaultClick(Model.UniqueId("c", ids), "Click", "F6")])
            cfg.profiles.InsertAt(1, general)
        } else if cfg.profiles[1] != general {
            ; General first.
            for i, p in cfg.profiles
                if p == general {
                    cfg.profiles.RemoveAt(i)
                    break
                }
            cfg.profiles.InsertAt(1, general)
        }
        return cfg
    }

    static NormalizeProfile(p, ids) {
        builtin := Model.Bool(p, "builtin", false) || Model.Get(p, "id", "") = "general"
        exe := builtin ? "" : Trim(Model.Str(p, "exe", ""))
        id := builtin ? "general" : Model.Str(p, "id", "")
        if !builtin && (id = "" || ids.Has(id) || id = "general")
            id := Model.UniqueId("p_", ids)
        ids[id] := true
        name := Model.Name(Model.Str(p, "name", ""), builtin ? "General" : RegExReplace(exe, "i)\.exe$"))
        profile := { id: id, name: name, builtin: builtin, enabled: Model.Bool(p, "enabled", true), exe: exe, clicks: [] }
        used := Map()
        for c in Model.Get(p, "clicks", []) {
            if !(c is Map)
                continue
            click := Model.NormalizeClick(c, ids)
            if click.hotkey != "" {
                if used.Has(click.hotkey)
                    click.hotkey := ""            ; rule R2: no shared hotkeys in a profile
                else
                    used[click.hotkey] := true
            }
            profile.clicks.Push(click)
        }
        return profile
    }

    static NormalizeClick(c, ids) {
        id := Model.Str(c, "id", "")
        if id = "" || ids.Has(id)
            id := Model.UniqueId("c", ids)
        ids[id] := true
        click := Model.DefaultClick(id)
        click.name := Model.Name(Model.Str(c, "name", ""), "Click")
        b := StrLower(Model.Str(c, "button", "left"))
        click.button := Model.Has(Model.BUTTONS, b) ? b : "left"
        click.cps := Model.Cps(Model.Get(c, "cps", 10))
        click.hotkey := Model.Hotkey(Model.Get(c, "hotkey", ""), "")
        mode := StrLower(Model.Str(c, "mode", "toggle"))
        click.mode := Model.Has(Model.MODES, mode) ? mode : "toggle"
        click.jitter := Model.Bool(c, "jitter", true)
        click.hold := Model.Bool(c, "hold", false)
        click.fixedPoint := Model.Point(Model.Get(c, "fixedPoint", ""))
        click.stopAfter := Model.StopAfter(Model.Get(c, "stopAfter", ""))
        return click
    }

    ; Returns the validated value, or "__invalid__".
    static ValidSetting(key, v) {
        switch key {
            case "theme": return Model.Has(Model.THEMES, v) ? v : "__invalid__"
            case "language": return Model.Has(Model.LANGUAGES, v) ? v : "__invalid__"
            case "sendMode": return Model.Has(Model.SEND_MODES, v) ? v : "__invalid__"
            case "maxTotalCps":
                return IsNumber(v) && Model.Has(Model.CPS_LIMITS, Integer(v)) ? Integer(v) : "__invalid__"
            default:
                return (v == 1 || v == 0 || v == true || v == false) ? (v ? true : false) : "__invalid__"
        }
    }

    static Get(m, key, def) => (m is Map && m.Has(key)) ? m[key] : def
    static Str(m, key, def) {
        v := Model.Get(m, key, def)
        return (IsObject(v) ? def : String(v))
    }
    static Bool(m, key, def) {
        v := Model.Get(m, key, def)
        return IsObject(v) ? def : (v ? true : false)
    }
    static Name(v, def) {
        v := Trim(String(v))
        return v = "" ? def : SubStr(v, 1, Model.MAX_NAME)
    }
    static Cps(v) {
        if !IsNumber(v)
            return 10
        return Max(Model.MIN_CPS, Min(Model.MAX_CPS, Round(v)))
    }
    static StopAfter(v) => (IsNumber(v) && Round(v) >= 1) ? Integer(Round(v)) : ""
    static Point(v) {
        if v is Map && v.Has("x") && v.Has("y") && IsNumber(v["x"]) && IsNumber(v["y"])
            return { x: Integer(Round(v["x"])), y: Integer(Round(v["y"])) }
        if IsObject(v) && !(v is Map) && v.HasOwnProp("x") && v.HasOwnProp("y")
            return { x: Integer(v.x), y: Integer(v.y) }
        return ""
    }
    static Hotkey(v, def) {
        if IsObject(v)
            return def
        v := Trim(String(v))
        ; AutoHotkey modifiers followed by a key name, nothing else.
        return (v = "" || RegExMatch(v, "^[~*$<>^!+#]*[A-Za-z0-9]+$")) ? v : def
    }
    static UniqueId(prefix, ids) {
        loop {
            id := prefix Format("{:06x}", Random(0, 0xFFFFFF))
            if !ids.Has(id) {
                ids[id] := true
                return id
            }
        }
    }

    ; The key without modifiers: "^!F6" → "F6", "~Esc" → "Esc".
    static BaseKey(hotkey) => RegExReplace(hotkey, "^[~*$<>^!+#]+")
    static HasModifiers(hotkey) => RegExMatch(hotkey, "^[~*$<>]*[\^!+#]")

    ; Rule R1 (with R3's "Switch to the game's profile"). Returns a profile or "".
    static ResolveActiveProfile(profiles, masterOn, autoSwitch, exe) {
        if !masterOn
            return ""
        if autoSwitch && exe != "" {
            for p in profiles
                if !p.builtin && p.enabled && p.exe = exe     ; "=" ignores case, like Windows paths
                    return p
        }
        for p in profiles
            if p.builtin
                return p.enabled ? p : ""
        return ""
    }
}

class State {
    static SHELL_EXES := ["explorer.exe", "ShellExperienceHost.exe", "StartMenuExperienceHost.exe",
        "SearchHost.exe", "SearchApp.exe", "LockApp.exe", "TextInputHost.exe"]

    static UPDATE_STATUSES := ["idle", "checking", "upToDate", "available", "downloading", "installing", "error"]

    __New(config, version := "1.0.0", channel := "stable") {
        this.version := version
        this.channel := channel
        ; Set by Updater (D12). latest: newest version found; error: why the last step failed.
        this.update := { status: "idle", latest: "", error: "" }
        this.master := config.master
        this.settings := config.settings
        this.globalHotkeys := config.globalHotkeys
        this.profiles := config.profiles
        if this.master.startDisabled
            this.master.enabled := false          ; rule R5: "Start disabled"
        this.focusedExe := ""
        this.lastGameExe := ""                    ; last focused window that isn't Clickly or the shell
        this.lastGamePath := ""                   ; and its executable's full path (for its icon)
        this.icons := ""                          ; GameIcons, attached by the app
        this.activeId := ""
        this.editing := { profileId: "general", clickId: "" }
        this.recording := ""
        this.lastRecord := ""
        this.picking := ""
        this.notice := ""
        this.noticeSeq := 0
        this.engine := ""
        this.hotkeys := ""
        this.listeners := []
        this.pending := ""
        this.flushFn := ObjBindMethod(this, "Flush")
        this.SetEditing("general", "")
        this.Recompute(false)
    }

    ; Services are attached after construction because they need the state themselves.
    Attach(engine, hotkeys := "", icons := "") {
        this.engine := engine
        this.hotkeys := hotkeys
        this.icons := icons
    }

    ; Saves the icon of a game profile's executable the first time it is seen (GameIcons).
    CaptureIcon(exe, path) {
        if this.icons = "" || exe = "" || path = ""
            return false
        for p in this.profiles
            if !p.builtin && p.exe = exe
                return this.icons.Capture(exe, path)
        return false
    }

    ; ── Change events ──────────────────────────────────────────────────────

    ; fn(info) is called once per batch of changes, with info.persist (config changed),
    ; info.rebind (hotkeys changed), info.settings (Map of changed setting keys),
    ; info.profileSwitch (name of the new active profile, or "").
    Subscribe(fn) => this.listeners.Push(fn)

    Changed(persist := false, rebind := false, setting := "") {
        if this.pending = ""
            this.pending := { persist: false, rebind: false, settings: Map(), profileSwitch: "" }
        this.pending.persist := this.pending.persist || persist
        this.pending.rebind := this.pending.rebind || rebind
        if setting != ""
            this.pending.settings[setting] := true
        SetTimer(this.flushFn, -1)
    }

    ; Delivers pending changes now. Called by a one-shot timer, or directly by tests.
    Flush() {
        SetTimer(this.flushFn, 0)
        info := this.pending
        this.pending := ""
        if info = ""
            return
        for fn in this.listeners
            try fn(info)
            catch as e
                OutputDebug("Clickly: listener failed: " e.Message)
    }

    ; ── Queries ────────────────────────────────────────────────────────────

    General() {
        for p in this.profiles
            if p.builtin
                return p
    }

    FindProfile(id) {
        for p in this.profiles
            if p.id == id
                return p
        return ""
    }

    ; Returns { profile, click, index } or "".
    FindClick(id) {
        for p in this.profiles
            for i, c in p.clicks
                if c.id == id
                    return { profile: p, click: c, index: i }
        return ""
    }

    ActiveProfile() => this.FindProfile(this.activeId)

    ; Profile id that rule R1 picks for a given executable. Used by the HotIf callbacks,
    ; which check the real foreground window at the moment a key is pressed (D5).
    ProfileIdForExe(exe) {
        p := Model.ResolveActiveProfile(this.profiles, this.master.enabled, this.settings.autoSwitchProfile, exe)
        return p = "" ? "" : p.id
    }

    FocusedGameProfile() {
        if this.focusedExe = ""
            return ""
        for p in this.profiles
            if !p.builtin && p.exe = this.focusedExe
                return p
        return ""
    }

    SelectedClick() {
        r := this.FindClick(this.editing.clickId)
        return r = "" ? "" : r.click
    }

    IsRunning(id := "") => this.engine != "" && (id = "" ? this.engine.running.Count > 0 : this.engine.running.Has(id))

    ; ── Commands ───────────────────────────────────────────────────────────

    SetMaster(on) {
        on := on ? true : false
        if this.master.enabled == on
            return
        this.master.enabled := on
        if !on
            this.StopAll()                        ; rule R5
        this.Feedback(on)
        this.Recompute()
        this.Changed(true)
    }

    ToggleMaster() => this.SetMaster(!this.master.enabled)

    StartClick(id) {
        r := this.FindClick(id)
        if r = "" || !this.master.enabled || this.engine = "" || this.engine.running.Has(id)
            return
        this.engine.Start(r.click)
        this.Feedback(true)
        this.Changed()
    }

    StopClick(id) {
        if this.engine = "" || !this.engine.running.Has(id)
            return
        this.engine.Stop(id)
        this.Feedback(false)
        this.Changed()
    }

    ToggleClick(id) => this.IsRunning(id) ? this.StopClick(id) : this.StartClick(id)

    StartAll(profileId) {
        p := this.FindProfile(profileId)
        if p = "" || !this.master.enabled
            return
        for c in p.clicks
            if !this.engine.running.Has(c.id)
                this.engine.Start(c)
        this.Feedback(true)
        this.Changed()
    }

    StopAll() {
        if this.engine != "" && this.engine.running.Count {
            this.engine.StopAll()
            this.Changed()
        }
    }

    ; Panic: stops every click, hotkeys stay live (R4).
    Panic() => this.StopAll()

    ; Called by the engine when a click turns itself off ("Stop after N clicks").
    OnClickFinished(id) => this.Changed()

    SelectClick(profileId, clickId) {
        this.SetEditing(profileId, clickId)
        this.Changed()
    }

    AddClick(profileId) {
        p := this.FindProfile(profileId)
        if p = ""
            return
        c := Model.DefaultClick(this.NewId("c"), "Click " (p.clicks.Length + 1))
        p.clicks.Push(c)
        this.SetEditing(p.id, c.id)
        this.Changed(true, true)
    }

    RemoveClick(id) {
        r := this.FindClick(id)
        if r = "" || r.profile.clicks.Length < 2
            return
        if this.IsRunning(id)
            this.engine.Stop(id)
        r.profile.clicks.RemoveAt(r.index)
        if this.editing.clickId == id
            this.SetEditing(r.profile.id, "")
        this.Changed(true, true)
    }

    ; patch is a Map with any of: name, button, cps, mode, jitter, hold, fixedPoint, stopAfter.
    UpdateClick(id, patch) {
        r := this.FindClick(id)
        if r = "" || !(patch is Map)
            return
        c := r.click
        restart := false
        rebind := false
        for key, v in patch {
            switch key {
                case "name":
                    c.name := Model.Name(v, c.name)
                case "button":
                    if Model.Has(Model.BUTTONS, v) && c.button != v
                        c.button := v, restart := true
                case "cps":
                    c.cps := Model.Cps(v)
                case "mode":
                    if Model.Has(Model.MODES, v) && c.mode != v
                        c.mode := v, rebind := true
                case "jitter":
                    c.jitter := v ? true : false
                case "hold":
                    if (v ? true : false) != c.hold
                        c.hold := v ? true : false, restart := true
                case "fixedPoint":
                    c.fixedPoint := Model.Point(v)
                case "stopAfter":
                    c.stopAfter := Model.StopAfter(v)
            }
        }
        if restart && this.IsRunning(id) {
            ; Changing the button or hold mode while running must release the old button first.
            this.engine.Stop(id)
            this.engine.Start(c)
        }
        this.Changed(true, rebind)
    }

    SetProfileEnabled(id, on) {
        p := this.FindProfile(id)
        if p = ""
            return
        p.enabled := on ? true : false
        if !p.enabled && this.engine != ""
            for c in p.clicks
                if this.engine.running.Has(c.id)
                    this.engine.Stop(c.id)
        this.Recompute()
        this.Changed(true, true)
    }

    ; Creates a profile for the game that was focused last (or enables it if it exists).
    LinkActiveGame() {
        exe := this.lastGameExe
        if exe = "" {
            this.SetNotice("noGameFocused")
            return this.Changed()
        }
        for p in this.profiles {
            if !p.builtin && p.exe = exe {
                p.enabled := true
                this.SetNotice("gameAlreadyLinked", p.name)
                this.Recompute()
                return this.Changed(true, true)
            }
        }
        name := Model.Name(RegExReplace(exe, "i)\.exe$"), exe)
        p := { id: this.NewId("p_"), name: name, builtin: false, enabled: true, exe: exe,
            clicks: [Model.DefaultClick(this.NewId("c"), "Click", "F6")] }
        this.profiles.Push(p)
        this.CaptureIcon(exe, this.lastGamePath)
        this.SetNotice("gameLinked", name)
        this.SetEditing(p.id, "")
        this.Recompute()
        this.Changed(true, true)
    }

    RemoveProfile(id) {
        p := this.FindProfile(id)
        if p = "" || p.builtin
            return
        for c in p.clicks
            if this.IsRunning(c.id)
                this.engine.Stop(c.id)
        for i, x in this.profiles
            if x == p {
                this.profiles.RemoveAt(i)
                break
            }
        if this.editing.profileId == id
            this.SetEditing(this.General().id, "")
        this.Recompute()
        this.Changed(true, true)
    }

    ; Writes the profiles to a file chosen by the user.
    ExportProfiles(path) {
        data := Map("schemaVersion", Config.SCHEMA_VERSION, "profiles", this.ProfilesJson(false))
        Config.WriteAtomic(path, JSON.stringify(data))
        SplitPath(path, &file)
        this.SetNotice("exported", file)
        this.Changed()
    }

    SetSetting(key, value) {
        if key = "startDisabled" {
            this.master.startDisabled := value ? true : false
            return this.Changed(true)
        }
        if !this.settings.HasOwnProp(key)
            return
        v := Model.ValidSetting(key, value)
        if v == "__invalid__" || v == this.settings.%key%
            return
        this.settings.%key% := v
        if key = "autoSwitchProfile"
            this.Recompute()
        this.Changed(true, false, key)
    }

    ; ── Hotkey recording (D4) ──────────────────────────────────────────────

    ; target is { kind: "master" } | { kind: "global", name } | { kind: "click", clickId }.
    BeginRecord(target) {
        if !State.ValidTarget(target, this)
            return
        this.recording := target
        this.lastRecord := ""
        if this.hotkeys != ""
            this.hotkeys.CaptureNext()
        this.Changed()
    }

    CancelRecord() {
        if this.recording = ""
            return
        this.recording := ""
        if this.hotkeys != ""
            this.hotkeys.CancelCapture()
        this.Changed()
    }

    ; Applies the captured key to the recording target, after checking for conflicts.
    ApplyRecord(hotkey) {
        target := this.recording
        if target = ""
            return
        this.recording := ""
        conflict := this.ConflictFor(target, hotkey)
        applied := conflict != "duplicate"
        if applied {
            switch target.kind {
                case "master": this.master.hotkey := hotkey
                case "global": this.globalHotkeys.%target.name% := (target.name = "panic" ? "~" hotkey : hotkey)
                case "click": this.FindClick(target.clickId).click.hotkey := hotkey
            }
        }
        this.lastRecord := { target: target, hotkey: hotkey, conflict: conflict, applied: applied }
        this.Changed(applied, applied)
    }

    ; "duplicate" (rejected), "gameKey" (warning), or "".
    ConflictFor(target, hotkey) {
        if target.kind = "click" {
            r := this.FindClick(target.clickId)
            if r != ""
                for c in r.profile.clicks
                    if c.id != target.clickId && c.hotkey != "" && c.hotkey = hotkey
                        return "duplicate"
        }
        if !Model.HasModifiers(hotkey) && Model.Has(Model.GAME_KEYS, StrTitle(Model.BaseKey(hotkey)))
            return "gameKey"
        return ""
    }

    static ValidTarget(t, state) {
        if !IsObject(t) || !t.HasOwnProp("kind")
            return false
        switch t.kind {
            case "master": return true
            case "global": return t.HasOwnProp("name") && Model.Has(Model.GLOBAL_HOTKEYS, t.name)
            case "click": return t.HasOwnProp("clickId") && state.FindClick(t.clickId) != ""
        }
        return false
    }

    ; ── Updates (D12) ──────────────────────────────────────────────────────

    SetUpdate(status, latest := "", error := "") {
        if !Model.Has(State.UPDATE_STATUSES, status)
            return
        this.update := { status: status, latest: latest, error: error }
        this.Changed()
    }

    ; ── Fixed point ────────────────────────────────────────────────────────

    BeginPick(clickId) {
        if this.FindClick(clickId) = ""
            return
        this.picking := clickId
        if this.hotkeys != ""
            this.hotkeys.CapturePoint()
        this.Changed()
    }

    ApplyPick(x, y) {
        r := this.FindClick(this.picking)
        this.picking := ""
        if r != ""
            r.click.fixedPoint := { x: Integer(x), y: Integer(y) }
        this.Changed(r != "")
    }

    CancelPick() {
        if this.picking = ""
            return
        this.picking := ""
        this.Changed()
    }

    ; "Set fixed point" hotkey (R4).
    SetSelectedFixedPoint(x, y) {
        c := this.SelectedClick()
        if c = ""
            return
        c.fixedPoint := { x: Integer(x), y: Integer(y) }
        this.Changed(true)
    }

    ; "Faster or slower" hotkeys (R4).
    NudgeSelectedSpeed(delta) {
        c := this.SelectedClick()
        if c = ""
            return
        cps := Model.Cps(c.cps + delta)
        if cps != c.cps {
            c.cps := cps
            this.Changed(true)
        }
    }

    ; ── Focus (D5) ─────────────────────────────────────────────────────────

    ; path: the executable's full path, used once per game to save its icon.
    SetFocusedExe(exe, own := false, path := "") {
        if !own && exe != "" && !Model.Has(State.SHELL_EXES, exe)
            this.lastGameExe := exe, this.lastGamePath := path
        newIcon := !own && this.CaptureIcon(exe, path)
        if exe = this.focusedExe
            return newIcon ? this.Changed() : ""
        this.focusedExe := exe
        this.Recompute()
        this.Changed()
    }

    ; Applies rule R1 and, if the active profile changed, rule R3.
    Recompute(notify := true) {
        p := Model.ResolveActiveProfile(this.profiles, this.master.enabled, this.settings.autoSwitchProfile, this.focusedExe)
        id := p = "" ? "" : p.id
        if id == this.activeId
            return
        this.activeId := id
        if !notify
            return
        if this.settings.pauseOnFocusChange
            this.StopAll()
        if p != "" {
            this.SetEditing(p.id, "")
            this.Changed()
            this.pending.profileSwitch := p.name
        }
    }

    ; ── Serialization ──────────────────────────────────────────────────────

    ; Full state snapshot for the UI ({type:"state"}, architecture D2).
    Snapshot() {
        running := []
        if this.engine != ""
            for id in this.engine.running
                running.Push(id)
        return Map(
            "type", "state",
            "version", this.version,
            "channel", this.channel,
            "master", this.MasterJson(),
            "settings", this.SettingsJson(),
            "globalHotkeys", this.GlobalHotkeysJson(),
            "profiles", this.ProfilesJson(true),
            "runtime", Map(
                "update", Map("status", this.update.status, "latest", State.N(this.update.latest),
                    "error", State.N(this.update.error)),
                "activeProfileId", State.N(this.activeId),
                "focusedGameProfileId", State.N((g := this.FocusedGameProfile()) = "" ? "" : g.id),
                "editing", Map("profileId", this.editing.profileId, "clickId", State.N(this.editing.clickId)),
                "running", running,
                "recording", this.recording = "" ? JSON.null : State.TargetJson(this.recording),
                "lastRecord", this.lastRecord = "" ? JSON.null : Map(
                    "target", State.TargetJson(this.lastRecord.target),
                    "hotkey", this.lastRecord.hotkey,
                    "conflict", State.N(this.lastRecord.conflict),
                    "applied", State.B(this.lastRecord.applied)),
                "picking", State.N(this.picking),
                "pinned", JSON.false,
                "notice", this.notice = "" ? JSON.null : Map("id", this.notice.id, "kind", this.notice.kind, "detail", this.notice.detail)
            ),
            "stats", this.StatsJson()
        )
    }

    ; Lightweight counters ({type:"tick"}).
    Tick() {
        m := this.StatsJson()
        m["type"] := "tick"
        return m
    }

    StatsJson() {
        counts := Map()
        total := 0, elapsed := 0
        if this.engine != "" {
            for id, n in this.engine.counts
                counts[id] := n
            total := this.engine.total
            elapsed := Integer(this.engine.ElapsedMs())
        }
        return Map("total", total, "elapsedMs", elapsed, "counts", counts)
    }

    ; config.json contents (architecture D6).
    ToConfig() => Map(
        "schemaVersion", Config.SCHEMA_VERSION,
        "master", this.MasterJson(),
        "settings", this.SettingsJson(),
        "globalHotkeys", this.GlobalHotkeysJson(),
        "profiles", this.ProfilesJson(false)
    )

    MasterJson() => Map("enabled", State.B(this.master.enabled), "hotkey", this.master.hotkey, "startDisabled", State.B(this.master.startDisabled))

    SettingsJson() {
        m := Map()
        for key, v in this.settings.OwnProps()
            m[key] := (key = "theme" || key = "language" || key = "sendMode" || key = "maxTotalCps") ? v : State.B(v)
        return m
    }

    GlobalHotkeysJson() {
        m := Map()
        for key in Model.GLOBAL_HOTKEYS
            m[key] := this.globalHotkeys.%key%
        return m
    }

    ProfilesJson(forUi) {
        list := []
        for p in this.profiles {
            clicks := []
            for c in p.clicks
                clicks.Push(Map(
                    "id", c.id, "name", c.name, "button", c.button, "cps", Integer(c.cps), "hotkey", c.hotkey,
                    "mode", c.mode, "jitter", State.B(c.jitter), "hold", State.B(c.hold),
                    "fixedPoint", c.fixedPoint = "" ? JSON.null : Map("x", c.fixedPoint.x, "y", c.fixedPoint.y),
                    "stopAfter", State.N(c.stopAfter)))
            m := Map("id", p.id, "name", p.name, "builtin", State.B(p.builtin), "enabled", State.B(p.enabled),
                "exe", State.N(p.exe), "clicks", clicks)
            if forUi
                m["icon"] := State.N(this.icons != "" ? this.icons.Url(p.exe) : "")
            list.Push(m)
        }
        return list
    }

    static TargetJson(t) {
        switch t.kind {
            case "global": return Map("kind", "global", "name", t.name)
            case "click": return Map("kind", "click", "clickId", t.clickId)
        }
        return Map("kind", "master")
    }

    static B(v) => v ? JSON.true : JSON.false
    static N(v) => v = "" ? JSON.null : v

    ; ── Helpers ────────────────────────────────────────────────────────────

    SetEditing(profileId, clickId) {
        p := this.FindProfile(profileId)
        if p = ""
            p := this.General()
        id := ""
        for c in p.clicks
            if c.id == clickId
                id := c.id
        ; No click is opened until the user picks one ("" closes the editor).
        this.editing := { profileId: p.id, clickId: id }
    }

    SetNotice(kind, detail := "") {
        this.notice := { id: ++this.noticeSeq, kind: kind, detail: detail }
    }

    NewId(prefix) {
        ids := Map()
        for p in this.profiles {
            ids[p.id] := true
            for c in p.clicks
                ids[c.id] := true
        }
        return Model.UniqueId(prefix, ids)
    }

    ; "Sound on toggle" (off by default). Sounds.Play is asynchronous, so it never delays a hotkey.
    Feedback(on) {
        if this.settings.sounds && !State.silent
            Sounds.Play(on)
    }

    static silent := false
}
