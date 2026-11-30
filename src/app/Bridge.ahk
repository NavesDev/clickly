; Bridge: UI ↔ core messages (architecture D2).
; UI → core: commands posted by window.chrome.webview.postMessage, validated here.
; checkUpdate and installUpdate go to the Updater (D12).
; Core → UI: a full state snapshot after every change, and ticks at most 10 times per second.
#Requires AutoHotkey v2.0

class Bridge {
    static TICK_MS := 100

    __New(state, window, updater := "") {
        this.state := state
        this.window := window
        this.updater := updater
        this.tickFn := ObjBindMethod(this, "SendTick")
        this.ticking := false
        window.OnMessage := ObjBindMethod(this, "OnMessage")
        window.OnCloseRequest := ObjBindMethod(this, "WindowAction", "close")
        state.Subscribe(ObjBindMethod(this, "OnChange"))
    }

    OnMessage(text) {
        try msg := JSON.parse(text)
        catch
            return
        if !(msg is Map) || !msg.Has("type")
            return
        ; Leave the WebView2 callback before doing any work.
        SetTimer(() => this.Dispatch(msg), -1)
    }

    Dispatch(msg) {
        s := this.state
        try {
            switch msg["type"] {
                case "ready": this.SendState()
                case "setMaster": s.SetMaster(Bridge.Bool(msg, "enabled"))
                case "toggleClick": s.ToggleClick(Bridge.Str(msg, "clickId"))
                case "startAll": s.StartAll(Bridge.Str(msg, "profileId"))
                case "stopAll": s.StopAll()
                case "selectClick": s.SelectClick(Bridge.Str(msg, "profileId"), Bridge.Str(msg, "clickId"))
                case "addClick": s.AddClick(Bridge.Str(msg, "profileId"))
                case "removeClick": s.RemoveClick(Bridge.Str(msg, "clickId"))
                case "updateClick": s.UpdateClick(Bridge.Str(msg, "clickId"), msg.Has("patch") ? msg["patch"] : Map())
                case "setProfileEnabled": s.SetProfileEnabled(Bridge.Str(msg, "profileId"), Bridge.Bool(msg, "enabled"))
                case "linkActiveGame": s.LinkActiveGame()
                case "removeProfile": s.RemoveProfile(Bridge.Str(msg, "profileId"))
                case "exportProfiles": this.Export()
                case "recordHotkey": s.BeginRecord(Bridge.Target(msg))
                case "cancelRecord": s.CancelRecord()
                case "pickPoint": s.BeginPick(Bridge.Str(msg, "clickId"))
                case "setSetting": s.SetSetting(Bridge.Str(msg, "key"), msg.Has("value") ? msg["value"] : "")
                case "checkUpdate": this.UpdateAction("Check")
                case "installUpdate": this.UpdateAction("Install")
                case "window": this.WindowAction(Bridge.Str(msg, "action"))
                case "dragWindow": this.window.Drag()
            }
        } catch as e {
            OutputDebug("Clickly: command " msg["type"] " failed: " e.Message)
        }
    }

    UpdateAction(method) {
        if this.updater != ""
            this.updater.%method%()
    }

    WindowAction(action, *) {
        switch action {
            case "pin":
                this.window.TogglePin()
                this.SendState()
            case "minimize":
                if this.state.settings.minimizeToTray
                    this.window.Hide()
                else
                    this.window.Minimize()
            case "close":
                if this.state.settings.minimizeToTray
                    this.window.Hide()
                else
                    ExitApp()
        }
    }

    Export() {
        path := FileSelect("S16", A_MyDocuments "\clickly-profiles.json", "Export profiles", "JSON (*.json)")
        if path = ""
            return
        if !RegExMatch(path, "i)\.json$")
            path .= ".json"
        this.state.ExportProfiles(path)
    }

    OnChange(info) {
        this.window.SetDark(this.IsDark())
        this.SendState()
        running := this.state.IsRunning()
        if running && !this.ticking
            SetTimer(this.tickFn, Bridge.TICK_MS), this.ticking := true
        else if !running && this.ticking
            SetTimer(this.tickFn, 0), this.ticking := false
    }

    ; The window's own background shows around the page, so it follows the app's theme.
    IsDark() {
        theme := this.state.settings.theme
        return theme = "system" ? WebViewWindow.SystemUsesDarkTheme() : theme = "dark"
    }

    SendState() {
        snap := this.state.Snapshot()
        snap["runtime"]["pinned"] := State.B(this.window.pinned)
        this.window.Post(JSON.stringify(snap, 0))
    }

    SendTick() => this.window.Post(JSON.stringify(this.state.Tick(), 0))

    ; ── Validation helpers: anything unexpected becomes a harmless default ──

    static Str(m, key) => (m.Has(key) && !IsObject(m[key])) ? String(m[key]) : ""
    static Bool(m, key) => m.Has(key) && !IsObject(m[key]) && m[key] ? true : false

    static Target(msg) {
        t := msg.Has("target") ? msg["target"] : ""
        if !(t is Map) || !t.Has("kind")
            return ""
        target := { kind: Bridge.Str(t, "kind") }
        if t.Has("name")
            target.name := Bridge.Str(t, "name")
        if t.Has("clickId")
            target.clickId := Bridge.Str(t, "clickId")
        return target
    }
}
