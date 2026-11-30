; GameIcons: the real icon of each linked game, taken from its own .exe on this PC.
;
; When a game profile's window is focused (or linked), its executable's icon is saved once as
; %LOCALAPPDATA%\Clickly\game-icons\<exe>.png. The window serves that folder to the page under
; https://game-icons.clickly/, and the snapshot gives each profile its icon URL. No logo ships
; with Clickly: the icon comes from the game the user installed.
#Requires AutoHotkey v2.0

class GameIcons {
    static HOST := "game-icons.clickly"
    static SIZE := 64

    __New(dir) {
        this.dir := dir
        this.known := Map()        ; lower-case exe → file name
        try DirCreate(dir)
        loop files dir "\*.png"
            this.known[StrLower(RegExReplace(A_LoopFileName, "i)\.png$"))] := A_LoopFileName
    }

    static FileName(exe) => RegExReplace(StrLower(exe), "[^a-z0-9._-]", "_") ".png"

    ; URL for the page, or "" when there is no icon yet.
    Url(exe) => exe != "" && this.known.Has(StrLower(exe)) ? "https://" GameIcons.HOST "/" this.known[StrLower(exe)] : ""

    ; Saves the icon of exePath for exe unless it is known already. True when a new icon was saved.
    Capture(exe, exePath) {
        if exe = "" || exePath = "" || this.known.Has(StrLower(exe))
            return false
        file := GameIcons.FileName(exe)
        try {
            if !GameIcons.SavePng(exePath, this.dir "\" file, GameIcons.SIZE)
                return false
        } catch as e {
            OutputDebug("Clickly: can't save the icon of " exe ": " e.Message)
            return false
        }
        this.known[StrLower(exe)] := file
        return true
    }

    ; Extracts the first icon of a file at size×size and writes it as a PNG with transparency.
    static SavePng(path, out, size) {
        hIcon := 0
        DllCall("PrivateExtractIconsW", "Str", path, "Int", 0, "Int", size, "Int", size, "Ptr*", &hIcon, "Ptr", 0, "UInt", 1, "UInt", 0)
        if !hIcon
            return false
        info := Buffer(A_PtrSize = 8 ? 32 : 20, 0)
        if !DllCall("GetIconInfo", "Ptr", hIcon, "Ptr", info) {
            DllCall("DestroyIcon", "Ptr", hIcon)
            return false
        }
        hbmMask := NumGet(info, A_PtrSize = 8 ? 16 : 12, "Ptr")
        hbmColor := NumGet(info, A_PtrSize = 8 ? 24 : 16, "Ptr")
        ok := false
        if hbmColor {
            bm := Buffer(A_PtrSize = 8 ? 32 : 24, 0)
            DllCall("GetObject", "Ptr", hbmColor, "Int", bm.Size, "Ptr", bm)
            w := NumGet(bm, 4, "Int"), h := NumGet(bm, 8, "Int")
            bits := GameIcons.Pixels(hbmColor, w, h)
            ; Old icons have no alpha channel: every pixel is then fully opaque.
            hasAlpha := false
            loop w * h
                if NumGet(bits, (A_Index - 1) * 4 + 3, "UChar") {
                    hasAlpha := true
                    break
                }
            if !hasAlpha
                loop w * h
                    NumPut("UChar", 255, bits, (A_Index - 1) * 4 + 3)
            ok := GameIcons.WritePng(bits, w, h, out)
        }
        for hbm in [hbmMask, hbmColor]
            if hbm
                DllCall("DeleteObject", "Ptr", hbm)
        DllCall("DestroyIcon", "Ptr", hIcon)
        return ok
    }

    ; 32-bit BGRA pixels of a bitmap, top-down.
    static Pixels(hbm, w, h) {
        bi := Buffer(40, 0)
        NumPut("UInt", 40, "Int", w, "Int", -h, "UShort", 1, "UShort", 32, bi)
        bits := Buffer(w * h * 4, 0)
        hdc := DllCall("GetDC", "Ptr", 0, "Ptr")
        DllCall("GetDIBits", "Ptr", hdc, "Ptr", hbm, "UInt", 0, "UInt", h, "Ptr", bits, "Ptr", bi, "UInt", 0)
        DllCall("ReleaseDC", "Ptr", 0, "Ptr", hdc)
        return bits
    }

    static WritePng(bits, w, h, out) {
        static PNG := "{557CF406-1A04-11D3-9A73-0000F81EF32E}"
        DllCall("LoadLibrary", "Str", "gdiplus", "Ptr")
        si := Buffer(A_PtrSize = 8 ? 24 : 16, 0), NumPut("UInt", 1, si)
        token := 0, bmp := 0
        DllCall("gdiplus\GdiplusStartup", "Ptr*", &token, "Ptr", si, "Ptr", 0)
        DllCall("gdiplus\GdipCreateBitmapFromScan0", "Int", w, "Int", h, "Int", w * 4, "Int", 0x26200A, "Ptr", bits, "Ptr*", &bmp)  ; 32bppARGB
        clsid := Buffer(16)
        DllCall("ole32\CLSIDFromString", "Str", PNG, "Ptr", clsid)
        status := bmp ? DllCall("gdiplus\GdipSaveImageToFile", "Ptr", bmp, "WStr", out, "Ptr", clsid, "Ptr", 0) : -1
        if bmp
            DllCall("gdiplus\GdipDisposeImage", "Ptr", bmp)
        DllCall("gdiplus\GdiplusShutdown", "Ptr", token)
        return status = 0
    }
}
