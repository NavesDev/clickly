; ClickEngine: a single scheduler that sends every running click (architecture D3).
;
; One timer ticks every few ms with 1 ms system timer resolution, and each click tracks
; its next due time on QueryPerformanceCounter. Due times accumulate, so the average rate
; is exact even though a timer tick is coarser than the interval at 100 clicks per second.
#Requires AutoHotkey v2.0

class ClickEngine {
    static TICK_MS := 5
    static JITTER := 0.15          ; ±15% (rule R2)
    static EVENT_MOUSE_DELAY := 5  ; Compatibility mode

    __New(state) {
        this.state := state
        this.running := Map()      ; click id → { click, due, runCount }
        this.counts := Map()       ; click id → clicks sent, across runs
        this.total := 0
        this.runStartedAt := 0     ; ms, when the first click of this run started
        this.lastElapsed := 0      ; ms, kept after a run ends so the UI still shows it
        this.timerOn := false
        this.tickFn := ObjBindMethod(this, "Tick")
        ; Whether a mouse button is logically down. Tests replace it.
        this.isDown := (c) => GetKeyState(ClickEngine.KeyName(c.button))
        ; Sends the actual mouse event. Tests replace it to record calls instead.
        this.sender := ObjBindMethod(this, "SendReal")
    }

    static Now() {
        static freq := 0
        if !freq
            DllCall("QueryPerformanceFrequency", "Int64*", &freq)
        DllCall("QueryPerformanceCounter", "Int64*", &c := 0)
        return c * 1000 / freq
    }

    ; Rule R6: when the sum of running speeds exceeds the limit, every speed is scaled by the same ratio.
    static ScaleFactor(cpsList, maxTotal) {
        sum := 0
        for cps in cpsList
            sum += cps
        return (maxTotal > 0 && sum > maxTotal) ? maxTotal / sum : 1
    }

    ; Interval in ms for a click, after the global limit and jitter.
    static Interval(cps, factor := 1, jitter := false) {
        ms := 1000 / (cps * factor)
        if jitter
            ms *= 1 + Random(-ClickEngine.JITTER, ClickEngine.JITTER)
        return ms
    }

    Start(click) {
        if this.running.Has(click.id)
            return
        now := ClickEngine.Now()
        if !this.running.Count {
            this.runStartedAt := now
            this.lastElapsed := 0
        }
        ; held: the button that was pressed, so Stop releases that same one even if the click changed since.
        held := click.hold ? { id: click.id, button: click.button, fixedPoint: "" } : ""
        this.running[click.id] := { click: click, due: now, runCount: 0, held: held }
        if !this.counts.Has(click.id)
            this.counts[click.id] := 0
        if held
            this.sender.Call(click, "Down")     ; hold button: pressed until stopped
        this.SyncTimer()
    }

    Stop(id) {
        if !this.running.Has(id)
            return
        entry := this.running.Delete(id)
        if entry.held
            this.sender.Call(entry.held, "Up")   ; the button must always be released
        if !this.running.Count
            this.lastElapsed := ClickEngine.Now() - this.runStartedAt
        this.SyncTimer()
    }

    StopAll() {
        ids := []
        for id in this.running
            ids.Push(id)
        for id in ids
            this.Stop(id)
    }

    ElapsedMs() => this.running.Count ? ClickEngine.Now() - this.runStartedAt : this.lastElapsed

    ForgetCount(id) => this.counts.Has(id) && this.counts.Delete(id)

    Tick() {
        now := ClickEngine.Now()
        cpsList := []
        for id, e in this.running
            if !e.held
                cpsList.Push(e.click.cps)
        factor := ClickEngine.ScaleFactor(cpsList, this.state.settings.maxTotalCps)
        finished := []
        for id, e in this.running {
            c := e.click
            if e.held {
                ; A physical click of the same button releases it: press it again so it stays held.
                if !this.isDown.Call(e.held)
                    this.sender.Call(e.held, "Down")
                continue
            }
            if now < e.due
                continue
            this.sender.Call(c, "Click")
            e.runCount++
            this.counts[id] := this.counts.Get(id, 0) + 1
            this.total++
            interval := ClickEngine.Interval(c.cps, factor, c.jitter)
            e.due += interval
            if e.due < now                       ; fell behind (e.g. the PC stalled): don't burst
                e.due := now + interval
            if c.stopAfter != "" && e.runCount >= c.stopAfter
                finished.Push(id)
        }
        for id in finished {
            this.Stop(id)
            this.state.OnClickFinished(id)
        }
    }

    ; Runs the timer while any click is running (held buttons are checked on each tick too), and
    ; holds 1 ms timer resolution only while needed, to save battery.
    SyncTimer() {
        needed := this.running.Count > 0
        if needed && !this.timerOn {
            DllCall("winmm\timeBeginPeriod", "UInt", 1)
            SetTimer(this.tickFn, ClickEngine.TICK_MS)
            this.timerOn := true
        } else if !needed && this.timerOn {
            SetTimer(this.tickFn, 0)
            DllCall("winmm\timeEndPeriod", "UInt", 1)
            this.timerOn := false
        }
    }

    static KeyName(button) => button = "middle" ? "MButton" : button = "right" ? "RButton" : "LButton"

    ; action is "Click", "Down", or "Up".
    SendReal(c, action) {
        if this.state.settings.sendMode = "event" {
            SendMode("Event")
            SetMouseDelay(ClickEngine.EVENT_MOUSE_DELAY)
        } else {
            SendMode("Input")
        }
        CoordMode("Mouse", "Screen")
        button := c.button = "double" ? "Left" : c.button
        count := (c.button = "double" && action = "Click") ? 2 : 1
        opts := action = "Click" ? count : action
        if IsObject(c.fixedPoint)
            Click(c.fixedPoint.x, c.fixedPoint.y, button, opts)
        else
            Click(button, opts)
    }
}
