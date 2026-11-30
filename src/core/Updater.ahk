; Updater: finds a newer build of this channel on GitHub Releases, downloads its setup, checks
; the SHA-256, and runs it silently. The setup closes Clickly, updates it, and opens it again (D12).
;
; It runs only on startup and when the user asks in Settings: there's no background polling.
;   stable  the latest release (GET /releases/latest never returns pre-releases)
;   test    the newest pre-release tagged vX.Y.Z-test.N
; Requests are asynchronous (WinHttp polled by a timer), so the window never freezes.
#Requires AutoHotkey v2.0

class Updater {
    static API := "https://api.github.com/repos/NavesDev/clickly/releases"
    static CHECK_TIMEOUT := 20000      ; ms
    static DOWNLOAD_TIMEOUT := 300000  ; ms
    static POLL_MS := 100

    __New(state, channel) {
        this.state := state
        this.channel := channel
        this.setupName := channel = "test" ? "ClicklyTestSetup.exe" : "ClicklySetup.exe"
        this.release := ""             ; the newer release found by the last check
        this.expected := ""            ; its SHA-256
        this.busy := false
        this.quiet := false
    }

    ; quiet: the startup check. A failure (offline, GitHub down) leaves no error on screen.
    Check(quiet := false) {
        if this.busy
            return
        this.busy := true
        this.quiet := quiet
        this.state.SetUpdate("checking")
        url := this.channel = "test" ? Updater.API "?per_page=30" : Updater.API "/latest"
        Updater.Get(url, ObjBindMethod(this, "OnChecked"), Updater.CHECK_TIMEOUT, true)
    }

    OnChecked(err, req) {
        this.busy := false
        if err != ""
            return this.Fail(err)
        try {
            if req.Status = 404 && this.channel != "test"
                releases := []                ; no stable release published yet
            else if req.Status != 200
                throw Error("GitHub answered " req.Status ".")
            else {
                data := JSON.parse(req.ResponseText)
                releases := data is Array ? data : [data]
            }
            r := Updater.PickRelease(releases, this.channel, this.state.version, this.setupName)
        } catch as e {
            return this.Fail(e.Message)
        }
        this.release := r
        if r = ""
            this.state.SetUpdate("upToDate")
        else
            this.state.SetUpdate("available", r.version)
    }

    Install() {
        r := this.release
        if this.busy || r = ""
            return
        ; Run from source there's no installed copy to replace: show the release instead.
        if !A_IsCompiled {
            try Run(r.page)
            return
        }
        this.busy := true
        this.quiet := false
        this.state.SetUpdate("downloading", r.version)
        Updater.Get(r.shaUrl, ObjBindMethod(this, "OnSha"), Updater.CHECK_TIMEOUT)
    }

    OnSha(err, req) {
        if err = "" {
            try {
                if req.Status != 200
                    throw Error("GitHub answered " req.Status ".")
                this.expected := Updater.ParseSha(req.ResponseText)
            } catch as e {
                err := e.Message
            }
        }
        if err != "" {
            this.busy := false
            return this.Fail(err)
        }
        Updater.Get(this.release.setupUrl, ObjBindMethod(this, "OnDownloaded"), Updater.DOWNLOAD_TIMEOUT)
    }

    OnDownloaded(err, req) {
        this.busy := false
        if err != ""
            return this.Fail(err)
        try {
            if req.Status != 200
                throw Error("GitHub answered " req.Status ".")
            dir := A_Temp "\" Channel.AppName " update"
            DirCreate(dir)
            path := dir "\" this.setupName
            Updater.SaveBody(req, path)
            if Updater.Sha256(path) != this.expected {
                try FileDelete(path)
                throw Error("The download is damaged (SHA-256 doesn't match).")
            }
        } catch as e {
            return this.Fail(e.Message)
        }
        this.state.SetUpdate("installing", this.release.version)
        ; The setup closes this app the polite way (its OnExit saves the config), so nothing
        ; else to do here. --launch opens the new version when it's done.
        Run('"' path '" --silent --launch')
    }

    Fail(message) {
        latest := this.release = "" ? "" : this.release.version
        if this.quiet
            this.state.SetUpdate("idle")
        else
            this.state.SetUpdate("error", latest, message)
        OutputDebug("Clickly: update failed: " message)
    }

    ; ── Pure helpers (tested in tests\run.ahk) ─────────────────────────────

    ; The newest release of this channel that is newer than current and has its setup and
    ; checksum attached, or "". Returns { version, setupUrl, shaUrl, page }.
    static PickRelease(releases, channel, current, setupName) {
        best := ""
        for r in releases {
            if !(r is Map) || r.Get("draft", false)
                continue
            tag := r.Get("tag_name", "")
            isTest := InStr(tag, "-test.") > 0
            if (channel = "test") != isTest
                continue
            if channel != "test" && r.Get("prerelease", false)
                continue
            version := RegExReplace(tag, "^[vV]")
            if Updater.CompareVersions(version, current) <= 0
                continue
            if best != "" && Updater.CompareVersions(version, best.version) <= 0
                continue
            setup := "", sha := ""
            assets := r.Get("assets", [])
            for a in (assets is Array ? assets : []) {
                if !(a is Map)
                    continue
                name := a.Get("name", "")
                if name = setupName
                    setup := a.Get("browser_download_url", "")
                else if name = setupName ".sha256"
                    sha := a.Get("browser_download_url", "")
            }
            if setup = "" || sha = ""
                continue                      ; still building, or a broken release
            best := { version: version, setupUrl: setup, shaUrl: sha, page: r.Get("html_url", "") }
        }
        return best
    }

