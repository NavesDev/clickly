; Installer tests (architecture D11). Included by tests\run.ahk, which provides Test, Eq, and True.
; Everything happens under %TEMP%\ClicklyInstallerTest and HKCU\Software\ClicklyInstallerTest.
#Requires AutoHotkey v2.0

global INSTALLER_TEST_ROOT := A_Temp "\ClicklyInstallerTest"
global INSTALLER_TEST_KEY := "HKCU\Software\ClicklyInstallerTest"

; A fresh sandbox: fake payload and setup files, and an Installer pointed at temp folders.
; Returns { installer, root, folder, payload, setup, calls } where calls logs the hooks.
MakeInstaller(hooks := {}) {
    root := INSTALLER_TEST_ROOT "\" A_TickCount "-" Random(1000, 9999)
    DirCreate(root "\src")
    payload := root "\src\Clickly.exe"
    setup := root "\src\ClicklySetup.exe"
    FileAppend("new app", payload)
    FileAppend("setup", setup)
    try RegDeleteKey(INSTALLER_TEST_KEY)
    calls := []
    h := {
        closeApp: () => calls.Push("close"),
        isAppRunning: () => false,
        webview2Ready: () => true,
        applyStartup: (exe, on) => calls.Push("startup:" (on ? "on" : "off")),
        pause: () => 0
    }
    for name, fn in hooks.OwnProps()
        h.%name% := fn
    inst := Installer({
        regKey: INSTALLER_TEST_KEY "\Uninstall\Clickly",
        defaultFolder: root "\Programs\Clickly",
        startMenuDir: root "\StartMenu",
        desktopDir: root "\Desktop",
        startupDir: root "\Startup",
        dataDir: root "\Roaming\Clickly",
        cacheDir: root "\Local\Clickly"
    }, h)
    return { installer: inst, root: root, folder: root "\Programs\Clickly", payload: payload, setup: setup, calls: calls }
}

DefaultOptions(t, extra := {}) {
    o := { folder: t.folder, startMenu: true, desktop: false, startWithWindows: "" }
    for k, v in extra.OwnProps()
        o.%k% := v
    return o
}

ReadText(path) => FileExist(path) ? FileRead(path) : "<missing>"
RegValue(name) {
    try return RegRead(INSTALLER_TEST_KEY "\Uninstall\Clickly", name)
    return "<missing>"
}
; Runs fn and returns the InstallError it throws, or "" if it doesn't throw.
Throws(fn) {
    try fn()
    catch as e
        return e
    return ""
}

Test("installer: fresh install copies files, creates shortcuts, and registers", () => (
    t := MakeInstaller(), steps := [],
    t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t), (s, p) => steps.Push(s ":" p)),
    Eq(ReadText(t.folder "\Clickly.exe"), "new app"),
    Eq(ReadText(t.folder "\ClicklySetup.exe"), "setup"),
    IsTrue(FileExist(t.root "\StartMenu\Clickly.lnk"), "start menu shortcut"),
    Eq(FileExist(t.root "\Desktop\Clickly.lnk"), "", "no desktop shortcut"),
    Eq(RegValue("DisplayVersion"), "1.0.0"),
    Eq(RegValue("InstallLocation"), t.folder),
    Eq(RegValue("UninstallString"), '"' t.folder '\ClicklySetup.exe" --uninstall'),
    Eq(RegValue("NoModify"), 1),
    Eq(steps[steps.Length], "register:100"),
    Eq(t.installer.Detect().version, "1.0.0"),
    Eq(t.calls.Length, 0, "Start with Windows left alone")
))

Test("installer: Start with Windows is applied by the app only when chosen", () => (
    t := MakeInstaller(),
    t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t, { startWithWindows: true, desktop: true })),
    Eq(t.calls.Length, 1), Eq(t.calls[1], "startup:on"),
    IsTrue(FileExist(t.root "\Desktop\Clickly.lnk"), "desktop shortcut")
))

Test("installer: an update replaces files, keeps no backups, and drops old caches", () => (
    t := MakeInstaller(),
    t.installer.Install(t.payload, "0.9.0", t.setup, DefaultOptions(t, { desktop: true })),
    DirCreate(t.root "\Local\Clickly\app\0.9.0"), DirCreate(t.root "\Local\Clickly\app\1.0.0"),
    FileDelete(t.payload), FileAppend("v1", t.payload),
    installed := t.installer.Detect(), Eq(installed.desktopShortcut, true),
    t.installer.Install(t.payload, "1.0.0", t.setup, t.installer.ReinstallOptions(installed)),
    Eq(ReadText(t.folder "\Clickly.exe"), "v1"),
    Eq(FileExist(t.folder "\Clickly.exe.old"), "", "backup removed"),
    Eq(RegValue("DisplayVersion"), "1.0.0"),
    Eq(DirExist(t.root "\Local\Clickly\app\0.9.0"), "", "old cache removed"),
    IsTrue(DirExist(t.root "\Local\Clickly\app\1.0.0"), "current cache kept"),
    IsTrue(FileExist(t.root "\Desktop\Clickly.lnk"), "desktop shortcut kept")
))

