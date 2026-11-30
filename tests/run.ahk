; Core tests: rule R1, the clicks-per-second limit, config migration, the state model, and the installer.
; Run: AutoHotkey64.exe /ErrorStdOut tests\run.ahk   (exit code = number of failures)
#Requires AutoHotkey v2.0
#NoTrayIcon
#Include ..\lib\JSON.ahk
#Include ..\src\core\State.ahk
#Include ..\src\core\ClickEngine.ahk
#Include ..\src\core\Config.ahk
#Include ..\src\core\Updater.ahk
#Include ..\src\core\Sounds.ahk
#Include ..\src\core\GameIcons.ahk
#Include ..\src\common\Channel.ahk
#Include ..\src\common\WebView2Check.ahk
#Include ..\setup\Installer.ahk

State.silent := true
global passed := 0, failed := 0, current := ""

Test(name, fn) {
    global current := name
    try fn()
    catch as e
        Fail("threw " Type(e) ": " e.Message " (line " e.Line ")")
}
Eq(actual, expected, what := "") {
    global passed, failed
    if actual == expected
        passed++
    else
        Fail((what ? what ": " : "") "expected [" String(expected) "] got [" String(actual) "]")
}
IsTrue(v, what := "") => Eq(v ? 1 : 0, 1, what)
Fail(msg) {
    global failed, current
    failed++
    FileAppend("FAIL " current ": " msg "`n", "*")
}

; A state with General, Minecraft (enabled), and Roblox (disabled), plus a fake engine sender.
MakeState(text := "") {
    if text = ""
        text := '
        (
        {"schemaVersion":1,"profiles":[
          {"id":"general","name":"General","builtin":true,"enabled":true,"exe":null,
           "clicks":[{"id":"c1","name":"Click","button":"left","cps":10,"hotkey":"F6","mode":"toggle","jitter":true,"hold":false,"fixedPoint":null,"stopAfter":null}]},
          {"id":"p_mc","name":"Minecraft","enabled":true,"exe":"javaw.exe",
           "clicks":[{"id":"c2","name":"Attack","cps":40,"hotkey":"F6"},{"id":"c3","name":"Place","button":"right","cps":30,"hotkey":"F7","mode":"hold"}]},
          {"id":"p_rb","name":"Roblox","enabled":false,"exe":"RobloxPlayerBeta.exe","clicks":[{"id":"c4","name":"Fish","cps":1,"hotkey":"F8"}]}
        ]}
        )'
    s := State(Model.NormalizeConfig(JSON.parse(text)))
    e := ClickEngine(s)
    e.log := []
    e.sender := (c, action) => e.log.Push(c.id ":" action)
    e.buttonDown := true
    e.isDown := (c) => e.buttonDown
    s.Attach(e)
    return s
}

; Loops can't live inside the expression-style tests, so they get helpers.
JitterWithin(cps, lo, hi, n) {
    loop n {
        ms := ClickEngine.Interval(cps, 1, true)
        if ms < lo || ms > hi
            return false
    }
    return true
}
Repeat(n, fn) {
    loop n
        fn()
}
TickDue(e, id, n) {
    loop n {
        if e.running.Has(id)
            e.running[id].due := 0
        e.Tick()
    }
}

; ── Rule R1 ────────────────────────────────────────────────────────────────

