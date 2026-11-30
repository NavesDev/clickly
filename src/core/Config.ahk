; Config: loads, migrates, and atomically saves %APPDATA%\Clickly\config.json (architecture D6).
#Requires AutoHotkey v2.0

class Config {
    static SCHEMA_VERSION := 3
    static SAVE_DELAY := 300   ; ms, coalesces bursts such as dragging the speed slider

    ; %APPDATA%\Clickly, or %APPDATA%\Clickly Test for the test channel (D12).
    static DefaultPath() => Channel.DataDir "\config.json"

    ; Returns a normalized config object. A missing file gives the defaults; an unreadable
    ; file is kept as config.json.bad and replaced by the defaults.
    static Load(path) {
        if !FileExist(path)
            return Model.NormalizeConfig(Map())
        try {
            raw := JSON.parse(FileRead(path, "UTF-8"))
        } catch as e {
            OutputDebug("Clickly: config unreadable, using defaults: " e.Message)
            try FileMove(path, path ".bad", true)
            return Model.NormalizeConfig(Map())
        }
        return Model.NormalizeConfig(Config.Migrate(raw))
    }

    ; Upgrades older files step by step to SCHEMA_VERSION. Works on the parsed Maps.
    static Migrate(raw) {
        if !(raw is Map)
            return Map()
        version := raw.Has("schemaVersion") && IsNumber(raw["schemaVersion"]) ? Integer(raw["schemaVersion"]) : 0
        if version < 1
            Config.MigrateV0(raw)
        if version < 2
            Config.MigrateV1(raw)
        if version < 3
            Config.MigrateV2(raw)
        raw["schemaVersion"] := Config.SCHEMA_VERSION
        return raw
    }

    ; Version 0: pre-release files without schemaVersion. They used the mockup's labels
    ; ("standard"/"compatibility", "unlimited") and a boolean "master".
    static MigrateV0(raw) {
        if raw.Has("master") && !(raw["master"] is Map)
            raw["master"] := Map("enabled", raw["master"] ? true : false)
        if raw.Has("settings") && raw["settings"] is Map {
            s := raw["settings"]
            if s.Has("sendMode")
                s["sendMode"] := s["sendMode"] = "compatibility" ? "event" : s["sendMode"] = "standard" ? "input" : s["sendMode"]
            if s.Has("maxTotalCps") && (s["maxTotalCps"] = "unlimited" || s["maxTotalCps"] = "")
                s["maxTotalCps"] := 0
        }
        if raw.Has("profiles") && raw["profiles"] is Array
            for p in raw["profiles"]
                if p is Map && p.Has("clicks") && p["clicks"] is Array
                    for c in p["clicks"]
                        if c is Map {
                            for key in ["button", "mode"]
                                if c.Has(key) && !IsObject(c[key])
                                    c[key] := StrLower(c[key])
                        }
    }

    ; Version 1: sounds were on by default, and every saved file has "sounds": true even if the
    ; user never chose it. The cues changed and are now off by default, so turn them off once.
    static MigrateV1(raw) {
        if raw.Has("settings") && raw["settings"] is Map
            raw["settings"]["sounds"] := false
    }

    ; Version 2: speeds went up to 50 and the global limit defaulted to 50. Speeds now go up to
    ; 100, so a saved limit of 50 would halve the new maximum: raise it to the new default once.
    static MigrateV2(raw) {
        if raw.Has("settings") && raw["settings"] is Map {
            s := raw["settings"]
            if s.Has("maxTotalCps") && IsNumber(s["maxTotalCps"]) && Integer(s["maxTotalCps"]) = 50
                s["maxTotalCps"] := 100
        }
    }

    ; Writes to a .tmp file, then renames it over the target, so a power cut can't corrupt it.
    static WriteAtomic(path, text) {
        SplitPath(path, , &dir)
        if dir != "" && !DirExist(dir)
            DirCreate(dir)
        tmp := path ".tmp"
        f := FileOpen(tmp, "w", "UTF-8-RAW")
        f.Write(text)
        f.Close()
        ; MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH
        if !DllCall("MoveFileExW", "WStr", tmp, "WStr", path, "UInt", 0x9)
            throw OSError(A_LastError, -1, "Can't replace " path)
    }

    static Save(path, state) => Config.WriteAtomic(path, JSON.stringify(state.ToConfig()))
}

; Saves the config shortly after any persistent change.
class ConfigSaver {
    __New(path, state) {
        this.path := path
        this.state := state
        this.saveFn := ObjBindMethod(this, "SaveNow")
        state.Subscribe(ObjBindMethod(this, "OnChange"))
    }

    OnChange(info) {
        if info.persist
            SetTimer(this.saveFn, -Config.SAVE_DELAY)
    }

    SaveNow() {
        SetTimer(this.saveFn, 0)
        try Config.Save(this.path, this.state)
        catch as e
            OutputDebug("Clickly: can't save config: " e.Message)
    }
}
