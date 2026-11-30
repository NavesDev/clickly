; Channel: the release line this build belongs to, and the names and folders that keep the
; lines apart so both can be installed side by side (architecture D12).
;
;   stable  built from main by release-please        "Clickly"       Clickly.exe
;   test    built from the test branch on every push  "Clickly Test"  ClicklyTest.exe
;
; build\build.ps1 -Channel test writes CLICKLY_CHANNEL into the generated resources file.
; Run from source it's always stable, unless --channel=test is passed (a test build's generated
; file stays in build\out and would otherwise leak into later source runs).
#Requires AutoHotkey v2.0

class Channel {
    static override := ""          ; set by tests and by --channel=<id> from source

    static Id {
        get {
            if Channel.override != ""
                return Channel.override
            if A_IsCompiled && IsSet(CLICKLY_CHANNEL) && CLICKLY_CHANNEL = "test"
                return "test"
            return "stable"
        }
    }

    static IsTest => Channel.Id = "test"

    ; Shown to the user, and the folder name under %APPDATA%, %LOCALAPPDATA% and Programs.
    static AppName => Channel.IsTest ? "Clickly Test" : "Clickly"
    static AppExe => Channel.IsTest ? "ClicklyTest.exe" : "Clickly.exe"
    static SetupExe => Channel.IsTest ? "ClicklyTestSetup.exe" : "ClicklySetup.exe"
    static Link => Channel.AppName ".lnk"

    ; The other line's app, which uses the same global hotkeys and must not run at the same time.
    static OtherAppName => Channel.IsTest ? "Clickly" : "Clickly Test"
    static OtherAppExe => Channel.IsTest ? "Clickly.exe" : "ClicklyTest.exe"

    ; Settings and profiles. Separate per channel, so a test build can't break the stable config.
    static DataDir => EnvGet("APPDATA") "\" Channel.AppName
    ; Unpacked UI files and the WebView2 profile.
    static CacheDir => EnvGet("LOCALAPPDATA") "\" Channel.AppName
    static RegKey => "HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\" Channel.AppName

    ; Reads --channel=<id> from the command line when run from source.
    static FromArgs(args) {
        if A_IsCompiled
            return
        for a in args
            if RegExMatch(a, "i)^--channel=(stable|test)$", &m)
                Channel.override := StrLower(m[1])
    }
}