    ; Semantic version order: -1, 0 or 1. Numeric parts compare as numbers, so
    ; 1.0.3-test.10 > 1.0.3-test.9, and 1.0.3 > 1.0.3-test.10.
    static CompareVersions(a, b) {
        pa := Updater.ParseVersion(a), pb := Updater.ParseVersion(b)
        loop 3
            if pa.nums[A_Index] != pb.nums[A_Index]
                return pa.nums[A_Index] < pb.nums[A_Index] ? -1 : 1
        ; Without a pre-release part a version is newer: 1.0.3 > 1.0.3-test.1.
        if pa.pre = "" || pb.pre = ""
            return pa.pre = pb.pre ? 0 : (pa.pre = "" ? 1 : -1)
        ia := StrSplit(pa.pre, "."), ib := StrSplit(pb.pre, ".")
        loop Max(ia.Length, ib.Length) {
            if A_Index > ia.Length
                return -1
            if A_Index > ib.Length
                return 1
            x := ia[A_Index], y := ib[A_Index]
            if IsInteger(x) && IsInteger(y) {
                if Integer(x) != Integer(y)
                    return Integer(x) < Integer(y) ? -1 : 1
            } else if x !== y {
                return StrCompare(x, y, true) < 0 ? -1 : 1
            }
        }
        return 0
    }

    static ParseVersion(v) {
        v := RegExReplace(Trim(v), "^[vV]")
        v := RegExReplace(v, "\+.*$")           ; build metadata doesn't count
        parts := StrSplit(v, "-", , 2)
        nums := [0, 0, 0]
        for i, n in StrSplit(parts[1], ".")
            if i <= 3 && IsInteger(n)
                nums[i] := Integer(n)
        return { nums: nums, pre: parts.Length > 1 ? parts[2] : "" }
    }

    ; build.ps1 writes "<hash>  <file name>".
    static ParseSha(text) {
        if !RegExMatch(text, "i)\b([0-9a-f]{64})\b", &m)
            throw Error("The checksum file is invalid.")
        return StrLower(m[1])
    }

    ; ── System helpers ─────────────────────────────────────────────────────

    static Sha256(path) {
        data := FileRead(path, "RAW")
        hAlg := 0
        if DllCall("bcrypt\BCryptOpenAlgorithmProvider", "Ptr*", &hAlg, "WStr", "SHA256", "Ptr", 0, "UInt", 0, "UInt")
            throw Error("SHA-256 isn't available.")
        hash := Buffer(32)
        status := DllCall("bcrypt\BCryptHash", "Ptr", hAlg, "Ptr", 0, "UInt", 0,
            "Ptr", data, "UInt", data.Size, "Ptr", hash, "UInt", 32, "UInt")
        DllCall("bcrypt\BCryptCloseAlgorithmProvider", "Ptr", hAlg, "UInt", 0)
        if status
            throw Error("SHA-256 failed.")
        hex := ""
        loop 32
            hex .= Format("{:02x}", NumGet(hash, A_Index - 1, "UChar"))
        return hex
    }

    ; Starts a GET without blocking; calls done(err, req) when it ends, err "" on success.
    static Get(url, done, timeoutMs, api := false) {
        try {
            req := ComObject("WinHttp.WinHttpRequest.5.1")
            req.Open("GET", url, true)
            req.SetRequestHeader("User-Agent", "Clickly-Updater")
            if api
                req.SetRequestHeader("Accept", "application/vnd.github+json")
            req.Send()
        } catch as e {
            SetTimer(() => done("Can't reach GitHub: " e.Message, ""), -1)
            return
        }
        p := { req: req, done: done, start: A_TickCount, timeout: timeoutMs }
        p.fn := ObjBindMethod(Updater, "Poll", p)
        SetTimer(p.fn, Updater.POLL_MS)
    }

    static Poll(p) {
        err := "", finished := false
        try finished := p.req.WaitForResponse(0)
        catch as e
            err := "Can't reach GitHub: " e.Message
        if err = "" && !finished && A_TickCount - p.start > p.timeout {
            try p.req.Abort()
            err := "GitHub took too long to answer."
        }
        if err = "" && !finished
            return
        SetTimer(p.fn, 0)
        p.DeleteProp("fn")
        p.done.Call(err, err = "" ? p.req : "")
    }

    static SaveBody(req, path) {
        stream := ComObject("ADODB.Stream")
        stream.Type := 1                        ; binary
        stream.Open()
        stream.Write(req.ResponseBody)
        stream.SaveToFile(path, 2)              ; overwrite
        stream.Close()
    }
}