Test("R1: master off means no profile", () => (
    s := MakeState(), s.SetMaster(false), Eq(s.activeId, ""), Eq(s.ProfileIdForExe("javaw.exe"), "")
))
Test("R1: an enabled game profile wins while focused", () => (
    s := MakeState(), s.SetFocusedExe("javaw.exe"), Eq(s.activeId, "p_mc"),
    Eq(s.ProfileIdForExe("JAVAW.EXE"), "p_mc", "case-insensitive")
))
Test("R1: other windows use General", () => (
    s := MakeState(), s.SetFocusedExe("notepad.exe"), Eq(s.activeId, "general")
))
Test("R1: a disabled game falls through to General", () => (
    s := MakeState(), s.SetFocusedExe("RobloxPlayerBeta.exe"), Eq(s.activeId, "general"),
    Eq(s.FocusedGameProfile().id, "p_rb")
))
Test("R1: General off and no game means no profile", () => (
    s := MakeState(), s.SetProfileEnabled("general", false), s.SetFocusedExe("notepad.exe"), Eq(s.activeId, ""),
    s.SetFocusedExe("javaw.exe"), Eq(s.activeId, "p_mc")
))
Test("R3: auto switch off always uses General", () => (
    s := MakeState(), s.SetSetting("autoSwitchProfile", false), s.SetFocusedExe("javaw.exe"), Eq(s.activeId, "general")
))
Test("R3: changing the active profile stops running clicks", () => (
    s := MakeState(), s.StartClick("c1"), IsTrue(s.IsRunning("c1")),
    s.SetFocusedExe("javaw.exe"), Eq(s.IsRunning(), false), Eq(s.editing.profileId, "p_mc", "editor follows")
))
Test("R3: pause off keeps clicks running", () => (
    s := MakeState(), s.SetSetting("pauseOnFocusChange", false), s.StartClick("c1"),
    s.SetFocusedExe("javaw.exe"), IsTrue(s.IsRunning("c1"))
))
Test("R3: same profile after a switch keeps clicks", () => (
    s := MakeState(), s.StartClick("c1"), s.SetFocusedExe("notepad.exe"), s.SetFocusedExe("calc.exe"), IsTrue(s.IsRunning("c1"))
))

; ── Rule R5 / R6 and the engine ────────────────────────────────────────────

