; WebView2Check: makes sure the WebView2 Runtime exists before a WebView2 window opens (D11).
; If it's missing, a small native window downloads Microsoft's bootstrapper and installs it for this user.
; Shared by Setup (checked before its window opens) and the app (WebViewWindow falls back to it).
#Requires AutoHotkey v2.0

class WebView2Check {
    static CLIENT := "{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}"
    static BOOTSTRAPPER := "https://go.microsoft.com/fwlink/p/?LinkId=2124703"

    ; Microsoft's documented detection: a "pv" version other than 0.0.0.0 in one of these keys.
    static IsInstalled() {
        keys := [
            "HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\" WebView2Check.CLIENT,
            "HKLM\SOFTWARE\Microsoft\EdgeUpdate\Clients\" WebView2Check.CLIENT,
            "HKCU\Software\Microsoft\EdgeUpdate\Clients\" WebView2Check.CLIENT
        ]
        for key in keys {
            try {
                pv := RegRead(key, "pv")
                if pv != "" && pv != "0.0.0.0"
                    return true
            }
        }
        return false
    }

    ; Returns true when the runtime is ready, false when the user gave up.
    static Ensure(title := "Clickly Setup") {
        if WebView2Check.IsInstalled()
            return true
        return WebView2Check.Prompt(title)
    }

    static Prompt(title := "Clickly Setup") {
        result := false
        g := Gui("-MinimizeBox", title)
        g.SetFont("s10", "Segoe UI")
        g.MarginX := 24, g.MarginY := 20
        g.SetFont("s12 w600")
        g.AddText("w380", "Clickly needs Microsoft WebView2")
        g.SetFont("s10 w400")
        info := g.AddText("w380 y+8", "WebView2 is the Microsoft component that draws Clickly's window. "
            . "It's free, comes with Windows 11, and installs in about a minute.")
        status := g.AddText("w380 y+12 cGray", "")
        install := g.AddButton("xm y+16 w120 h32 Default", "Install")
        cancel := g.AddButton("x+8 w100 h32", "Cancel")
        done := false
        cancel.OnEvent("Click", (*) => (done := true, g.Destroy()))
        g.OnEvent("Close", (*) => (done := true))
        install.OnEvent("Click", OnInstall)
        g.Show()
        while !done
            Sleep(50)
        return result

        OnInstall(*) {
            install.Enabled := false
            cancel.Enabled := false
            status.Value := "Downloading from Microsoft…"
            try {
                WebView2Check.Download(status)
                result := WebView2Check.IsInstalled()
                if !result
                    throw Error("The installer finished, but WebView2 still isn't detected.")
                done := true
                g.Destroy()
            } catch as e {
                status.Value := "Couldn't install WebView2: " e.Message
                install.Text := "Try again"
                install.Enabled := true
                cancel.Enabled := true
            }
        }
    }

    ; Downloads the Evergreen bootstrapper, checks Microsoft's signature, and installs per user.
    static Download(status) {
        dir := A_Temp "\ClicklyWebView2"
        DirCreate(dir)
        exe := dir "\MicrosoftEdgeWebview2Setup.exe"
        Download(WebView2Check.BOOTSTRAPPER, exe)
        if !WebView2Check.SignedByMicrosoft(exe) {
            try FileDelete(exe)
            throw Error("the downloaded file isn't signed by Microsoft.")
        }
        status.Value := "Installing…"
        code := RunWait('"' exe '" /silent /install', , "Hide")
        try FileDelete(exe)
        if code != 0
            throw Error("the Microsoft installer returned code " code ".")
    }

    static SignedByMicrosoft(file) {
        ps := "$s = Get-AuthenticodeSignature -LiteralPath '" StrReplace(file, "'", "''") "'; "
            . "if ($s.Status -eq 'Valid' -and $s.SignerCertificate.Subject -like '*O=Microsoft Corporation*') { exit 0 } else { exit 1 }"
        return RunWait('powershell.exe -NoProfile -NonInteractive -Command "' ps '"', , "Hide") = 0
    }
}
