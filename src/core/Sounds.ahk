; Sounds: the cue for "Sound on toggle" (Settings), the same short sound for on and off.
; build\sounds\toggle.wav ("Interface Sounds" by Kenney, CC0), embedded in the compiled .exe.
; It is read once and played from memory, asynchronously, so it never delays a hotkey.
#Requires AutoHotkey v2.0

class Sounds {
    static FILE := "toggle.wav"
    static toggle := ""

    ; A missing file only means no sound.
    static Load(dir) {
        try Sounds.toggle := FileRead(dir "\" Sounds.FILE, "RAW")
    }

    static Play(*) {
        if Sounds.toggle is Buffer   ; SND_MEMORY | SND_ASYNC | SND_NODEFAULT; the buffer outlives the playback
            DllCall("winmm\PlaySoundW", "Ptr", Sounds.toggle.Ptr, "Ptr", 0, "UInt", 0x4 | 0x1 | 0x2)
    }
}
