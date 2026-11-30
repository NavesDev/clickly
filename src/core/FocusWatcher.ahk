; FocusWatcher: reports foreground window changes, event-driven (architecture D5).
; Windows calls back on every EVENT_SYSTEM_FOREGROUND, so there is no polling.
#Requires AutoHotkey v2.0

class FocusWatcher {
    static EVENT_SYSTEM_FOREGROUND := 0x0003
    static WINEVENT_OUTOFCONTEXT := 0x0000

    __New(state) {
        this.state := state
        this.ownPid := DllCall("GetCurrentProcessId", "UInt")
        this.callback := CallbackCreate(ObjBindMethod(this, "OnEvent"), "F", 7)
        this.hook := DllCall("SetWinEventHook",
            "UInt", FocusWatcher.EVENT_SYSTEM_FOREGROUND, "UInt", FocusWatcher.EVENT_SYSTEM_FOREGROUND,
            "Ptr", 0, "Ptr", this.callback, "UInt", 0, "UInt", 0,
            "UInt", FocusWatcher.WINEVENT_OUTOFCONTEXT, "Ptr")
        this.Report(WinExist("A"))
    }

    OnEvent(hook, event, hwnd, idObject, idChild, thread, time) {
        this.Report(hwnd)
    }

    Report(hwnd) {
        if !hwnd
            return
        exe := "", pid := 0, path := ""
        try {
            exe := WinGetProcessName("ahk_id " hwnd)
            pid := WinGetPID("ahk_id " hwnd)
        } catch
            return                                ; the window closed meanwhile
        try path := WinGetProcessPath("ahk_id " hwnd)   ; may fail for elevated processes
        this.state.SetFocusedExe(exe, pid = this.ownPid, path)
    }

    Dispose() {
        if this.hook
            DllCall("UnhookWinEvent", "Ptr", this.hook)
        if this.callback
            CallbackFree(this.callback)
        this.hook := this.callback := 0
    }
}