Test("R5: master off stops clicks and can't start new ones", () => (
    s := MakeState(), s.StartClick("c1"), s.SetMaster(false), Eq(s.IsRunning(), false),
    s.StartClick("c1"), Eq(s.IsRunning(), false)
))
Test("R5: start disabled opens with the master off", () => (
    s := State(Model.NormalizeConfig(JSON.parse('{"master":{"enabled":true,"startDisabled":true}}'))), Eq(s.master.enabled, false)
))
Test("R6: scale factor", () => (
    Eq(ClickEngine.ScaleFactor([40, 30], 50), 50 / 70),
    Eq(ClickEngine.ScaleFactor([20, 20], 50), 1),
    Eq(ClickEngine.ScaleFactor([50, 50, 50], 100), 100 / 150),
    Eq(ClickEngine.ScaleFactor([50, 50, 50], 0), 1, "unlimited")
))
Test("R6: intervals scale by the same ratio", () => (
    f := ClickEngine.ScaleFactor([40, 60], 50),
    Eq(Round(ClickEngine.Interval(40, f)), 50), Eq(Round(ClickEngine.Interval(60, f)), 33)
))
Test("R2: jitter stays within ±15%", () => (
    IsTrue(JitterWithin(10, 85, 115, 500))
))
Test("engine: sends due clicks and counts them", () => (
    s := MakeState(), e := s.engine, s.StartClick("c1"),
    e.Tick(), Eq(e.total, 1), Eq(e.counts["c1"], 1), Eq(e.log[1], "c1:Click"),
    e.Tick(), Eq(e.total, 1, "not due yet"),
    e.running["c1"].due := 0, e.Tick(), Eq(e.total, 2)
))
Test("engine: a coarse tick sends every click that came due", () => (
    s := MakeState(), e := s.engine, s.UpdateClick("c1", Map("cps", 100, "jitter", false)), s.StartClick("c1"),
    e.running["c1"].due := ClickEngine.Now() - 25, e.Tick(), Eq(e.total, 3, "25 ms late at 100/s"),
    e.running["c1"].due := ClickEngine.Now() - 1000, e.Tick(), Eq(e.total, 4, "a stall resyncs instead of bursting"),
    IsTrue(e.running["c1"].due > ClickEngine.Now(), "next click is in the future")
))
Test("engine: stop after N also counts clicks caught up in one tick", () => (
    s := MakeState(), e := s.engine, s.UpdateClick("c1", Map("cps", 100, "jitter", false, "stopAfter", 2)), s.StartClick("c1"),
    e.running["c1"].due := ClickEngine.Now() - 40, e.Tick(), Eq(e.total, 2), IsTrue(!e.running.Has("c1"), "stopped")
))
Test("engine: double click and hold button", () => (
    s := MakeState(), e := s.engine,
    s.UpdateClick("c1", Map("hold", true)), s.StartClick("c1"), Eq(e.log[1], "c1:Down"),
    e.Tick(), Eq(e.total, 0, "hold doesn't click"),
    s.StopClick("c1"), Eq(e.log[2], "c1:Up", "always released")
))
Test("game icons: saved once from the focused game's .exe and sent with its profile", () => (
    dir := A_Temp "\clickly-icons-" A_TickCount, icons := GameIcons(dir),
    s := MakeState(), s.Attach(s.engine, "", icons),
    Eq(s.Snapshot()["profiles"][2]["icon"], JSON.null, "none yet"),
    s.SetFocusedExe("javaw.exe", false, A_WinDir "\explorer.exe"),
    Eq(s.Snapshot()["profiles"][2]["icon"], "https://game-icons.clickly/javaw.exe.png"),
    IsTrue(FileExist(dir "\javaw.exe.png"), "png written"),
    s.SetFocusedExe("notepad.exe", false, A_WinDir "\System32\notepad.exe"),
    IsTrue(!FileExist(dir "\notepad.exe.png"), "only linked games"),
    Eq(GameIcons(dir).Url("JAVAW.EXE"), "https://game-icons.clickly/javaw.exe.png", "found again after a restart"),
    DirDelete(dir, true)
))
Test("no click is opened in the editor until one is chosen", () => (
    s := MakeState(), Eq(s.editing.clickId, "", "none on start"),
    s.SelectClick("general", "c1"), Eq(s.editing.clickId, "c1"),
    s.SelectClick("general", ""), Eq(s.editing.clickId, "", "closed"),
    s.SetFocusedExe("javaw.exe"), Eq(s.editing.profileId, "p_mc"), Eq(s.editing.clickId, "", "none after a switch")
))
Test("engine: a held button is pressed again after a physical click releases it", () => (
    s := MakeState(), e := s.engine,
    s.UpdateClick("c1", Map("hold", true)), s.StartClick("c1"), IsTrue(e.timerOn, "held buttons are watched"),
    e.Tick(), Eq(e.log.Length, 1, "still down: nothing sent"),
    e.buttonDown := false, e.Tick(), Eq(e.log[2], "c1:Down", "pressed again"),
    s.StopClick("c1"), IsTrue(!e.timerOn, "timer off")
))
Test("engine: turning hold off while running releases the button", () => (
    s := MakeState(), e := s.engine,
    s.UpdateClick("c1", Map("hold", true)), s.StartClick("c1"),
    s.UpdateClick("c1", Map("hold", false)), Eq(e.log[2], "c1:Up", "released before clicking"),
    IsTrue(e.running.Has("c1"), "keeps running as normal clicks"),
    e.Tick(), Eq(e.log[3], "c1:Click"),
    s.StopClick("c1")
))
Test("engine: stop after N clicks", () => (
    s := MakeState(), e := s.engine, s.UpdateClick("c1", Map("stopAfter", 3)), s.StartClick("c1"),
    TickDue(e, "c1", 5),
    Eq(e.counts["c1"], 3), Eq(s.IsRunning("c1"), false)
))
Test("engine: panic releases held buttons", () => (
    s := MakeState(), e := s.engine, s.UpdateClick("c3", Map()), s.StartClick("c3"), s.StartClick("c1"),
    s.Panic(), Eq(e.running.Count, 0)
))

; ── Hotkeys ────────────────────────────────────────────────────────────────

Test("R2: duplicate hotkey in a profile is rejected", () => (
    s := MakeState(), s.recording := { kind: "click", clickId: "c2" }, s.ApplyRecord("F7"),
    Eq(s.lastRecord.conflict, "duplicate"), Eq(s.lastRecord.applied, false), Eq(s.FindClick("c2").click.hotkey, "F6")
))
Test("R2: same hotkey in another profile is fine", () => (
    s := MakeState(), s.recording := { kind: "click", clickId: "c1" }, s.ApplyRecord("F8"),
    Eq(s.lastRecord.conflict, ""), Eq(s.FindClick("c1").click.hotkey, "F8")
))
Test("R4: common game keys get a warning but apply", () => (
    s := MakeState(), s.recording := { kind: "click", clickId: "c1" }, s.ApplyRecord("E"),
    Eq(s.lastRecord.conflict, "gameKey"), Eq(s.FindClick("c1").click.hotkey, "E"),
    s.recording := { kind: "click", clickId: "c1" }, s.ApplyRecord("^E"), Eq(s.lastRecord.conflict, "", "with modifier")
))
Test("R4: panic keeps the pass-through prefix", () => (
    s := MakeState(), s.recording := { kind: "global", name: "panic" }, s.ApplyRecord("Pause"),
    Eq(s.globalHotkeys.panic, "~Pause")
))
Test("R4: faster and slower clamp to 1..100", () => (
    s := MakeState(), s.SelectClick("p_mc", "c2"), Repeat(70, () => s.NudgeSelectedSpeed(1)),
    Eq(s.FindClick("c2").click.cps, 100), s.SelectClick("p_rb", "c4"), s.NudgeSelectedSpeed(-1), Eq(s.FindClick("c4").click.cps, 1)
))

