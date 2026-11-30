; Installer: installs, updates, repairs, and uninstalls Clickly for the current user (architecture D11).
; No admin rights: files under %LOCALAPPDATA%, shortcuts in the user's Start menu, registry under HKCU.
; Every location comes from the constructor, so tests run it against a temporary folder and registry key.
; Names and default locations come from the channel, so Clickly and Clickly Test install side by side (D12).
#Requires AutoHotkey v2.0

class Installer {
    static APP_EXE => Channel.AppExe
    static SETUP_EXE => Channel.SetupExe
    static LINK => Channel.Link
    static PUBLISHER := "Clickly"
    static URL := "https://github.com/NavesDev/clickly"
    static STEPS := ["webview2", "files", "shortcuts", "register"]

    ; paths (all optional): regKey, defaultFolder, startMenuDir, desktopDir, startupDir, dataDir, cacheDir.
    ; hooks (optional): closeApp(), isAppRunning(), webview2Ready(), applyStartup(appExe, enabled), pause().
    __New(paths := {}, hooks := {}) {
        lad := EnvGet("LOCALAPPDATA")
        this.regKey := Installer.Opt(paths, "regKey", Channel.RegKey)
        this.defaultFolder := Installer.Opt(paths, "defaultFolder", lad "\Programs\" Channel.AppName)
        this.startMenuDir := Installer.Opt(paths, "startMenuDir", A_Programs)
        this.desktopDir := Installer.Opt(paths, "desktopDir", A_Desktop)
        this.startupDir := Installer.Opt(paths, "startupDir", A_Startup)
        this.dataDir := Installer.Opt(paths, "dataDir", Channel.DataDir)
        this.cacheDir := Installer.Opt(paths, "cacheDir", Channel.CacheDir)
        this.closeApp := Installer.Opt(hooks, "closeApp", () => Installer.CloseRunningApp())
        this.isAppRunning := Installer.Opt(hooks, "isAppRunning", () => ProcessExist(Installer.APP_EXE) != 0)
        this.webview2Ready := Installer.Opt(hooks, "webview2Ready", () => WebView2Check.IsInstalled())
        this.applyStartup := Installer.Opt(hooks, "applyStartup", (exe, on) => Installer.RunApplyStartup(exe, on))
        this.pause := Installer.Opt(hooks, "pause", () => Sleep(120))
        this.cancelled := false
    }

    ; The installed copy, or "" when Clickly isn't installed: { version, folder, desktopShortcut }.
    Detect() {
        try {
            version := RegRead(this.regKey, "DisplayVersion")
            folder := RegRead(this.regKey, "InstallLocation")
        } catch {
            return ""
        }
        if version = "" || folder = ""
            return ""
        return { version: version, folder: folder, desktopShortcut: FileExist(this.desktopDir "\" Installer.LINK) != "" }
    }

    ; Options for an update or a repair: same folder and shortcuts as the installed copy.
    ReinstallOptions(installed) => {
        folder: installed.folder, startMenu: true, desktop: installed.desktopShortcut, startWithWindows: ""
    }

    ; payload: path of the Clickly.exe to install. version: its version.
    ; setupExe: this setup's .exe, copied next to the app to serve as the uninstaller ("" when run from source).
    ; options: { folder, startMenu, desktop, startWithWindows } where startWithWindows is true, false, or "" (leave as is).
    ; progress: fn(step, percent). Throws InstallError after undoing the finished steps.
    Install(payload, version, setupExe, options, progress := "") {
        this.cancelled := false
        folder := RTrim(options.folder, "\")
        if folder = "" || !RegExMatch(folder, "^[A-Za-z]:\\")
            throw InstallError("files", "Choose a full folder path, like C:\Users\you\Apps\Clickly.")
        if !FileExist(payload)
            throw InstallError("files", "The Clickly.exe to install is missing: " payload)
        undo := []
        step := ""
        try {
            step := "webview2"
            this.Report(progress, step, 5)
            if !this.webview2Ready.Call()
                throw Error("The Microsoft WebView2 Runtime isn't installed.")
            this.Checkpoint(progress, step, 20)

            step := "files"
            if this.isAppRunning.Call()
                this.closeApp.Call()
            this.CopyFiles(payload, setupExe, folder, undo)
            this.Checkpoint(progress, step, 55)

            step := "shortcuts"
            appExe := folder "\" Installer.APP_EXE
            this.SetLink(this.startMenuDir, appExe, folder, options.startMenu, undo)
            this.SetLink(this.desktopDir, appExe, folder, options.desktop, undo)
            this.Checkpoint(progress, step, 75)

            step := "register"
            this.Register(folder, version, setupExe, undo)
            if options.startWithWindows != ""
                this.applyStartup.Call(appExe, options.startWithWindows)
            this.RemoveOldCaches(version)
            this.Report(progress, step, 100)
        } catch as e {
            Installer.Undo(undo)
            throw e is InstallError ? e : InstallError(step, e.Message)
        }
    }

    ; Removes everything this channel put on this PC. keepSettings keeps its data folder (profiles and settings).
    ; Never deletes a folder recursively except Clickly's own cache and data folders.
    Uninstall(keepSettings, progress := "") {
        installed := this.Detect()
        folder := installed ? installed.folder : this.defaultFolder
        this.Report(progress, "files", 10)
        if this.isAppRunning.Call()
            this.closeApp.Call()
        for name in [Installer.APP_EXE, Installer.SETUP_EXE]
            if FileExist(folder "\" name)
                FileDelete(folder "\" name)
        try DirDelete(folder)              ; only when empty: the user may have picked a shared folder
        this.Report(progress, "shortcuts", 50)
        for dir in [this.startMenuDir, this.desktopDir, this.startupDir]
            try FileDelete(dir "\" Installer.LINK)
        this.Report(progress, "register", 75)
        try DirDelete(this.cacheDir, true)
        if !keepSettings
            try DirDelete(this.dataDir, true)
        try RegDeleteKey(this.regKey)
        this.Report(progress, "register", 100)
    }

    Cancel() => this.cancelled := true

    ; ── Steps ──────────────────────────────────────────────────────────────

    CopyFiles(payload, setupExe, folder, undo) {
        if !DirExist(folder) {
            DirCreate(folder)
            undo.Push(() => DirDelete(folder, true))
        }
        files := [[payload, folder "\" Installer.APP_EXE]]
        if setupExe != "" && setupExe != folder "\" Installer.SETUP_EXE
            files.Push([setupExe, folder "\" Installer.SETUP_EXE])
        for f in files {
            src := f[1], dst := f[2]
            if FileExist(dst) {
                ; Keep the old file until the end, so a failed update leaves the old version working.
                backup := dst ".old"
                FileMove(dst, backup, true)
                undo.Push(ObjBindMethod(Installer, "Restore", dst, backup))
            } else {
                undo.Push(ObjBindMethod(Installer, "DeleteIfExists", dst))
            }
            FileCopy(src, dst, true)
        }
        ; Success is decided later; backups are removed by Register when everything worked.
        this.backups := files
    }

    SetLink(dir, target, workDir, wanted, undo) {
        link := dir "\" Installer.LINK
        if !wanted {
            try FileDelete(link)
            return
        }
        existed := FileExist(link) != ""
        DirCreate(dir)
        FileCreateShortcut(target, link, workDir, "", Channel.AppName " auto clicker", target)
        if !existed
            undo.Push(ObjBindMethod(Installer, "DeleteIfExists", link))
    }

    Register(folder, version, setupExe, undo) {
        existed := false
        try existed := RegRead(this.regKey, "DisplayVersion") != ""
        if !existed
            undo.Push(() => RegDeleteKey(this.regKey))
        uninstaller := setupExe = "" ? '"' A_AhkPath '" "' A_ScriptFullPath '"' : '"' folder "\" Installer.SETUP_EXE '"'
        k := this.regKey
        RegWrite(Channel.AppName, "REG_SZ", k, "DisplayName")
        RegWrite(version, "REG_SZ", k, "DisplayVersion")
        RegWrite(Installer.PUBLISHER, "REG_SZ", k, "Publisher")
        RegWrite(folder, "REG_SZ", k, "InstallLocation")
        RegWrite(folder "\" Installer.APP_EXE ",0", "REG_SZ", k, "DisplayIcon")
        RegWrite(uninstaller " --uninstall", "REG_SZ", k, "UninstallString")
        RegWrite(uninstaller " --uninstall --silent", "REG_SZ", k, "QuietUninstallString")
        RegWrite(Installer.URL, "REG_SZ", k, "URLInfoAbout")
        RegWrite(FormatTime(, "yyyyMMdd"), "REG_SZ", k, "InstallDate")
        RegWrite(Installer.FolderSizeKB(folder), "REG_DWORD", k, "EstimatedSize")
        RegWrite(1, "REG_DWORD", k, "NoModify")
        RegWrite(1, "REG_DWORD", k, "NoRepair")
        ; From here on nothing can fail, so the old files are no longer needed.
        for f in this.backups
            try FileDelete(f[2] ".old")
    }

    ; Unpacked UI files of older versions (D8) are dead weight after an update.
    RemoveOldCaches(version) {
        loop files this.cacheDir "\app\*", "D"
            if A_LoopFileName != version
                try DirDelete(A_LoopFileFullPath, true)
    }

    ; ── Helpers ────────────────────────────────────────────────────────────

    Report(progress, step, percent) {
        if progress
            progress.Call(step, percent)
    }

    ; Reports progress, gives the UI time to paint, and stops if the user cancelled meanwhile.
    Checkpoint(progress, step, percent) {
        this.Report(progress, step, percent)
        this.pause.Call()
        if this.cancelled
            throw InstallError(step, "cancelled")
    }

    static Undo(undo) {
        loop undo.Length
            try undo[undo.Length - A_Index + 1].Call()
    }

    static Restore(dst, backup) {
        try FileDelete(dst)
        FileMove(backup, dst, true)
    }

    static DeleteIfExists(path) {
        if FileExist(path)
            FileDelete(path)
    }

    static FolderSizeKB(folder) {
        size := 0
        loop files folder "\*", "F"
            size += A_LoopFileSize
        return Round(size / 1024)
    }

    ; Closing Clickly's hidden main window makes it exit normally, so its OnExit releases
    ; held mouse buttons and saves the config. Forces it only if it doesn't exit in 5 seconds.
    static CloseRunningApp() {
        prev := DetectHiddenWindows(true)
        try WinClose("ahk_class AutoHotkey ahk_exe " Installer.APP_EXE)
        DetectHiddenWindows(prev)
        if ProcessWaitClose(Installer.APP_EXE, 5)
            ProcessClose(Installer.APP_EXE)
        ProcessWaitClose(Installer.APP_EXE, 2)
    }

    ; The app owns the Start with Windows shortcut (D7), so Setup asks it to apply the choice.
    static RunApplyStartup(appExe, enabled) {
        RunWait('"' appExe '" --set-startup=' (enabled ? "on" : "off"), , "Hide")
    }

    static Opt(o, name, default) => o.HasOwnProp(name) ? o.%name% : default
}

; A failed step, with a message for the UI. message "cancelled" means the user cancelled.
class InstallError extends Error {
    __New(step, message) {
        super.__New(message)
        this.step := step
    }
}
