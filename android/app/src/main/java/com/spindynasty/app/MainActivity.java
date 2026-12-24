package com.spindynasty.app;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.Vibrator;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import org.json.JSONObject;

import java.util.Map;

/**
 * Hosts the game in a full-screen WebView.
 * The live copy is loaded from the game's website, so pushed changes show up the next time the app opens
 * (its service worker keeps an offline copy). If the site can't be reached and nothing is cached yet,
 * the copy bundled in the APK (assets/index.html) is used instead; that copy keeps checking for the site
 * and switches back to it (reloadLive) as soon as it answers. Every fresh start tries the site first.
 * The page also says which colour its theme needs around it (setBars).
 * Saves are mirrored to SharedPreferences so the live and bundled copies share one career.
 * Written without lambdas/AndroidX so it also builds with the plain SDK toolchain (tools/build_apk.sh).
 */
public class MainActivity extends Activity {
    private static final int BG = 0xFFECE3CF; // cream paper, matches the game
    static final String LIVE_URL = "https://coblsobr.github.io/spin-dynasty/";
    private static final String LIVE_HOST = Uri.parse(LIVE_URL).getHost();
    private static final String BUNDLED_URL = "file:///android_asset/index.html";
    private static final String MIGRATE_URL = "file:///android_asset/migrate.html";
    // Drops the site's cached copy and loads the latest build (keeps saves). Never cached itself, so it
    // always comes from the site, even when an old cached copy would otherwise keep being served.
    private static final String RESET_URL = LIVE_URL + "reset.html";
    private static final long LIVE_TIMEOUT_MS = 12000;      // no answer from the site at all
    private static final long LIVE_SLOW_TIMEOUT_MS = 30000; // the site answered; give the game time to load

    private WebView web;
    private FrameLayout root;
    private SharedPreferences saves;   // mirror of the game's localStorage (sd.* keys)
    private SharedPreferences prefs;   // shell state
    private final Handler ui = new Handler(Looper.getMainLooper());
    private boolean booted;            // the game page reported in (AndroidBridge.booted)
    private boolean onBundled;         // showing the APK's own copy
    private final Runnable liveTimeout = new Runnable() {
        @Override
        public void run() {
            useBundled();
        }
    };

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        saves = getSharedPreferences("saves", MODE_PRIVATE);
        prefs = getSharedPreferences("shell", MODE_PRIVATE);

