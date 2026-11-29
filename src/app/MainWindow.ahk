; MainWindow: the app window, a resizable WebViewWindow that can stay on top (architecture D1, D8).
#Requires AutoHotkey v2.0

class MainWindow extends WebViewWindow {
    static HOST := "clickly.ui"
    static WIDTH := 860
    static HEIGHT := 720

    ; uiFolder: a folder with index.html (ui/dist). devUrl: e.g. http://localhost:5173 for `npm run dev`.
    __New(uiFolder, devUrl := "") {
        this.pinned := false
        super.__New({
            title: "Clickly", width: MainWindow.WIDTH, height: MainWindow.HEIGHT,
            resizable: true, minWidth: 640, minHeight: 520,
            host: MainWindow.HOST, uiFolder: uiFolder, devUrl: devUrl,
            dataDir: EnvGet("LOCALAPPDATA") "\Clickly\WebView2"
        })
    }

    TogglePin() {
        this.pinned := !this.pinned
        this.gui.Opt(this.pinned ? "+AlwaysOnTop" : "-AlwaysOnTop")
    }
}