Test("installer: a running app is closed before copying", () => (
    t := MakeInstaller({ isAppRunning: () => true }),
    t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t)),
    Eq(t.calls[1], "close")
))

Test("installer: missing WebView2 stops before touching anything", () => (
    t := MakeInstaller({ webview2Ready: () => false }),
    e := Throws(() => t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t))),
    Eq(e.step, "webview2"), Eq(DirExist(t.folder), ""), Eq(RegValue("DisplayVersion"), "<missing>")
))

Test("installer: relative folders and a missing payload are rejected", () => (
    t := MakeInstaller(),
    Eq(Throws(() => t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t, { folder: "Clickly" }))).step, "files"),
    Eq(Throws(() => t.installer.Install(t.root "\nope.exe", "1.0.0", t.setup, DefaultOptions(t))).step, "files")
))

Test("installer: a failed fresh install is rolled back", () => (
    t := MakeInstaller(),
    FileAppend("not a folder", t.root "\StartMenu"),
    e := Throws(() => t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t))),
    Eq(e.step, "shortcuts"),
    Eq(DirExist(t.folder), "", "install folder removed"),
    Eq(RegValue("DisplayVersion"), "<missing>")
))

Test("installer: a failed update keeps the old version working", () => (
    t := MakeInstaller(),
    t.installer.Install(t.payload, "0.9.0", t.setup, DefaultOptions(t)),
    FileDelete(t.payload), FileAppend("v1", t.payload),
    DirDelete(t.root "\StartMenu", true), FileAppend("not a folder", t.root "\StartMenu"),
    e := Throws(() => t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t))),
    Eq(e.step, "shortcuts"),
    Eq(ReadText(t.folder "\Clickly.exe"), "new app", "old exe restored"),
    Eq(FileExist(t.folder "\Clickly.exe.old"), ""),
    Eq(RegValue("DisplayVersion"), "0.9.0")
))

Test("installer: cancelling undoes the finished steps", () => (
    t := MakeInstaller(),
    t.installer.pause := () => (InStr(FileExist(t.folder "\Clickly.exe"), "A") ? t.installer.Cancel() : 0),
    e := Throws(() => t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t))),
    Eq(e.Message, "cancelled"), Eq(e.step, "files"), Eq(DirExist(t.folder), "")
))

Test("installer: uninstall removes everything and keeps settings when asked", () => (
    t := MakeInstaller(),
    t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t, { desktop: true })),
    DirCreate(t.root "\Roaming\Clickly"), FileAppend("{}", t.root "\Roaming\Clickly\config.json"),
    DirCreate(t.root "\Local\Clickly\app\1.0.0"), DirCreate(t.root "\Startup"), FileAppend("x", t.root "\Startup\Clickly.lnk"),
    t.installer.Uninstall(true),
    Eq(DirExist(t.folder), "", "install folder removed"),
    Eq(FileExist(t.root "\StartMenu\Clickly.lnk") FileExist(t.root "\Desktop\Clickly.lnk") FileExist(t.root "\Startup\Clickly.lnk"), "", "shortcuts removed"),
    Eq(DirExist(t.root "\Local\Clickly"), "", "cache removed"),
    IsTrue(FileExist(t.root "\Roaming\Clickly\config.json"), "settings kept"),
    Eq(RegValue("DisplayVersion"), "<missing>"),
    Eq(t.installer.Detect(), "")
))

Test("installer: uninstall can remove settings, and never deletes other files", () => (
    t := MakeInstaller(),
    t.installer.Install(t.payload, "1.0.0", t.setup, DefaultOptions(t)),
    FileAppend("mine", t.folder "\notes.txt"),
    DirCreate(t.root "\Roaming\Clickly"), FileAppend("{}", t.root "\Roaming\Clickly\config.json"),
    t.installer.Uninstall(false),
    Eq(ReadText(t.folder "\notes.txt"), "mine", "user file kept"),
    Eq(FileExist(t.folder "\Clickly.exe"), ""),
    Eq(DirExist(t.root "\Roaming\Clickly"), "", "settings removed")
))

try DirDelete(INSTALLER_TEST_ROOT, true)
try RegDeleteKey(INSTALLER_TEST_KEY)
