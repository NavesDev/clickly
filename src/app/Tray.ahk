; Tray: icon, menu, click to toggle (rule R5), and the profile-switch notice.
#Requires AutoHotkey v2.0

class Tray {
    static TOAST_MS := 1600

    __New(state, window, iconOn, iconOff) {
        this.state := state
        this.window := window
        this.iconOn := iconOn
        this.iconOff := iconOff
        this.toast := ""
        this.hideToastFn := ObjBindMethod(this, "HideToast")

        name := Channel.AppName
        this.name := name
        this.notifiedUpdate := ""
        m := A_TrayMenu
        m.Delete()
        m.Add("Turn " name " on/off", (*) => state.ToggleMaster())
        m.Add("Open " name, (*) => window.Show())
        m.Add()
        m.Add("Exit", (*) => ExitApp())
        m.Default := "1&"                      ; one click on the icon flips the master switch
        m.ClickCount := 1
        A_IconTip := name

        state.Subscribe(ObjBindMethod(this, "OnChange"))
        this.Update()
    }

    OnChange(info) {
        this.Update()
        if info.profileSwitch != "" && this.state.settings.notifyProfileSwitch
            this.ShowToast(info.profileSwitch)
        ; One Windows notification per new version found (D12); the update itself is in Settings.
        u := this.state.update
        if u.status = "available" && u.latest != this.notifiedUpdate {
            this.notifiedUpdate := u.latest
            TrayTip("Version " u.latest " is available. Open Settings to update.", this.name, "Mute")
        }
    }

    ; The icon turns gray while Clickly is off.
    Update() {
        on := this.state.master.enabled
        try TraySetIcon(on ? this.iconOn : this.iconOff)
        A_IconTip := this.name " · " (on ? "On" : "Off")
        A_TrayMenu.Rename("1&", on ? "Turn " this.name " off" : "Turn " this.name " on")
        A_TrayMenu.Default := "1&"
    }

    ; Small notice in the bottom-right corner that never takes focus.
    ShowToast(profileName) {
        this.HideToast()
        g := Gui("+AlwaysOnTop -Caption +ToolWindow +E0x08000020")   ; WS_EX_NOACTIVATE | WS_EX_TRANSPARENT
        g.BackColor := "232322"
        g.MarginX := 16, g.MarginY := 10
        g.SetFont("s10 cF1F0EC", "Segoe UI")
        g.Add("Text", , this.name " · " profileName)
        g.Show("NoActivate AutoSize Hide")
        g.GetPos(, , &w, &h)
        MonitorGetWorkArea(MonitorGetPrimary(), , , &right, &bottom)
        g.Show(Format("NoActivate x{} y{}", right - w - 16, bottom - h - 16))
        this.toast := g
        SetTimer(this.hideToastFn, -Tray.TOAST_MS)
    }

    HideToast() {
        if this.toast != ""
            try this.toast.Destroy()
        this.toast := ""
    }
}

; Start with Windows: a shortcut in the user's Startup folder, no registry or admin rights (D7).
class Startup {
    static LinkPath() => A_Startup "\" Channel.Link

    static Apply(enabled) {
        link := Startup.LinkPath()
        if !enabled {
            try FileDelete(link)
            return
        }
        name := Channel.AppName
        if A_IsCompiled
            FileCreateShortcut(A_ScriptFullPath, link, A_ScriptDir, "--startup", name)
        else
            FileCreateShortcut(A_AhkPath, link, A_ScriptDir, '"' A_ScriptFullPath '" --startup'
                (Channel.IsTest ? " --channel=test" : ""), name)
    }
}
