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
    ;   folders                  more virtual hosts, [{ host, dir }], e.g. the game icons
;   loaderDll               path of WebView2Loader.dll (see WebViewWindow.LoaderDll)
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
        this.resizable := resizable
        if resizable {
            ; A resizable window without a caption still gets a white strip at the top from Windows
            ; (the top sizing frame). OnNcCalcSize removes only that part of the frame.
            OnMessage(0x83, ObjBindMethod(this, "OnNcCalcSize"))   ; WM_NCCALCSIZE
        }
        this.gui.Show(Format("w{} h{} Hide", o.width, o.height))
        if resizable   ; SWP_FRAMECHANGED | SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE
            DllCall("SetWindowPos", "Ptr", this.gui.Hwnd, "Ptr", 0, "Int", 0, "Int", 0, "Int", 0, "Int", 0, "UInt", 0x37)
        WebViewWindow.RoundCorners(this.gui.Hwnd)

        loader := WebViewWindow.Opt(o, "loaderDll", "WebView2Loader.dll")
        try {
            this.wvc := WebView2.CreateControllerAsync(this.gui.Hwnd, , o.dataDir, , loader).await2()
        } catch as e {
            ; Runtime missing (e.g. removed after Clickly was installed): install it here and retry once.
            if WebView2Check.IsInstalled() || !WebView2Check.Ensure(o.title) {
                WebViewWindow.StartFailed(e, o.title)
                ExitApp(1)
            }
            try {
                this.wvc := WebView2.CreateControllerAsync(this.gui.Hwnd, , o.dataDir, , loader).await2()
            } catch as e {
                WebViewWindow.StartFailed(e, o.title)
                ExitApp(1)
            }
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
        ; Extra local folders the page may load files from, as { host, dir } (also with devUrl).
        for m in WebViewWindow.Opt(o, "folders", [])
            this.wv.SetVirtualHostNameToFolderMapping(m.host, m.dir, WebView2.HOST_RESOURCE_ACCESS_KIND.ALLOW)
        if dev {
            this.wv.Navigate(devUrl)
        } else {
            this.wv.SetVirtualHostNameToFolderMapping(o.host, o.uiFolder, WebView2.HOST_RESOURCE_ACCESS_KIND.ALLOW)
            this.wv.Navigate("https://" o.host "/" WebViewWindow.Opt(o, "page", "index.html"))
        }
        this.FitWebView()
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
            try this.FitWebView()
    }

    ; The controller is created while the Gui is still hidden, so WebView2 starts with IsVisible = false.
    ; Showing the Gui doesn't change that: without turning it on here the window stays an empty
    ; background colour.
    Show() {
        this.gui.Show()
        try this.wvc.IsVisible := true
        try this.FitWebView()
        WinActivate("ahk_id " this.gui.Hwnd)
        try this.wvc.MoveFocus(0)
    }

    ; The WebView covers the whole client area.
    FitWebView() {
        DllCall("GetClientRect", "Ptr", this.gui.Hwnd, "Ptr", rc := Buffer(16))
        this.wvc.Bounds := rc
    }

    ; Matches the page's --surface colour (ui/src/shared/styles/tokens.css), shown while the page loads.
    SetDark(dark) {
        color := dark ? "232322" : "FFFFFF"
        if this.gui.BackColor != color
            this.gui.BackColor := color
    }

    ; Windows keeps its normal frame (thin border, shadow, rounded corners, resizing from the sides
    ; and the bottom), and only the top frame, which shows as a white strip without a caption, is
    ; given to the client area. This is how Windows Terminal does it.
    OnNcCalcSize(wParam, lParam, msg, hwnd) {
        if hwnd != this.gui.Hwnd || !wParam
            return
        top := NumGet(lParam, 4, "Int")
        DllCall("DefWindowProc", "Ptr", hwnd, "UInt", msg, "Ptr", wParam, "Ptr", lParam)
        if !WebViewWindow.IsMaximized(hwnd)   ; maximized, the default keeps it inside the screen
            NumPut("Int", top, lParam, 4)
        return 0
    }

    ; Windows 11: rounded corners like any other app window (ignored on Windows 10).
    static RoundCorners(hwnd) {
        pref := 2   ; DWMWCP_ROUND
        try DllCall("dwmapi\DwmSetWindowAttribute", "Ptr", hwnd, "UInt", 33, "Int*", &pref, "UInt", 4)
    }

    static IsMaximized(hwnd) => DllCall("IsZoomed", "Ptr", hwnd)

    ; Hidden in the tray: also hide the WebView so it stops rendering.
    Hide() {
        this.gui.Hide()
        try this.wvc.IsVisible := false
    }
    Minimize() => this.gui.Minimize()
    IsVisible() => DllCall("IsWindowVisible", "Ptr", this.gui.Hwnd)

    ; Lets the page's title bar move the borderless window.
    Drag() {
        DllCall("ReleaseCapture")
        PostMessage(0xA1, 2, 0, , "ahk_id " this.gui.Hwnd)   ; WM_NCLBUTTONDOWN, HTCAPTION
    }

    ; WebView2Loader.dll for this process. From source, WebView2.ahk finds lib\WebView2\<bits>bit by
    ; itself. A compiled .exe has no lib folder next to it, so the DLL is embedded by build\build.ps1
    ; (resource "webview2/WebView2Loader.dll") and unpacked into dir the first time.
    static LoaderDll(dir) {
        if !A_IsCompiled
            return "WebView2Loader.dll"
        path := dir "\WebView2Loader.dll"
        if !FileExist(path)
            Resources.Extract(WebViewWindow.LOADER_RESOURCE, path)
        return path
    }
    static LOADER_RESOURCE := "webview2/WebView2Loader.dll"

    ; Only reached when the runtime is installed (or the user declined to install it), so this is a
    ; real start-up error: show it instead of claiming WebView2 is missing.
    static StartFailed(e, title) {
        if !WebView2Check.IsInstalled() {
            r := MsgBox(title " needs the Microsoft WebView2 Runtime, which isn't installed.`n`n"
                . "Open Microsoft's download page now?", title, "YesNo Icon!")
            if r = "Yes"
                Run(WebViewWindow.WEBVIEW2_DOWNLOAD)
            return
        }
        MsgBox(title " couldn't open its window.`n`n" e.Message, title, "Iconx")
    }

    ; Avoids a white flash before the page paints in dark mode.
    static SystemUsesDarkTheme() {
        try return !RegRead("HKCU\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize", "AppsUseLightTheme")
        return false
    }

    static Opt(o, name, default) => o.HasOwnProp(name) ? o.%name% : default
}
