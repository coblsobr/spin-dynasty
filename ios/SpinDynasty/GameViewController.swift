import UIKit
import WebKit

/// Hosts the game in a full-screen WKWebView: the iPhone twin of android/.../MainActivity.java.
///
/// The live copy is loaded from the game's website, so pushed changes show up the next time the app opens.
/// If the site can't be reached, the copy bundled in the app (web/, copied from the repo's web/ folder at build
/// time) is played instead; that copy keeps checking for the site and switches back to it (reloadLive) as soon as
/// it answers. Every fresh start tries the site first. Saves are mirrored to a file in the app, so the live and
/// bundled copies (which have separate browser storage) share one career.
///
/// The page talks to the app through `window.AndroidBridge`, the same interface the Android app provides, so the
/// game needs no iPhone-specific code. Calls that return a value use a `prompt()` the app answers at once.
final class GameViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler {
    static let paper = UIColor(red: 0xEC / 255, green: 0xE3 / 255, blue: 0xCF / 255, alpha: 1) // matches the game
    static let liveURL = URL(string: "https://coblsobr.github.io/spin-dynasty/")!
    /// Drops the site's cached copy and loads the latest build (keeps saves).
    static let resetURL = URL(string: "https://coblsobr.github.io/spin-dynasty/reset.html")!
    private let liveTimeout: TimeInterval = 12     // no answer from the site at all
    private let liveSlowTimeout: TimeInterval = 30 // the site answered; give the game time to load

    private var web: WKWebView!
    private var booted = false      // the game page reported in (AndroidBridge.booted)
    private var onBundled = false   // showing the app's own copy
    private var timer: Timer?
    private let saves = SaveMirror()
    private let haptics = Haptics()

    private var appVersion: String {
        Bundle.main.object(forInfoDictionaryKey: "CFBundleShortVersionString") as? String ?? ""
    }
    private var buildId: String {
        appVersion + "." + (Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? "")
    }
    /// First launch of a new app version: start from a fresh copy of the site, in case an old one is stuck.
    private var needsReset: Bool { UserDefaults.standard.string(forKey: "resetFor") != buildId }

    /// Light status bar text, for dark themes (the page says: AndroidBridge.setBars).
    private var lightBar = false
    override var preferredStatusBarStyle: UIStatusBarStyle { lightBar ? .lightContent : .darkContent }

