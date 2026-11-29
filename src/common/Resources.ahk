; Resources: files embedded in a compiled .exe by Ahk2Exe (architecture D8, D11).
; build\build.ps1 adds each file as an RCDATA resource named after its path, e.g. "UI/INDEX.HTML".
#Requires AutoHotkey v2.0

class Resources {
    ; Writes every named resource under dir, keeping its path ("ui/index.html" → dir\ui\index.html).
    static ExtractAll(names, dir) {
        for name in names
            Resources.Extract(name, dir "\" StrReplace(name, "/", "\"))
    }

    ; Writes one RCDATA resource of the running .exe to a file.
    static Extract(name, path) {
        hRes := DllCall("FindResource", "Ptr", 0, "Str", StrUpper(name), "Ptr", 10, "Ptr")   ; RT_RCDATA
        if !hRes
            throw Error("Missing resource " name)
        size := DllCall("SizeofResource", "Ptr", 0, "Ptr", hRes, "UInt")
        ptr := DllCall("LockResource", "Ptr", DllCall("LoadResource", "Ptr", 0, "Ptr", hRes, "Ptr"), "Ptr")
        SplitPath(path, , &dir)
        DirCreate(dir)
        f := FileOpen(path, "w")
        f.RawWrite(ptr, size)
        f.Close()
    }
}