; ── Model and config ───────────────────────────────────────────────────────

Test("defaults match the specification", () => (
    c := Model.NormalizeConfig(Map()), g := c.profiles[1].clicks[1],
    Eq(c.profiles.Length, 1), Eq(c.profiles[1].id, "general"),
    Eq(g.name, "Click"), Eq(g.button, "left"), Eq(g.cps, 10), Eq(g.hotkey, "F6"), Eq(g.mode, "toggle"), Eq(g.jitter, true),
    Eq(c.master.hotkey, "^!F6"), Eq(c.globalHotkeys.panic, "~Esc"), Eq(c.settings.maxTotalCps, 100), Eq(c.settings.sendMode, "input")
))
Test("normalize repairs bad values", () => (
    c := Model.NormalizeConfig(JSON.parse('{"settings":{"theme":"pink","maxTotalCps":77,"sounds":false},"profiles":[{"name":"x","exe":"a.exe","clicks":[{"id":"z","cps":999,"button":"LEFT","hotkey":"F1"},{"id":"z","cps":-3,"hotkey":"F1","stopAfter":0}]}]}')),
    Eq(c.profiles[1].builtin, true, "General is added first"), p := c.profiles[2],
    Eq(c.settings.theme, "system"), Eq(c.settings.maxTotalCps, 100), Eq(c.settings.sounds, false),
    Eq(p.clicks[1].cps, 100), Eq(p.clicks[1].button, "left"), Eq(p.clicks[2].cps, 1),
    IsTrue(p.clicks[2].id != "z", "duplicate id replaced"), Eq(p.clicks[2].hotkey, "", "duplicate hotkey cleared"), Eq(p.clicks[2].stopAfter, "")
))
Test("migration from version 0", () => (
    raw := Config.Migrate(JSON.parse('{"master":false,"settings":{"sendMode":"compatibility","maxTotalCps":"unlimited"},"profiles":[{"id":"general","builtin":true,"clicks":[{"button":"Right","mode":"Hold"}]}]}')),
    Eq(raw["schemaVersion"], 3), c := Model.NormalizeConfig(raw),
    Eq(c.master.enabled, false), Eq(c.settings.sendMode, "event"), Eq(c.settings.maxTotalCps, 0),
    Eq(c.profiles[1].clicks[1].button, "right"), Eq(c.profiles[1].clicks[1].mode, "hold")
))
Test("sounds are off by default, and version 1 files turn them off once", () => (
    Eq(Model.NormalizeConfig(Map()).settings.sounds, false, "default"),
    c := Model.NormalizeConfig(Config.Migrate(JSON.parse('{"schemaVersion":1,"settings":{"sounds":true}}'))),
    Eq(c.settings.sounds, false, "v1 migrated"),
    c := Model.NormalizeConfig(Config.Migrate(JSON.parse('{"schemaVersion":2,"settings":{"sounds":true}}'))),
    Eq(c.settings.sounds, true, "a choice made after the change is kept")
))
Test("version 2 files raise the old default limit of 50 once", () => (
    c := Model.NormalizeConfig(Config.Migrate(JSON.parse('{"schemaVersion":2,"settings":{"maxTotalCps":50}}'))),
    Eq(c.settings.maxTotalCps, 100, "v2 migrated"),
    c := Model.NormalizeConfig(Config.Migrate(JSON.parse('{"schemaVersion":2,"settings":{"maxTotalCps":0}}'))),
    Eq(c.settings.maxTotalCps, 0, "other limits kept"),
    c := Model.NormalizeConfig(Config.Migrate(JSON.parse('{"schemaVersion":3,"settings":{"maxTotalCps":50}}'))),
    Eq(c.settings.maxTotalCps, 50, "a choice made after the change is kept")
))
Test("config round trip with atomic save", () => (
    path := A_Temp "\clickly-test-" A_TickCount ".json",
    s := MakeState(), s.UpdateClick("c1", Map("fixedPoint", Map("x", 10, "y", 20), "stopAfter", 5, "jitter", false)),
    Config.Save(path, s), IsTrue(!FileExist(path ".tmp"), "no temp file left"),
    text := FileRead(path, "UTF-8"), IsTrue(InStr(text, '"jitter":false'), "booleans as JSON"), IsTrue(InStr(text, '"exe":null'), "null as JSON"),
    c := Config.Load(path), FileDelete(path), k := c.profiles[1].clicks[1],
    Eq(k.fixedPoint.x, 10), Eq(k.fixedPoint.y, 20), Eq(k.stopAfter, 5), Eq(k.jitter, false), Eq(c.profiles.Length, 3)
))
Test("corrupt config falls back to defaults", () => (
    path := A_Temp "\clickly-bad-" A_TickCount ".json", FileAppend("{nope", path, "UTF-8"),
    c := Config.Load(path), Eq(c.profiles.Length, 1), IsTrue(FileExist(path ".bad"), "kept as .bad"), FileDelete(path ".bad")
))
Test("snapshot is valid JSON for the UI", () => (
    s := MakeState(), s.StartClick("c1"), s.engine.Tick(),
    m := JSON.parse(JSON.stringify(s.Snapshot(), 0)),
    Eq(m["type"], "state"), Eq(m["runtime"]["activeProfileId"], "general"), Eq(m["runtime"]["running"][1], "c1"),
    Eq(m["stats"]["counts"]["c1"], 1), Eq(m["profiles"][2]["clicks"][2]["mode"], "hold"),
    t := JSON.parse(JSON.stringify(s.Tick(), 0)), Eq(t["type"], "tick"), Eq(t["total"], 1)
))
Test("link the last focused game", () => (
    s := MakeState(), s.LinkActiveGame(), Eq(s.notice.kind, "noGameFocused"),
    s.SetFocusedExe("Terraria.exe"), s.SetFocusedExe("explorer.exe"), s.SetFocusedExe("Clickly.exe", true),
    s.LinkActiveGame(), Eq(s.notice.kind, "gameLinked"), Eq(s.profiles[4].exe, "Terraria.exe"), Eq(s.profiles[4].name, "Terraria"),
    s.SetProfileEnabled("p_rb", false), s.SetFocusedExe("RobloxPlayerBeta.exe"), s.LinkActiveGame(),
    Eq(s.notice.kind, "gameAlreadyLinked"), Eq(s.FindProfile("p_rb").enabled, true)
))
Test("remove click keeps one, remove profile keeps General", () => (
    s := MakeState(), s.RemoveClick("c1"), Eq(s.General().clicks.Length, 1),
    s.AddClick("general"), Eq(s.General().clicks.Length, 2), Eq(s.editing.clickId, s.General().clicks[2].id),
    s.RemoveProfile("general"), Eq(s.profiles.Length, 3), s.RemoveProfile("p_rb"), Eq(s.profiles.Length, 2)
))
Test("change events are batched", () => (
    s := MakeState(), calls := [], s.Subscribe((i) => calls.Push(i)),
    s.SetSetting("sounds", true), s.AddClick("general"), s.Flush(),
    Eq(calls.Length, 1), Eq(calls[1].persist, true), Eq(calls[1].rebind, true), IsTrue(calls[1].settings.Has("sounds"))
))