    override func viewDidLoad() {
        super.viewDidLoad()
        let content = WKUserContentController()
        content.add(WeakMessageHandler(self), name: "sd")
        content.addUserScript(WKUserScript(source: Self.bridgeScript(version: appVersion),
                                           injectionTime: .atDocumentStart, forMainFrameOnly: true))
        let config = WKWebViewConfiguration()
        config.userContentController = content
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.websiteDataStore = .default()

        web = WKWebView(frame: .zero, configuration: config)
        web.isOpaque = false
        // start in the colours of the theme that was on last time
        paintBars(UserDefaults.standard.string(forKey: "barColor") ?? "", light: UserDefaults.standard.bool(forKey: "barLight"))
        web.scrollView.bounces = false
        web.scrollView.showsVerticalScrollIndicator = false
        web.scrollView.showsHorizontalScrollIndicator = false
        web.allowsBackForwardNavigationGestures = false
        web.allowsLinkPreview = false
        web.navigationDelegate = self
        web.uiDelegate = self
        #if DEBUG
        if #available(iOS 16.4, *) { web.isInspectable = true } // Safari > Develop can inspect the page
        #endif

        // Below the status bar, down to the bottom edge: the page keeps its buttons clear of the home indicator
        // itself (env(safe-area-inset-bottom)), like the home-screen web app.
        web.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
        ])

        NotificationCenter.default.addObserver(self, selector: #selector(didBecomeActive),
                                               name: UIApplication.didBecomeActiveNotification, object: nil)

        // Launch argument -offline plays the bundled copy right away (for testing the fallback).
        if ProcessInfo.processInfo.arguments.contains("-offline") {
            useBundled()
        } else {
            loadLive(needsReset ? Self.resetURL : Self.liveURL)
        }
    }

    deinit {
        timer?.invalidate()
        NotificationCenter.default.removeObserver(self)
    }

    /// Paint what shows around the page (behind the status bar) in the theme's page colour, "#rrggbb".
    private func paintBars(_ hex: String, light: Bool) {
        var color = Self.paper
        if hex.count == 7, hex.hasPrefix("#"), let v = UInt32(hex.dropFirst(), radix: 16) {
            color = UIColor(red: CGFloat((v >> 16) & 0xFF) / 255, green: CGFloat((v >> 8) & 0xFF) / 255,
                            blue: CGFloat(v & 0xFF) / 255, alpha: 1)
        }
        view.backgroundColor = color
        web.backgroundColor = color
        web.scrollView.backgroundColor = color
        lightBar = light
        setNeedsStatusBarAppearanceUpdate()
    }

    // MARK: - Live site and bundled copy

    private func loadLive(_ url: URL) {
        log("loading \(url.absoluteString)")
        booted = false
        onBundled = false
        startTimer(liveTimeout)
        web.load(URLRequest(url: url))
    }

    /// The site is unreachable (offline on first run, site down): play the copy shipped inside the app.
    private func useBundled() {
        timer?.invalidate()
        if onBundled || booted { return }
        guard let index = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") else { return }
        onBundled = true
        log("playing the bundled copy")
        web.stopLoading()
        web.loadFileURL(index, allowingReadAccessTo: index.deletingLastPathComponent())
    }

    private func startTimer(_ seconds: TimeInterval) {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { [weak self] _ in self?.useBundled() }
    }

    private static func isLive(_ url: URL?) -> Bool {
        url?.scheme == "https" && url?.host == liveURL.host
    }

    @objc private func didBecomeActive() {
        // Back in the app: the page looks for a newer build (live) or for the site (bundled copy).
        web.evaluateJavaScript("window.SD && SD.resumed && SD.resumed()", completionHandler: nil)
    }

    // MARK: - WKNavigationDelegate

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        guard let url = action.request.url else { return decisionHandler(.cancel) }
        let inPage = url.scheme == "file" || url.scheme == "about" || url.scheme == "blob" || url.scheme == "data"
            || (Self.isLive(url) && !url.path.hasSuffix(".apk"))
        if inPage && action.targetFrame != nil { return decisionHandler(.allow) }
        // Anything else (other sites, mail links, the Android download) opens outside the app.
        if action.navigationType == .linkActivated || action.targetFrame == nil || action.targetFrame?.isMainFrame == true {
            UIApplication.shared.open(url)
        }
        decisionHandler(.cancel)
    }

    func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
                 decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if response.isForMainFrame, let http = response.response as? HTTPURLResponse,
           Self.isLive(http.url), http.statusCode >= 400 {
            decisionHandler(.cancel)
            useBundled()
            return
        }
        decisionHandler(.allow)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        // The site is answering (slow network, not offline): wait longer before giving up on it.
        if !booted && !onBundled && Self.isLive(webView.url) { startTimer(liveSlowTimeout) }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        failed(error)
    }

    private func failed(_ error: Error) {
        let e = error as NSError
        if e.domain == NSURLErrorDomain && e.code == NSURLErrorCancelled { return }
        if e.domain == "WebKitErrorDomain" && e.code == 102 { return } // load interrupted (cancelled by policy)
        if !onBundled { useBundled() }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // The page's process was ended in the background (memory): start again; saves are in storage.
        if onBundled { onBundled = false; useBundled() } else { loadLive(Self.liveURL) }
    }

    // MARK: - Bridge

    /// window.AndroidBridge for the page, with the same methods as the Android app's.
    private static func bridgeScript(version: String) -> String {
        let live = liveURL.absoluteString
        return """
        (function () {
          if (window.AndroidBridge) return;
          var post = function (m) { try { window.webkit.messageHandlers.sd.postMessage(m); } catch (e) {} };
          var ask = function (q) { try { return window.prompt('sd-bridge:' + q); } catch (e) { return null; } };
          window.AndroidBridge = {
            platform: 'ios',
            booted: function () { post({ fn: 'booted' }); },
            migrated: function () { post({ fn: 'migrated' }); },
            resetDone: function () { post({ fn: 'resetDone' }); },
            reloadLive: function () { post({ fn: 'reloadLive' }); },
            liveUrl: function () { return '\(live)'; },
            isBundled: function () { return location.protocol === 'file:'; },
            appVersion: function () { return '\(version)'; },
            storeDump: function () { return ask('storeDump') || '{}'; },
            storePut: function (k, v, ts) {
              post({ fn: 'storePut', k: String(k), v: v == null ? null : String(v), ts: ts == null ? null : String(ts) });
            },
            vibrate: function (ms) { post({ fn: 'vibrate', ms: Number(ms) || 10 }); },
            keepAwake: function (on) { post({ fn: 'keepAwake', on: !!on }); },
            setBars: function (color, light) { post({ fn: 'setBars', color: String(color), light: !!light }); }
          };
        })();
        """
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let m = message.body as? [String: Any], let fn = m["fn"] as? String else { return }
        switch fn {
        case "booted":
            // The game finished starting; cancels the fallback timer.
            booted = true
            timer?.invalidate()
            log("game started from \(web.url?.scheme ?? "?") (\(onBundled ? "bundled copy" : "live site"))")
            if ProcessInfo.processInfo.arguments.contains("-selftest") { selfTest() }
        case "migrated":
            loadLive(needsReset ? Self.resetURL : Self.liveURL)
        case "resetDone":
            UserDefaults.standard.set(buildId, forKey: "resetFor")
        case "reloadLive":
            // The bundled copy found the site reachable: switch to it (the page shows "Updated").
            loadLive(Self.resetURL)
        case "storePut":
            if let key = m["k"] as? String {
                saves.put(key, m["v"] as? String, ts: m["ts"] as? String)
                log("saved \(key)")
            }
        case "vibrate":
            haptics.buzz(ms: (m["ms"] as? NSNumber)?.doubleValue ?? 10)
        case "setBars":
            let color = m["color"] as? String ?? "", light = (m["light"] as? Bool) ?? false
            UserDefaults.standard.set(color, forKey: "barColor")
            UserDefaults.standard.set(light, forKey: "barLight")
            paintBars(color, light: light)
            log("bars \(color) \(light ? "light" : "dark") text")
        case "keepAwake":
            UIApplication.shared.isIdleTimerDisabled = (m["on"] as? Bool) ?? false
        default:
            break
        }
    }

    // MARK: - Checks (Debug builds log to the console; CI launches with -selftest and reads the log)

    private func log(_ text: String) {
        #if DEBUG
        NSLog("SpinDynasty: %@", text)
        #endif
    }

    /// Round trip through the bridge: the page writes a key, then reads the app's mirror back.
    private func selfTest() {
        let js = """
        (function () {
          var b = window.AndroidBridge;
          b.storePut('sd.selftest', 'ok-' + location.protocol, String(Date.now()));
          return [b.platform, b.appVersion(), b.isBundled(), document.title].join(' | ');
        })()
        """
        web.evaluateJavaScript(js) { [weak self] result, error in
            self?.log("selftest bridge: \(result.map { "\($0)" } ?? "error \(error.map { "\($0)" } ?? "")")")
            DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
                self?.web.evaluateJavaScript("JSON.parse(AndroidBridge.storeDump())['sd.selftest']") { r, e in
                    self?.log("selftest mirror: \(r.map { "\($0)" } ?? "error \(e.map { "\($0)" } ?? "")")")
                }
            }
        }
    }

    // MARK: - WKUIDelegate (prompt answers the bridge; alerts and confirms show natively)

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        if prompt == "sd-bridge:storeDump" {
            let dump = saves.dump()
            log("sent saves to the page (\(dump.count) bytes)")
            return completionHandler(dump)
        }
        let alert = UIAlertController(title: nil, message: prompt, preferredStyle: .alert)
        alert.addTextField { $0.text = defaultText }
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(nil) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(alert.textFields?.first?.text) })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler() })
        present(alert, animated: true)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
                 initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        let alert = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        alert.addAction(UIAlertAction(title: "Cancel", style: .cancel) { _ in completionHandler(false) })
        alert.addAction(UIAlertAction(title: "OK", style: .default) { _ in completionHandler(true) })
        present(alert, animated: true)
    }
}

