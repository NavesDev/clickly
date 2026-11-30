; SetupBridge: Setup UI ↔ Installer messages (architecture D11, same pattern as D2).
; UI → Setup: ready, install, update, repair, uninstall, cancel, browse, launch, window, dragWindow.
; Setup → UI: state, progress, done, error, folder.
#Requires AutoHotkey v2.0

class SetupBridge {
    ; context: { version, mode ("install" | "uninstall"), payload: fn() → path of Clickly.exe, setupExe }
    __New(installer, window, context) {
        this.installer := installer
        this.window := window
        this.ctx := context
        this.busy := false
        this.lastFolder := ""
        window.OnMessage := ObjBindMethod(this, "OnMessage")
        window.OnCloseRequest := ObjBindMethod(this, "Close")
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
        switch msg["type"] {
            case "ready": this.SendState()
            case "install": this.Run("install", SetupBridge.InstallOptions(msg, this.installer))
            case "update": this.Run("update")
            case "repair": this.Run("repair")
            case "uninstall": this.Run("uninstall", msg.Has("keepSettings") ? msg["keepSettings"] : true)
            case "cancel": this.installer.Cancel()
            case "browse": this.Browse(msg.Has("current") ? msg["current"] : "")
            case "launch": this.Launch()
            case "window":
                action := msg.Has("action") ? msg["action"] : ""
                if action = "minimize"
                    this.window.Minimize()
                else if action = "close"
                    this.Close()
            case "dragWindow": this.window.Drag()
        }
    }

    ; action: "install" | "update" | "repair" | "uninstall". arg: install options, or keepSettings.
    Run(action, arg := "") {
        if this.busy
            return
        this.busy := true
        progress := ObjBindMethod(this, "SendProgress")
        try {
            if action = "uninstall" {
                this.installer.Uninstall(arg ? true : false, progress)
            } else {
                options := action = "install" ? arg : this.installer.ReinstallOptions(this.installer.Detect())
                this.lastFolder := options.folder
                this.installer.Install(this.ctx.payload.Call(), this.ctx.version, this.ctx.setupExe, options, progress)
            }
            this.Post(Map("type", "done", "action", action))
        } catch as e {
            this.Post(Map("type", "error", "action", action,
                "step", e.HasOwnProp("step") ? e.step : "", "message", e.Message))
        }
        this.busy := false
    }

    SendState() {
        installed := this.installer.Detect()
        this.Post(Map(
            "type", "state",
            "version", this.ctx.version,
            "channel", Channel.Id,
            "mode", this.ctx.mode,
            "installed", installed ? Map("version", installed.version, "folder", installed.folder) : JSON.null,
            "appRunning", this.installer.isAppRunning.Call() ? JSON.true : JSON.false,
            "defaultFolder", this.installer.defaultFolder
        ))
    }

    SendProgress(step, percent) => this.Post(Map("type", "progress", "step", step, "percent", percent))

    Browse(current) {
        this.window.gui.Opt("+OwnDialogs")
        start := DirExist(current) ? current : EnvGet("LOCALAPPDATA") "\Programs"
        name := Channel.AppName
        dir := DirSelect("*" start, 3, "Choose where to install " name)
        if dir = ""
            return
        ; A new folder named after the app inside the chosen one, unless the user already picked it.
        if !(SubStr(dir, -(StrLen(name) + 1)) = "\" name)
            dir := RTrim(dir, "\") "\" name
        this.Post(Map("type", "folder", "path", dir))
    }

    Launch() {
        installed := this.installer.Detect()
        folder := installed ? installed.folder : this.lastFolder
        try Run('"' folder "\" Installer.APP_EXE '"', folder)
        ExitApp()
    }

    ; Closing during an install would leave a half-installed app, so it cancels instead.
    Close(*) {
        if this.busy
            this.installer.Cancel()
        else
            ExitApp()
    }

    Post(data) => this.window.Post(JSON.stringify(data, 0))

    ; Validates the install command's options; anything missing gets the default.
    static InstallOptions(msg, installer) {
        o := msg.Has("options") && msg["options"] is Map ? msg["options"] : Map()
        get := (k, d) => o.Has(k) && o[k] != "" ? o[k] : d
        folder := Trim(get("folder", installer.defaultFolder))
        folder := RegExReplace(folder, "i)%LOCALAPPDATA%", EnvGet("LOCALAPPDATA"))
        return {
            folder: folder,
            startMenu: get("startMenu", true) ? true : false,
            desktop: get("desktop", false) ? true : false,
            ; Only touch Start with Windows when the user turned it on; otherwise keep the app's setting.
            startWithWindows: get("startWithWindows", false) ? true : ""
        }
    }
}