; ── Channels and updates (D12) ───────────────────────────────────────────────

Test("channel names keep stable and test apart", () => (
    Eq(Channel.Id, "stable", "source runs are stable"), Eq(Channel.AppName, "Clickly"), Eq(Channel.AppExe, "Clickly.exe"),
    IsTrue(InStr(Channel.DataDir, "\Clickly") && !InStr(Channel.DataDir, "Test"), "stable data dir"),
    Channel.override := "test",
    Eq(Channel.AppName, "Clickly Test"), Eq(Channel.AppExe, "ClicklyTest.exe"), Eq(Channel.SetupExe, "ClicklyTestSetup.exe"),
    Eq(Channel.Link, "Clickly Test.lnk"), Eq(Channel.OtherAppExe, "Clickly.exe"),
    IsTrue(InStr(Channel.DataDir, "\Clickly Test"), "test data dir"), IsTrue(InStr(Config.DefaultPath(), "\Clickly Test\config.json"), "test config"),
    IsTrue(InStr(Channel.RegKey, "\Uninstall\Clickly Test"), "test registry key"),
    Channel.override := ""
))
Test("versions compare like semver", () => (
    Eq(Updater.CompareVersions("1.0.4", "1.0.3"), 1), Eq(Updater.CompareVersions("v1.0.3", "1.0.3"), 0),
    Eq(Updater.CompareVersions("1.0.10", "1.0.9"), 1), Eq(Updater.CompareVersions("2.0.0", "10.0.0"), -1),
    Eq(Updater.CompareVersions("1.0.3-test.10", "1.0.3-test.9"), 1, "run numbers are numeric"),
    Eq(Updater.CompareVersions("1.0.3", "1.0.3-test.10"), 1, "a release beats its pre-releases"),
    Eq(Updater.CompareVersions("1.1.0-test.1", "1.0.3-test.40"), 1, "a newer base wins")
))

