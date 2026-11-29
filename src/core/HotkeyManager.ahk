; HotkeyManager: creates and removes hotkeys from state, scoped by profile (architecture D4).
;
; - Each profile's click hotkeys live under HotIf(fn), where fn applies rule R1 to the real
;   foreground window at the moment the key is pressed. So Minecraft's F6 and the General
;   profile's F6 coexist, and a hotkey never fires in the wrong window.
; - The master switch uses Suspend; the master hotkey is exempt ("S" option).
; - Panic is "~Esc", so Esc still reaches the game.
; - Recording a hotkey captures the next key combination with InputHook.
#Requires AutoHotkey v2.0

class HotkeyManager {
    static CAPTURE_TIMEOUT := 10   ; seconds
    static PICK_TIMEOUT := 15000   ; ms
    static MODIFIER_KEYS := "{LCtrl}{RCtrl}{LShift}{RShift}{LAlt}{RAlt}{LWin}{RWin}"

    __New(state) {
        this.state := state
        this.registered := []          ; { key, criterion } currently on
        this.criteria := Map()         ; profile id → HotIf callback (reused, so variants are reused)
        this.down := Map()             ; click id → key is held (ignores auto-repeat in toggle mode)
        this.ih := ""
        this.capturing := false
        this.pickFn := ObjBindMethod(this, "OnPick")
        this.pickTimeoutFn := ObjBindMethod(this, "CancelPoint", true)
        this.errors := []              ; hotkeys that failed to register (invalid key names)
        state.Subscribe(ObjBindMethod(this, "OnChange"))
        this.Rebuild()
    }

    OnChange(info) {
        if info.rebind
            this.Rebuild()
        this.ApplySuspend()
    }

    ; Master off, or recording a key: every hotkey except the master is suspended.
    ApplySuspend() {
        Suspend(this.state.master.enabled && !this.capturing ? false : true)
    }

    Rebuild() {
        for r in this.registered {
            HotkeyManager.SetCriterion(r.criterion)
            try Hotkey(r.key, "Off")
        }
        HotIf()
        this.registered := []
        this.errors := []

        s := this.state
        if !this.capturing
            this.Add(s.master.hotkey, (*) => s.ToggleMaster(), "", "S")
        this.Add(s.globalHotkeys.panic, (*) => s.Panic())
        this.Add(s.globalHotkeys.markPoint, ObjBindMethod(this, "OnMarkPoint"))
        this.Add(s.globalHotkeys.faster, (*) => s.NudgeSelectedSpeed(1))
        this.Add(s.globalHotkeys.slower, (*) => s.NudgeSelectedSpeed(-1))

        for p in s.profiles {
            if !p.enabled
                continue
            crit := this.Criterion(p.id)
            for c in p.clicks {
                if c.hotkey = ""
                    continue
                this.Add(c.hotkey, ObjBindMethod(this, "OnClickDown", c.id), crit)
                this.Add(c.hotkey " up", ObjBindMethod(this, "OnClickUp", c.id), crit)
            }
        }
        HotIf()
        this.ApplySuspend()
    }

    Add(key, callback, criterion := "", options := "") {
        if key = ""
            return
        HotkeyManager.SetCriterion(criterion)
        try {
            Hotkey(key, callback, "On " options)
            this.registered.Push({ key: key, criterion: criterion })
        } catch as e {
            this.errors.Push(key)
            OutputDebug("Clickly: can't register hotkey " key ": " e.Message)
        }
        HotIf()
    }

    static SetCriterion(criterion) {
        if IsObject(criterion)
            HotIf(criterion)
        else
            HotIf()
    }

    Criterion(profileId) {
        if !this.criteria.Has(profileId)
            this.criteria[profileId] := ObjBindMethod(this, "IsProfileLive", profileId)
        return this.criteria[profileId]
    }

    IsProfileLive(profileId, *) {
        exe := ""
        try exe := WinGetProcessName("A")
        return this.state.ProfileIdForExe(exe) == profileId
    }

    OnClickDown(id, *) {
        r := this.state.FindClick(id)
        if r = ""
            return
        if r.click.mode = "hold"
            return this.state.StartClick(id)
        if this.down.Get(id, false)               ; auto-repeat while the key is held
            return
        this.down[id] := true
        this.state.ToggleClick(id)
    }

    OnClickUp(id, *) {
        this.down[id] := false
        r := this.state.FindClick(id)
        if r != "" && r.click.mode = "hold"
            this.state.StopClick(id)
    }

    OnMarkPoint(*) {
        CoordMode("Mouse", "Screen")
        MouseGetPos(&x, &y)
        this.state.SetSelectedFixedPoint(x, y)
    }

    ; ── Recording ──────────────────────────────────────────────────────────

    CaptureNext() {
        this.CancelCapture()
        this.capturing := true
        this.Rebuild()                            ; drops the master hotkey while capturing
        ih := InputHook("L0 T" HotkeyManager.CAPTURE_TIMEOUT)
        ih.KeyOpt("{All}", "ES")                  ; any key ends it, and doesn't reach the window
        ih.KeyOpt(HotkeyManager.MODIFIER_KEYS, "-ES")
        ih.OnEnd := ObjBindMethod(this, "OnCaptureEnd")
        this.ih := ih
        ih.Start()
    }

    CancelCapture() {
        ih := this.ih
        this.ih := ""
        if ih != ""
            try ih.Stop()
        if this.capturing {
            this.capturing := false
            this.Rebuild()
        }
    }

    OnCaptureEnd(ih) {
        if ih != this.ih
            return                                ; cancelled on purpose
        this.ih := ""
        this.capturing := false
        this.Rebuild()
        if ih.EndReason = "EndKey"
            this.state.ApplyRecord(HotkeyManager.ToHotkey(ih.EndMods, ih.EndKey))
        else
            this.state.CancelRecord()
    }

    ; InputHook's EndMods ("<^>!") and EndKey ("f6") → AutoHotkey hotkey syntax ("^!F6").
    static ToHotkey(mods, key) {
        prefix := ""
        for sym in ["^", "!", "+", "#"]
            if InStr(mods, sym)
                prefix .= sym
        if StrLen(key) = 1
            key := StrUpper(key)
        else if key = "Escape"
            key := "Esc"
        else
            key := StrUpper(SubStr(key, 1, 1)) SubStr(key, 2)
        return prefix key
    }

    ; ── Picking a point on screen ──────────────────────────────────────────

    CapturePoint() {
        this.CancelPoint()
        HotIf()
        Hotkey("~*LButton", this.pickFn, "On S")
        SetTimer(this.pickTimeoutFn, -HotkeyManager.PICK_TIMEOUT)
    }

    OnPick(*) {
        CoordMode("Mouse", "Screen")
        MouseGetPos(&x, &y)
        this.CancelPoint()
        this.state.ApplyPick(x, y)
    }

    CancelPoint(timedOut := false) {
        SetTimer(this.pickTimeoutFn, 0)
        HotIf()
        try Hotkey("~*LButton", "Off")
        if timedOut
            this.state.CancelPick()
    }
}