        root = new FrameLayout(this);
        web = new WebView(this);
        // Start in the colours of the theme that was on last time (the page sends them: Bridge.setBars).
        paintBars(prefs.getInt("barColor", BG), prefs.getBoolean("barLightIcons", false));
        // Keep content clear of the status/navigation bars (Android 15+ draws edge-to-edge).
        root.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override
            public WindowInsets onApplyWindowInsets(View v, WindowInsets in) {
                v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(),
                        in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
                return in.consumeSystemWindowInsets();
            }
        });

        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        root.addView(web, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // seasons, Hall of Fame and records live in localStorage
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);                     // layout is designed for 100%
        s.setSupportZoom(false);
        s.setAllowContentAccess(false);

        web.addJavascriptInterface(new Bridge(), "AndroidBridge");
        web.setWebViewClient(new WebViewClient() {
            // The String overload is still invoked by the default WebResourceRequest overload on newer Android.
            @SuppressWarnings("deprecation")
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openExternally(Uri.parse(url));
            }

            @Override
            public void onPageCommitVisible(WebView view, String url) {
                // The site is answering (slow network, not offline): wait longer before giving up on it.
                if (!booted && !onBundled && isLive(Uri.parse(url))) {
                    ui.removeCallbacks(liveTimeout);
                    ui.postDelayed(liveTimeout, LIVE_SLOW_TIMEOUT_MS);
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest req, WebResourceError err) {
                if (req.isForMainFrame() && isLive(req.getUrl())) useBundled();
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest req, WebResourceResponse res) {
                if (req.isForMainFrame() && isLive(req.getUrl()) && res.getStatusCode() >= 400) useBundled();
            }
        });

        // Always start from the live site (never restore a page, which could pin an old bundled copy).
        // Saves live in localStorage + the mirror, so nothing is lost by starting fresh.
        // First launch after updating from 1.1 (bundled-only): copy its saves into the shared mirror first.
        // First launch of a new app version: start from a fresh copy of the site, in case an old one is stuck.
        if (!prefs.getBoolean("migrated", false)) web.loadUrl(MIGRATE_URL);
        else loadLive(needsReset() ? RESET_URL : LIVE_URL);
    }

    /** Paint what shows around the page (behind the status and navigation bars) and pick readable icons for it. */
    @SuppressWarnings("deprecation")
    private void paintBars(int color, boolean lightIcons) {
        getWindow().setBackgroundDrawable(new ColorDrawable(color));
        root.setBackgroundColor(color);
        web.setBackgroundColor(color);
        int flags = lightIcons ? 0 : View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        getWindow().setStatusBarColor(color);
        if (Build.VERSION.SDK_INT >= 26) {
            if (!lightIcons) flags |= 0x10; // View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR (API 26)
            getWindow().setNavigationBarColor(color);
        }
        getWindow().getDecorView().setSystemUiVisibility(flags);
    }

    @SuppressWarnings("deprecation")
    private int versionCode() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode;
        } catch (Exception e) {
            return 0;
        }
    }

    private boolean needsReset() {
        return prefs.getInt("resetFor", 0) != versionCode();
    }

    private void loadLive(String url) {
        booted = false;
        onBundled = false;
        ui.removeCallbacks(liveTimeout);
        ui.postDelayed(liveTimeout, LIVE_TIMEOUT_MS);
        web.loadUrl(url);
    }

    /** The site is unreachable (offline on first run, site down): play the copy shipped inside the APK. */
    private void useBundled() {
        ui.removeCallbacks(liveTimeout);
        if (onBundled || booted || web == null) return;
        onBundled = true;
        web.stopLoading();
        web.loadUrl(BUNDLED_URL);
    }

    private static boolean isLive(Uri uri) {
        return uri != null && "https".equals(uri.getScheme()) && LIVE_HOST.equals(uri.getHost());
    }

    private boolean openExternally(Uri uri) {
        String path = uri.getPath() == null ? "" : uri.getPath();
        if ("file".equals(uri.getScheme())) return false;
        if (isLive(uri) && !path.endsWith(".apk")) return false; // pages of the game's own site stay in-app
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (Exception ignored) {
        }
        return true;
    }

    @Override
    public void onBackPressed() {
        // Let the game handle back (close sheets, leave screens); exit only from the home screen.
        web.evaluateJavascript("(window.SD && SD.onBack && SD.onBack()) ? 'y' : 'n'", new ValueCallback<String>() {
            @Override
            public void onReceiveValue(String v) {
                if (v == null || !v.contains("y")) finish();
            }
        });
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        // Back in the app: the page looks for a newer build (live) or for the site (bundled copy).
        web.evaluateJavascript("window.SD && SD.resumed && SD.resumed()", null);
    }

    @Override
    protected void onDestroy() {
        ui.removeCallbacks(liveTimeout);
        if (web != null) {
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    /** Exposed to JavaScript as window.AndroidBridge. Called on a background thread. */
    public class Bridge {
        /** The game finished starting; cancels the fallback timer. */
        @JavascriptInterface
        public void booted() {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    booted = true;
                    ui.removeCallbacks(liveTimeout);
                }
            });
        }

        /** Done copying 1.1 saves (migrate.html): go to the live site. */
        @JavascriptInterface
        public void migrated() {
            prefs.edit().putBoolean("migrated", true).apply();
            ui.post(new Runnable() {
                @Override
                public void run() {
                    if (web != null) loadLive(needsReset() ? RESET_URL : LIVE_URL);
                }
            });
        }

        /** reset.html cleared the cached copy (done once per app version). */
        @JavascriptInterface
        public void resetDone() {
            prefs.edit().putInt("resetFor", versionCode()).apply();
        }

        /** The bundled copy found the site reachable: switch to it (the page shows "Updated"). */
        @JavascriptInterface
        public void reloadLive() {
            ui.post(new Runnable() {
                @Override
                public void run() {
                    if (web != null) loadLive(RESET_URL);
                }
            });
        }

        /** The theme's page colour (#rrggbb), for the strips behind the phone's own bars. */
        @JavascriptInterface
        public void setBars(String color, final boolean lightIcons) {
            final int c;
            try {
                c = android.graphics.Color.parseColor(color);
            } catch (Exception e) {
                return;
            }
            prefs.edit().putInt("barColor", c).putBoolean("barLightIcons", lightIcons).apply();
            ui.post(new Runnable() {
                @Override
                public void run() {
                    if (web != null) paintBars(c, lightIcons);
                }
            });
        }

        @JavascriptInterface
        public String liveUrl() {
            return LIVE_URL;
        }

        @JavascriptInterface
        public boolean isBundled() {
            return onBundled;
        }

        @JavascriptInterface
        public String appVersion() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "";
            }
        }

        /** All mirrored save keys as a JSON object of strings. */
        @JavascriptInterface
        public String storeDump() {
            JSONObject o = new JSONObject();
            try {
                for (Map.Entry<String, ?> e : saves.getAll().entrySet()) {
                    if (e.getValue() instanceof String) o.put(e.getKey(), e.getValue());
                }
            } catch (Exception ignored) {
            }
            return o.toString();
        }

        /** Mirror one key (null value = delete) and the save timestamp. */
        @JavascriptInterface
        public void storePut(String key, String value, String ts) {
            if (key == null) return;
            SharedPreferences.Editor ed = saves.edit();
            if (value == null) ed.remove(key);
            else ed.putString(key, value);
            if (ts != null) ed.putString("sd.ts", ts);
            ed.apply();
        }

        @JavascriptInterface
        public void vibrate(long ms) {
            try {
                Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                if (v != null && v.hasVibrator()) v.vibrate(Math.max(1, Math.min(ms, 400)));
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void keepAwake(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }
    }
}
