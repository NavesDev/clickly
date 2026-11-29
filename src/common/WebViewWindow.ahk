; WebViewWindow: a borderless Gui filled by WebView2 (architecture D1, D11).
; Shared by the app (MainWindow) and the installer (ClicklySetup). Knows nothing about either.
#Requires AutoHotkey v2.0

class WebViewWindow {
    static WEBVIEW2_DOWNLOAD := "https://developer.microsoft.com/microsoft-edge/webview2/"

    ; options:
    ;   title, width, height     window title and size
    ;   minWidth, minHeight      only with resizable
    ;   resizable                default false
    ;   host                     virtual host name that serves uiFolder, e.g. "clickly.ui"
    ;   uiFolder, page           folder with the built UI and the page to open in it (default index.html)
    ;   devUrl                   full URL of a Vite dev server page; used instead of uiFolder
    ;   dataDir                  WebView2 user data folder
    __New(options) {
        o := options
        this.OnMessage := ""              ; fn(text), set by a bridge; text is the message as JSON
        this.OnCloseRequest := ""         ; fn(), set by a bridge
        this.ready := false
        resizable := WebViewWindow.Opt(o, "resizable", false)
        opts := "-Caption -DPIScale " (resizable
            ? "+Resize +MinSize" WebViewWindow.Opt(o, "minWidth", 320) "x" WebViewWindow.Opt(o, "minHeight", 240)
            : "-Resize -MaximizeBox")
        this.gui := Gui(opts, o.title)
        this.gui.BackColor := WebViewWindow.SystemUsesDarkTheme() ? "232322" : "FFFFFF"
        this.gui.OnEvent("Size", ObjBindMethod(this, "OnSize"))
        this.gui.OnEvent("Close", (*) => (this.OnCloseRequest ? this.OnCloseRequest.Call() : ExitApp()))
        this.gui.Show(Format("w{} h{} Hide", o.width, o.height))

        try {
            this.wvc := WebView2.CreateControllerAsync(this.gui.Hwnd, , o.dataDir).await2()
        } catch as e {
            WebViewWindow.WebView2Missing(e, o.title)
            ExitApp(1)
        }
        this.wv := this.wvc.CoreWebView2
        devUrl := WebViewWindow.Opt(o, "devUrl", "")
        dev := devUrl != ""
        settings := this.wv.Settings
        settings.AreDevToolsEnabled := dev || !A_IsCompiled
        settings.AreDefaultContextMenusEnabled := dev
        settings.IsStatusBarEnabled := false
        settings.IsZoomControlEnabled := false
        settings.AreBrowserAcceleratorKeysEnabled := dev || !A_IsCompiled

        this.msgToken := this.wv.add_WebMessageReceived(ObjBindMethod(this, "OnWebMessage"))
        if dev {
            this.wv.Navigate(devUrl)
        } else {
            this.wv.SetVirtualHostNameToFolderMapping(o.host, o.uiFolder, WebView2.HOST_RESOURCE_ACCESS_KIND.ALLOW)
            this.wv.Navigate("https://" o.host "/" WebViewWindow.Opt(o, "page", "index.html"))
        }
        this.wvc.Fill()
        this.ready := true
    }

    OnWebMessage(sender, args) {
        text := args.WebMessageAsJson
        if this.OnMessage
            this.OnMessage.Call(text)
    }

    Post(text) {
        if this.ready
            try this.wv.PostWebMessageAsJson(text)
    }

    OnSize(gui, minMax, w, h) {
        if minMax != -1 && this.HasOwnProp("wvc")
            try this.wvc.Fill()
    }

    Show() {
        this.gui.Show()
        WinActivate("ahk_id " this.gui.Hwnd)
        try this.wvc.MoveFocus(0)
    }

    Hide() => this.gui.Hide()
    Minimize() => this.gui.Minimize()
    IsVisible() => DllCall("IsWindowVisible", "Ptr", this.gui.Hwnd)

    ; Lets the page's title bar move the borderless window.
    Drag() {
        DllCall("ReleaseCapture")
        PostMessage(0xA1, 2, 0, , "ahk_id " this.gui.Hwnd)   ; WM_NCLBUTTONDOWN, HTCAPTION
    }

    static WebView2Missing(e, title) {
        r := MsgBox(title " needs the Microsoft WebView2 Runtime, which isn't installed.`n`n"
            . "Open Microsoft's download page now?`n`n(" e.Message ")", title, "YesNo Icon!")
        if r = "Yes"
            Run(WebViewWindow.WEBVIEW2_DOWNLOAD)
    }

    ; Avoids a white flash before the page paints in dark mode.
    static SystemUsesDarkTheme() {
        try return !RegRead("HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme")
        return false
    }

    static Opt(o, name, default) => o.HasOwnProp(name) ? o.%name% : default
}