/// Avoids the retain cycle between the web view's content controller and the view controller.
private final class WeakMessageHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ c: WKUserContentController, didReceive m: WKScriptMessage) {
        target?.userContentController(c, didReceive: m)
    }
}

/// The game's save keys (sd.*), mirrored to Application Support/saves.json.
final class SaveMirror {
    private var values: [String: String]
    private let file: URL

    init() {
        let dir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
        file = dir.appendingPathComponent("saves.json")
        values = (try? Data(contentsOf: file))
            .flatMap { try? JSONSerialization.jsonObject(with: $0) as? [String: String] } ?? [:]
    }

    /// All mirrored keys as a JSON object of strings.
    func dump() -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: values) else { return "{}" }
        return String(data: data, encoding: .utf8) ?? "{}"
    }

    /// Mirror one key (nil value = delete) and the save timestamp.
    func put(_ key: String, _ value: String?, ts: String?) {
        values[key] = value
        if let ts = ts { values["sd.ts"] = ts }
        if let data = try? JSONSerialization.data(withJSONObject: values) {
            try? data.write(to: file, options: .atomic)
        }
    }
}

/// Short taps for the game's buzz(ms): light under 10 ms, medium under 20, heavy above.
final class Haptics {
    private let light = UIImpactFeedbackGenerator(style: .light)
    private let medium = UIImpactFeedbackGenerator(style: .medium)
    private let heavy = UIImpactFeedbackGenerator(style: .heavy)

    func buzz(ms: Double) {
        let g = ms < 10 ? light : ms < 20 ? medium : heavy
        g.impactOccurred()
        g.prepare()
    }
}