; Releases as GitHub's API returns them, parsed by JSON.parse.
FakeReleases() => JSON.parse('
(
[
  {"tag_name":"v1.0.3-test.14","draft":false,"prerelease":true,"html_url":"https://x/14","assets":[]},
  {"tag_name":"v1.0.3-test.13","draft":false,"prerelease":true,"html_url":"https://x/13","assets":[
    {"name":"ClicklyTestSetup.exe","browser_download_url":"https://x/13/setup"},
    {"name":"ClicklyTestSetup.exe.sha256","browser_download_url":"https://x/13/sha"}]},
  {"tag_name":"v1.0.3-test.12","draft":false,"prerelease":true,"html_url":"https://x/12","assets":[
    {"name":"ClicklyTestSetup.exe","browser_download_url":"https://x/12/setup"},
    {"name":"ClicklyTestSetup.exe.sha256","browser_download_url":"https://x/12/sha"}]},
  {"tag_name":"v1.1.0","draft":false,"prerelease":false,"html_url":"https://x/110","assets":[
    {"name":"ClicklySetup.exe","browser_download_url":"https://x/110/setup"},
    {"name":"ClicklySetup.exe.sha256","browser_download_url":"https://x/110/sha"}]}
]
)')

Test("test channel picks the newest complete test pre-release", () => (
    r := Updater.PickRelease(FakeReleases(), "test", "1.0.3-test.11", "ClicklyTestSetup.exe"),
    Eq(r.version, "1.0.3-test.13", "skips test.14, still without files"), Eq(r.setupUrl, "https://x/13/setup"), Eq(r.shaUrl, "https://x/13/sha"),
    Eq(Updater.PickRelease(FakeReleases(), "test", "1.0.3-test.13", "ClicklyTestSetup.exe"), "", "already newest")
))
Test("stable channel ignores test pre-releases", () => (
    r := Updater.PickRelease(FakeReleases(), "stable", "1.0.3", "ClicklySetup.exe"), Eq(r.version, "1.1.0"),
    Eq(Updater.PickRelease(FakeReleases(), "stable", "1.1.0", "ClicklySetup.exe"), "")
))
Test("checksum file and SHA-256", () => (
    Eq(Updater.ParseSha("BA7816BF8F01CFEA414140DE5DAE2223B00361A396177A9CB410FF61F20015AD  ClicklySetup.exe`n"),
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"),
    path := A_Temp "\clickly-sha-" A_TickCount ".txt", FileAppend("abc", path, "CP0"),
    Eq(Updater.Sha256(path), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad", "sha256('abc')"),
    FileDelete(path)
))
Test("snapshot carries the channel and the update status", () => (
    s := State(Model.NormalizeConfig(Map()), "1.0.3-test.12", "test"), s.SetUpdate("available", "1.0.3-test.13"),
    s.SetUpdate("bogus"),
    m := JSON.parse(JSON.stringify(s.Snapshot(), 0)),
    Eq(m["channel"], "test"), Eq(m["version"], "1.0.3-test.12"),
    Eq(m["runtime"]["update"]["status"], "available"), Eq(m["runtime"]["update"]["latest"], "1.0.3-test.13")
))

#Include InstallerTest.ahk

FileAppend(Format("{} passed, {} failed`n", passed, failed), "*")
ExitApp(failed)
