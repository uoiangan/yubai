package cn.yubai.ledger.community;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Insets;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.OperationCanceledException;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.view.*;
import android.webkit.*;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.*;
import java.nio.ByteBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CharsetDecoder;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Pattern;

public class Main extends Activity {
    // Keeping .Main as the default alias preserves the pre-0.3 launcher component.
    // The shared activity and text-share target remain enabled for every icon.
    public static final class Host extends Main {}

    private static final String[] MARK_IDS = {"leap", "shoal", "dawn", "ledger", "loop", "classic"};
    private static final String[] LAUNCHERS = {"Main", "IconShoal", "IconDawn", "IconLedger", "IconLoop", "IconClassic"};
    private static final String INDEX = "https://appassets.androidplatform.net/assets/index.html";
    private static final String ART_PREFIX = "https://appassets.androidplatform.net/assets/art/";
    private static final Pattern ART_FILE = Pattern.compile("[a-z0-9_-]+\\.(png|jpg|webp|svg)");
    private static final Map<String, String> NO_STORE_HEADERS = Collections.singletonMap("Cache-Control", "no-store");
    private static final Map<String, String> IMMUTABLE_HEADERS = Collections.singletonMap("Cache-Control", "public, max-age=31536000, immutable");

    // Splash cover preserves 03 跃白定稿 paper (#FFFBF5); post-launch theme colors align with R1 --bg tokens.
    private static final int SPLASH_PAPER = Color.parseColor("#FFFBF5");
    private static final int LIGHT_BG = Color.parseColor("#edf1f6");
    private static final int DARK_BG = Color.parseColor("#121a26");

    private static final int COVER = 42;
    private static final int BACKUP_EXPORT = 43;
    private static final int BACKUP_IMPORT = 44;
    private static final int MAX_PHOTO_DATA_URI_CHARS = 420000;
    private static final int MAX_BACKUP_BYTES = 12 * 1024 * 1024;
    private static final long BACKUP_IO_TIMEOUT_MS = 30000L;
    private static final long RENDER_CRASH_WINDOW_MS = 10000L;
    private static final int MAX_RENDER_AUTO_RECOVERIES = 2;
    private static final int[] PHOTO_QUALITIES = {81, 72, 62, 52, 42};

    private static final String STATE_REQUESTING_COVER = "yubai.requestingCover";
    private static final String STATE_COVER_TOKEN = "yubai.coverToken";
    private static final String STATE_BACKUP_AWAITING_PICKER = "yubai.backupAwaitingPicker";
    private static final String STATE_BACKUP_MODE = "yubai.backupMode";
    private static final String STATE_BACKUP_NAME = "yubai.backupName";
    private static final String STATE_SHARE_CONSUMED = "yubai.shareConsumed";
    private static final String PREF_APPEARANCE = "appearance_mode";

    private static final class DirectByteArrayOutputStream extends ByteArrayOutputStream {
        DirectByteArrayOutputStream(int size) { super(size); }
        byte[] rawBuffer() { return buf; }
    }

    private static ThreadPoolExecutor createPool(int maxThreads, long keepAliveSec, String prefix) {
        final AtomicInteger seq = new AtomicInteger(1);
        ThreadPoolExecutor pool = new ThreadPoolExecutor(
            maxThreads, maxThreads, keepAliveSec, TimeUnit.SECONDS,
            new LinkedBlockingQueue<>(),
            r -> {
                Thread t = new Thread(r, prefix + "-" + seq.getAndIncrement());
                t.setDaemon(true);
                return t;
            }
        );
        pool.allowCoreThreadTimeOut(true);
        return pool;
    }

    private static void cancelDetached(Api.Call call) {
        if (call != null) call.cancelAsync();
    }

    private static String jsQuote(String s) {
        return JSONObject.quote(s == null ? "" : s)
            .replace("\u2028", "\\u2028")
            .replace("\u2029", "\\u2029");
    }

    private static String escapeJsJson(String json) {
        return json.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029");
    }

    private static String sanitizeFilename(String name) {
        String cleaned = name == null ? "" : name.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", "_").trim();
        while (cleaned.startsWith(".")) cleaned = cleaned.substring(1).trim();
        if (cleaned.isEmpty()) cleaned = "yubai-backup.json";
        if (cleaned.length() > 96) cleaned = cleaned.substring(0, 96);
        if (!cleaned.toLowerCase(Locale.ROOT).endsWith(".json")) cleaned = cleaned + ".json";
        return cleaned;
    }

    private static String buildBackupPayloadJson(boolean ok, String mode, String name, String content, String reason, String message) {
        String safeMode = mode == null ? "" : mode;
        try {
            JSONObject obj = new JSONObject();
            obj.put("ok", ok);
            obj.put("mode", safeMode);
            obj.put("name", name == null ? "" : name);
            if ("import".equals(safeMode) || content != null) obj.put("content", content == null ? "" : content);
            obj.put("reason", reason == null ? "" : reason);
            obj.put("message", message == null ? "" : message);
            return escapeJsJson(obj.toString());
        } catch (JSONException e) {
            android.util.Log.e("YuBai", "Backup result serialization failed", e);
            return "{\"ok\":false,\"mode\":" + jsQuote(safeMode)
                + ",\"name\":\"\",\"reason\":\"io\",\"message\":\"备份结果序列化失败，请重试\"}";
        }
    }

    private ComponentName alias(int i) {
        return new ComponentName(getPackageName(), getPackageName() + "." + LAUNCHERS[i]);
    }

    private void setModernLauncher(int desired, PackageManager pm) {
        ArrayList<PackageManager.ComponentEnabledSetting> changes = new ArrayList<>();
        for (int i = 0; i < LAUNCHERS.length; i++) {
            int state = i == desired ? PackageManager.COMPONENT_ENABLED_STATE_ENABLED : PackageManager.COMPONENT_ENABLED_STATE_DISABLED;
            changes.add(new PackageManager.ComponentEnabledSetting(alias(i), state, PackageManager.DONT_KILL_APP));
        }
        pm.setComponentEnabledSettings(changes);
    }

    private void setLegacyLauncher(int desired, PackageManager pm) {
        // Enable first. An OEM rejecting the second step cannot hide every launcher.
        pm.setComponentEnabledSetting(alias(desired), PackageManager.COMPONENT_ENABLED_STATE_ENABLED, PackageManager.DONT_KILL_APP);
        for (int i = 0; i < LAUNCHERS.length; i++) if (i != desired) {
            pm.setComponentEnabledSetting(alias(i), PackageManager.COMPONENT_ENABLED_STATE_DISABLED, PackageManager.DONT_KILL_APP);
        }
    }

    private final ExecutorService ioWorker = createPool(2, 30, "YubaiIO");
    private final ExecutorService netPool = createPool(4, 30, "YubaiNet");
    private final AtomicReference<Api.Call> activeRequest = new AtomicReference<>();
    private final AtomicReference<Api.Call> activeQuotes = new AtomicReference<>();
    private final AtomicReference<CancellationSignal> activeBackupSignal = new AtomicReference<>();
    private final AtomicReference<Closeable> activeBackupCloseable = new AtomicReference<>();

    private WebView web;
    private ProviderStore providers;
    private FrameLayout root;
    private boolean ready;
    private FrameLayout launchCover, webArea;
    private LeapView intro;
    private boolean introFinished, canLand, landingReady, firstFrame, coverFading;
    private boolean opening = true, interruptedLaunch;
    private volatile boolean nativeLaunch;
    private volatile boolean systemNight;
    private boolean night;
    private ColorDrawable windowSurface;
    private String shared;
    private boolean clippedShare;
    private boolean shareConsumed;
    private Object backCallback;
    private Runnable pendingThemeSync;
    private boolean cacheChecked;
    private boolean activityStarted;
    private boolean pendingWebRecreate;
    private TextView reloadHint, pageError;
    private int renderCrashCount;
    private long lastRenderCrashMs;

    private boolean requestingCover;
    private int coverToken;
    private String pendingCoverJs;

    private boolean backupAwaitingPicker;
    private boolean backupRunningIo;
    private String pendingBackupMode;
    private String pendingBackupName;
    private byte[] pendingExportBytes;
    private String pendingBackupJs;

    // Keep the WebView full-window. Only the page's controls use these insets.
    // The snapshot also covers a first load where Android dispatched them before JS was ready.
    private volatile String safeArea = "[0,0,0,0,0]";
    @SuppressWarnings("deprecation")
    private static final int EDGE_FLAGS = View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION;

    @SuppressWarnings("deprecation")
    private WindowInsets applyInsets(View view, WindowInsets in) {
        int left, top, right, bottom, keyboard;
        WindowInsets child;
        if (Build.VERSION.SDK_INT >= 30) {
            int bars = WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout();
            Insets safe = in.getInsets(bars);
            left = safe.left;
            top = safe.top;
            right = safe.right;
            bottom = safe.bottom;
            keyboard = in.isVisible(WindowInsets.Type.ime()) ? in.getInsets(WindowInsets.Type.ime()).bottom : 0;
            // Never apply a second safe area in Chromium. Dispatch zeros even when the IME closes.
            child = new WindowInsets.Builder(in).setInsets(bars | WindowInsets.Type.ime(), Insets.NONE)
                .setDisplayCutout(null).build();
        } else {
            Insets safe = in.getSystemWindowInsets();
            DisplayCutout cut = in.getDisplayCutout();
            left = Math.max(safe.left, cut == null ? 0 : cut.getSafeInsetLeft());
            right = Math.max(safe.right, cut == null ? 0 : cut.getSafeInsetRight());
            top = Math.max(safe.top, cut == null ? 0 : cut.getSafeInsetTop());
            int stable = in.getStableInsetBottom();
            keyboard = safe.bottom > stable + Math.round(64 * getResources().getDisplayMetrics().density) ? safe.bottom : 0;
            bottom = Math.max(keyboard > 0 ? stable : safe.bottom, cut == null ? 0 : cut.getSafeInsetBottom());
            child = new WindowInsets.Builder(in).setSystemWindowInsets(Insets.NONE).setDisplayCutout(null).build();
        }
        String next = "[" + left + "," + top + "," + right + "," + bottom + "," + keyboard + "]";
        if (!next.equals(safeArea)) {
            safeArea = next;
            if (web != null && ready) web.evaluateJavascript("window.yubaiInsets(..." + next + ")", null);
        }
        return child;
    }

    @SuppressLint("SetJavaScriptEnabled")
    @SuppressWarnings("deprecation")
    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        systemNight = isNightMode(getResources().getConfiguration());
        String appearance = savedAppearance();
        night = "dark".equals(appearance) || ("auto".equals(appearance) && systemNight);
        providers = new ProviderStore(getNoBackupFilesDir());
        if (saved != null) {
            requestingCover = saved.getBoolean(STATE_REQUESTING_COVER, false);
            coverToken = saved.getInt(STATE_COVER_TOKEN, 0);
            backupAwaitingPicker = saved.getBoolean(STATE_BACKUP_AWAITING_PICKER, false);
            pendingBackupMode = saved.getString(STATE_BACKUP_MODE, null);
            pendingBackupName = saved.getString(STATE_BACKUP_NAME, null);
            shareConsumed = saved.getBoolean(STATE_SHARE_CONSUMED, false);
        }
        Window w = getWindow();
        if (Build.VERSION.SDK_INT < 35) {
            w.setStatusBarColor(Color.TRANSPARENT);
            w.setNavigationBarColor(Color.TRANSPARENT);
            w.setNavigationBarDividerColor(Color.TRANSPARENT);
        }
        w.setStatusBarContrastEnforced(false);
        w.setNavigationBarContrastEnforced(false);
        if (Build.VERSION.SDK_INT >= 30) {
            w.setDecorFitsSystemWindows(false);
            WindowManager.LayoutParams params = w.getAttributes();
            params.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS;
            w.setAttributes(params);
        } else {
            w.getDecorView().setSystemUiVisibility(EDGE_FLAGS | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        }
        root = new FrameLayout(this);
        webArea = new FrameLayout(this);
        root.addView(webArea, new FrameLayout.LayoutParams(-1, -1));
        launchCover = new FrameLayout(this);
        root.addView(launchCover, new FrameLayout.LayoutParams(-1, -1));
        if (saved == null && !Intent.ACTION_SEND.equals(getIntent().getAction())) {
            launchCover.setBackgroundColor(SPLASH_PAPER);
            root.setBackgroundColor(SPLASH_PAPER);
            nativeLaunch = true;
            intro = new LeapView(this, ioWorker,
                () -> { canLand = true; revealWhenReady(); },
                this::finishIntro);
            launchCover.addView(intro, new FrameLayout.LayoutParams(-1, -1));
        } else {
            introFinished = true;
            launchCover.setBackgroundColor(night ? DARK_BG : LIGHT_BG);
        }
        setContentView(root);
        if (!nativeLaunch) setThemeColors(night);
        root.setOnApplyWindowInsetsListener(this::applyInsets);
        root.requestApplyInsets();

        initWebView(intro != null && !intro.skipped());
        if (!shareConsumed) accept(getIntent());
        if (Build.VERSION.SDK_INT >= 33) {
            OnBackInvokedCallback cb = this::handleBack;
            backCallback = cb;
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, cb);
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private void initWebView(boolean hideDuringIntro) {
        ready = false;
        clearReloadHint();
        pageError = null;
        webArea.removeAllViews();
        WebView v = new WebView(this);
        web = v;
        if (hideDuringIntro) v.setVisibility(View.INVISIBLE);
        int bg = nativeLaunch ? SPLASH_PAPER : (night ? DARK_BG : LIGHT_BG);
        v.setBackgroundColor(bg);
        webArea.addView(v, new FrameLayout.LayoutParams(-1, -1));

        v.setOverScrollMode(View.OVER_SCROLL_NEVER);
        v.setVerticalScrollBarEnabled(false);
        v.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO_EXCLUDE_DESCENDANTS);
        WebSettings s = v.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        s.setCacheMode(WebSettings.LOAD_DEFAULT);
        s.setSupportMultipleWindows(false);
        CookieManager.getInstance().setAcceptCookie(false);
        v.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) { return true; }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                final String method = req.getMethod();
                final String url = req.getUrl().toString();
                if (req.isForMainFrame() && "GET".equals(method) && INDEX.equals(url)) {
                    try {
                        return new WebResourceResponse("text/html", "UTF-8", 200, "OK",
                            NO_STORE_HEADERS, getAssets().open("index.html"));
                    } catch (IOException problem) {
                        android.util.Log.e("YuBai", "Missing packaged page", problem);
                        return new WebResourceResponse("text/plain", "UTF-8", 500, "Missing packaged page",
                            NO_STORE_HEADERS, new ByteArrayInputStream(new byte[0]));
                    }
                }
                if (!req.isForMainFrame() && "GET".equals(method) && url.startsWith(ART_PREFIX)) {
                    String filename = url.substring(ART_PREFIX.length());
                    if (ART_FILE.matcher(filename).matches()) {
                        String mime = filename.endsWith(".svg") ? "image/svg+xml"
                            : filename.endsWith(".png") ? "image/png"
                            : filename.endsWith(".jpg") ? "image/jpeg" : "image/webp";
                        String enc = filename.endsWith(".svg") ? "UTF-8" : null;
                        try {
                            return new WebResourceResponse(mime, enc, 200, "OK",
                                IMMUTABLE_HEADERS, getAssets().open("art/" + filename));
                        } catch (IOException e) {
                            return new WebResourceResponse("text/plain", "UTF-8", 404, "Missing local image",
                                NO_STORE_HEADERS, new ByteArrayInputStream(new byte[0]));
                        }
                    }
                }
                return new WebResourceResponse("text/plain", "UTF-8", 403, "Forbidden",
                    NO_STORE_HEADERS, new ByteArrayInputStream(new byte[0]));
            }

            @Override public void onPageFinished(WebView view, String url) {
                if (view != web || !INDEX.equals(url)) return;
                view.evaluateJavascript("!!(window.yubaiBack && window.YubaiLeap && document.querySelector('#main .hero'))", loaded -> {
                    if (web != view) return;
                    if (!"true".equals(loaded)) {
                        showFatalPageError("鱼白未能加载，请检查系统 WebView 版本后重试。", false);
                        return;
                    }
                    ready = true;
                    view.evaluateJavascript("window.yubaiSystemTheme(" + systemNight + ")", null);
                    web.evaluateJavascript("window.yubaiInsets(..." + safeArea + ")", null);
                    deliver();
                    flushPendingResults();
                    revealWhenReady();
                    if (reloadHint != null && reloadHint.getParent() == webArea) {
                        view.postVisualStateCallback(2, new WebView.VisualStateCallback() {
                            @Override public void onComplete(long id) {
                                if (web == view) clearReloadHint();
                            }
                        });
                    }
                });
            }

            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                android.util.Log.w("YuBai", "WebView render process gone: didCrash="
                    + (detail != null && detail.didCrash())
                    + " priority=" + (detail == null ? -1 : detail.rendererPriorityAtExit()));
                if (view != web) return true;
                ready = false;
                clearReloadHint();
                cancelPendingThemeSync();
                cancelDetached(activeRequest.getAndSet(null));
                cancelDetached(activeQuotes.getAndSet(null));
                getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
                if (intro != null) { intro.release(); intro = null; }
                nativeLaunch = false;
                if (launchCover != null && root != null) {
                    launchCover.animate().cancel();
                    if (launchCover.getParent() == root) root.removeView(launchCover);
                    launchCover = null;
                }
                view.removeJavascriptInterface("Yubai");
                view.setWebViewClient(new WebViewClient());
                webArea.removeView(view);
                view.destroy();
                web = null;

                if (isFinishing() || isDestroyed()) return true;
                long nowMs = SystemClock.uptimeMillis();
                if (nowMs - lastRenderCrashMs > RENDER_CRASH_WINDOW_MS) renderCrashCount = 0;
                lastRenderCrashMs = nowMs;
                renderCrashCount++;
                setThemeColors(night);
                if (renderCrashCount <= MAX_RENDER_AUTO_RECOVERIES) {
                    opening = false;
                    introFinished = true;
                    if (activityStarted) {
                        initWebView(false);
                    } else {
                        pendingWebRecreate = true;
                    }
                } else {
                    showFatalPageError("页面渲染进程异常终止，点按此处重新加载鱼白。", true);
                }
                return true;
            }
        });
        v.addJavascriptInterface(new AppBridge(), "Yubai");
        if (!cacheChecked) {
            cacheChecked = true;
            clearArtCacheIfUpgraded(v);
        }
        v.loadUrl(INDEX);
        if (!nativeLaunch) scheduleLoadHint(v);
    }

    private void scheduleLoadHint(WebView page) {
        // The unillustrated launch cover stays up until the first committed
        // frame. A renderer replacement uses webArea and has no such cover.
        final FrameLayout cover = launchCover;
        page.postDelayed(() -> {
            if (page != web || page.getParent() != webArea || isFinishing() || isDestroyed()
                    || pageError != null || reloadHint != null || launchCover != cover
                    || (cover == null ? ready : coverFading)) return;
            showLoadHint(cover);
        }, 350);
    }

    private void showLoadHint(FrameLayout cover) {
        reloadHint = new TextView(Main.this);
        reloadHint.setGravity(Gravity.CENTER);
        reloadHint.setTextSize(15);
        reloadHint.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        reloadHint.setText(cover == null ? "正在重新加载鱼白…" : "正在打开鱼白…");
        paintReloadHint(night);
        (cover == null ? webArea : cover).addView(reloadHint, new FrameLayout.LayoutParams(-1, -1));
    }

    private void paintReloadHint(boolean dark) {
        if (reloadHint == null) return;
        reloadHint.setTextColor(dark ? Color.parseColor("#BAC9DF") : Color.parseColor("#465E79"));
        reloadHint.setBackgroundColor(dark ? DARK_BG : LIGHT_BG);
    }

    private void clearReloadHint() {
        if (reloadHint == null) return;
        if (reloadHint.getParent() instanceof FrameLayout) {
            ((FrameLayout) reloadHint.getParent()).removeView(reloadHint);
        }
        reloadHint = null;
    }

    private void showFatalPageError(String message, boolean allowTapReload) {
        ready = false;
        clearReloadHint();
        nativeLaunch = false;
        if (intro != null) { intro.release(); intro = null; }
        final TextView tv = new TextView(Main.this);
        tv.setGravity(Gravity.CENTER);
        tv.setPadding(64, 64, 64, 64);
        pageError = tv;
        applyWindowAppearance(night);
        tv.setTextSize(16);
        tv.setText(message);
        if (allowTapReload) {
            tv.setOnClickListener(view -> {
                if (isFinishing() || isDestroyed()) return;
                renderCrashCount = 0;
                initWebView(false);
            });
        }
        FrameLayout target = launchCover != null ? launchCover : webArea;
        if (target != null) {
            target.removeAllViews();
            target.addView(tv, new FrameLayout.LayoutParams(-1, -1));
        }
    }

    private void flushPendingResults() {
        if (!ready || web == null) return;
        if (pendingCoverJs != null) {
            String js = pendingCoverJs;
            pendingCoverJs = null;
            web.evaluateJavascript(js, null);
        }
        if (pendingBackupJs != null) {
            String js = pendingBackupJs;
            pendingBackupJs = null;
            web.evaluateJavascript(js, null);
        }
    }

    @Override protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        outState.putBoolean(STATE_REQUESTING_COVER, requestingCover);
        outState.putInt(STATE_COVER_TOKEN, coverToken);
        outState.putBoolean(STATE_BACKUP_AWAITING_PICKER, backupAwaitingPicker);
        outState.putString(STATE_BACKUP_MODE, pendingBackupMode);
        outState.putString(STATE_BACKUP_NAME, pendingBackupName);
        outState.putBoolean(STATE_SHARE_CONSUMED, shareConsumed);
    }

    private void finishIntro() {
        introFinished = true;
        if (intro != null && intro.skipped() && launchCover != null && !coverFading) {
            // The animation may have ended before a late tap. Its SurfaceView
            // is drawn above the window, so recoloring the container alone
            // would leave the artwork on the screen.
            intro.release();
            launchCover.removeView(intro);
            intro = null;
            nativeLaunch = false;
            interruptedLaunch = true;
            final boolean prepared = firstFrame;
            firstFrame = landingReady = false;
            applyWindowAppearance(night);
            if (!prepared && web != null) {
                // Submit the themed cover before starting the expensive first
                // WebView draw. A delayed TextView can miss that frame entirely.
                final WebView page = web;
                final FrameLayout cover = launchCover;
                opening = false;
                showLoadHint(cover);
                afterWindowFrame(() -> {
                    if (web != page || launchCover != cover || pageError != null) return;
                    opening = true;
                    revealWhenReady();
                });
                return;
            }
            opening = true;
        }
        revealWhenReady();
    }

    private void revealWhenReady() {
        if (!ready || web == null || launchCover == null || (!canLand && !introFinished)) return;
        if (!opening) {
            if (firstFrame && introFinished) fadeCover();
            return;
        }
        opening = false;
        if (intro != null || interruptedLaunch) {
            // A skip can arrive while the page is preparing a paper landing.
            // Discard the old callback and release that landing under cover.
            final WebView page = web;
            final LeapView artwork = intro;
            page.setVisibility(View.VISIBLE);
            String prepare = interruptedLaunch
                    ? "window.yubaiLand(true);window.yubaiPrepareLanding(false)"
                    : "window.yubaiPrepareLanding(true)";
            page.evaluateJavascript(prepare, ok -> {
                if (web != page || intro != artwork || launchCover == null) return;
                landingReady = "true".equals(ok);
                commitFirstFrame();
            });
        } else {
            commitFirstFrame();
        }
    }

    private void commitFirstFrame() {
        if (web == null || root == null) return;
        final WebView page = web;
        final LeapView artwork = intro;
        final Runnable committed = () -> {
            if (web == page && intro == artwork && launchCover != null) frameCommitted();
        };
        page.postVisualStateCallback(1, new WebView.VisualStateCallback() {
            @Override public void onComplete(long requestId) {
                if (web != page || intro != artwork || root == null || launchCover == null) return;
                page.setVisibility(View.VISIBLE);
                // Hold the supplied final artwork until the first home frame is actually submitted.
                afterWindowFrame(committed);
            }
        });
    }

    private void afterWindowFrame(Runnable committed) {
        final View target = root;
        if (target.isHardwareAccelerated()) {
            target.getViewTreeObserver().registerFrameCommitCallback(() -> {
                if (target == root) target.post(committed);
            });
            target.invalidate();
        } else {
            target.postOnAnimation(committed);
        }
    }

    private void frameCommitted() {
        firstFrame = true;
        if (introFinished) fadeCover();
    }

    private void cancelPendingThemeSync() {
        if (root != null && pendingThemeSync != null) {
            root.removeCallbacks(pendingThemeSync);
        }
        pendingThemeSync = null;
    }

    private void fadeCover() {
        if (web == null || launchCover == null || coverFading) return;
        coverFading = true;
        clearReloadHint();
        final FrameLayout cover = launchCover;
        final boolean skip = intro == null || intro.skipped();
        if (landingReady) {
            nativeLaunch = false;
            if (intro != null) { intro.release(); intro = null; }
            root.removeView(cover);
            launchCover = null;
            web.evaluateJavascript("window.yubaiLand(" + skip + ")", null);
            cancelPendingThemeSync();
            if (night && !skip) {
                // The landing artwork still wants dark icons for a moment.
                // The surfaces underneath must already match the first frame.
                paintThemeSurfaces(night);
                pendingThemeSync = () -> {
                    pendingThemeSync = null;
                    if (web != null) setSystemBarAppearance(night);
                };
                root.postDelayed(pendingThemeSync, 405);
            } else {
                setThemeColors(night);
            }
            return;
        }
        cancelPendingThemeSync();
        nativeLaunch = false;
        if (intro != null) {
            // SurfaceView does not follow parent View alpha; detach it cleanly before fading the paper cover.
            intro.release();
            cover.removeView(intro);
            intro = null;
        }
        if (skip || !android.animation.ValueAnimator.areAnimatorsEnabled()) {
            root.removeView(cover);
            launchCover = null;
            setThemeColors(night);
            return;
        }
        setThemeColors(night);
        cover.animate().alpha(0f).setDuration(90).withEndAction(() -> {
            if (root != null && cover.getParent() == root) root.removeView(cover);
            if (launchCover == cover) launchCover = null;
        }).start();
    }

    @SuppressWarnings("deprecation")
    private android.content.pm.PackageInfo getPackageInfoLegacy() throws PackageManager.NameNotFoundException {
        return getPackageManager().getPackageInfo(getPackageName(), 0);
    }

    private void clearArtCacheIfUpgraded(WebView v) {
        try {
            long currentVersion = (Build.VERSION.SDK_INT >= 33
                ? getPackageManager().getPackageInfo(getPackageName(), PackageManager.PackageInfoFlags.of(0))
                : getPackageInfoLegacy()).getLongVersionCode();
            android.content.SharedPreferences prefs = getPreferences(MODE_PRIVATE);
            long cachedVersion = prefs.getLong("art_cache_ver", -1L);
            if (cachedVersion != currentVersion) {
                v.clearCache(true);
                prefs.edit().putLong("art_cache_ver", currentVersion).apply();
            }
        } catch (PackageManager.NameNotFoundException | RuntimeException e) {
            android.util.Log.w("YuBai", "Could not verify asset cache version", e);
            v.clearCache(true);
        }
    }

    private void chooseCover(int token) {
        if (!ready) return;
        if (requestingCover) {
            coverResult(null, "", token);
            return;
        }
        Intent intent;
        if (Build.VERSION.SDK_INT >= 33) intent = new Intent(MediaStore.ACTION_PICK_IMAGES);
        else intent = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType("image/*");
        try {
            requestingCover = true;
            coverToken = token;
            startActivityForResult(intent, COVER);
        } catch (ActivityNotFoundException error) {
            requestingCover = false;
            coverResult(null, "系统图片选择器不可用", token);
        } catch (RuntimeException error) {
            android.util.Log.w("YuBai", "Could not open image picker", error);
            requestingCover = false;
            coverResult(null, "无法打开系统图片选择器，请重试", token);
        }
    }

    private void coverResult(String uri, String error, int token) {
        String script = "window.yubaiPhoto(" + (uri == null ? "null" : jsQuote(uri)) + "," + jsQuote(error) + "," + token + ")";
        if (ready && web != null) {
            web.evaluateJavascript(script, null);
        } else {
            pendingCoverJs = script;
        }
    }

    private boolean isBackupBusy() {
        return backupAwaitingPicker || backupRunningIo;
    }

    private void clearBackupState() {
        backupAwaitingPicker = false;
        backupRunningIo = false;
        pendingBackupMode = null;
        pendingBackupName = null;
        pendingExportBytes = null;
    }

    private void abortActiveBackupIo() {
        CancellationSignal sig = activeBackupSignal.getAndSet(null);
        if (sig != null) {
            try { sig.cancel(); } catch (RuntimeException e) {
                android.util.Log.w("YuBai", "Failed cancelling SAF signal", e);
            }
        }
        Closeable closeable = activeBackupCloseable.getAndSet(null);
        if (closeable != null) {
            Api.closeAsync(() -> {
                try { closeable.close(); } catch (IOException | RuntimeException e) {
                    android.util.Log.w("YuBai", "Failed closing active SAF stream", e);
                }
            });
        }
    }

    private void deliverBackupPayloadJson(String payloadJson) {
        String script = "window.yubaiBackupResult&&window.yubaiBackupResult(" + payloadJson + ")";
        if (ready && web != null) {
            web.evaluateJavascript(script, null);
        } else {
            pendingBackupJs = script;
        }
    }

    private void deliverBackupResult(boolean ok, String mode, String name, String content, String reason, String message) {
        deliverBackupPayloadJson(buildBackupPayloadJson(ok, mode, name, content, reason, message));
    }

    private String queryDisplayName(Uri uri, String fallback, CancellationSignal signal) {
        Cursor cursor = null;
        try {
            cursor = getContentResolver().query(uri, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null, signal);
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                if (idx >= 0) {
                    String value = cursor.getString(idx);
                    if (value != null && !value.trim().isEmpty()) return value.trim();
                }
            }
        } catch (OperationCanceledException e) {
            throw e;
        } catch (RuntimeException e) {
            android.util.Log.w("YuBai", "Could not query display name", e);
        } finally {
            if (cursor != null) cursor.close();
        }
        return fallback == null ? "" : fallback;
    }

    private long queryFileSize(Uri uri, CancellationSignal signal) {
        Cursor cursor = null;
        try {
            cursor = getContentResolver().query(uri, new String[]{OpenableColumns.SIZE}, null, null, null, signal);
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(OpenableColumns.SIZE);
                if (idx >= 0 && !cursor.isNull(idx)) return cursor.getLong(idx);
            }
        } catch (OperationCanceledException e) {
            throw e;
        } catch (RuntimeException e) {
            android.util.Log.w("YuBai", "Could not query file size", e);
        } finally {
            if (cursor != null) cursor.close();
        }
        return -1L;
    }

    private void writeBackupPayload(Uri uri, byte[] payload, CancellationSignal signal) throws IOException {
        boolean wtUnsupported = false;
        try {
            OutputStream out = getContentResolver().openOutputStream(uri, "wt");
            if (out != null) {
                activeBackupCloseable.set(out);
                try {
                    out.write(payload);
                    out.flush();
                } finally {
                    activeBackupCloseable.compareAndSet(out, null);
                    out.close();
                }
                return;
            }
        } catch (IllegalArgumentException | UnsupportedOperationException e) {
            wtUnsupported = true;
            android.util.Log.w("YuBai", "Provider rejected wt mode, trying truncated descriptor", e);
        }
        ParcelFileDescriptor pfd = getContentResolver().openFileDescriptor(uri, "w", signal);
        if (pfd == null) {
            throw new IOException(wtUnsupported ? "Provider rejected wt and returned null descriptor" : "Null output stream");
        }
        activeBackupCloseable.set(pfd);
        boolean truncated = false;
        try (ParcelFileDescriptor managedPfd = pfd;
             FileOutputStream fos = new FileOutputStream(managedPfd.getFileDescriptor())) {
            try {
                fos.getChannel().truncate(0L);
                truncated = true;
            } catch (IOException e) {
                android.util.Log.w("YuBai", "Non-seekable descriptor during backup write", e);
            }
            fos.write(payload);
            fos.flush();
            try { managedPfd.getFileDescriptor().sync(); } catch (SyncFailedException ignored) {}
        } finally {
            activeBackupCloseable.compareAndSet(pfd, null);
        }
        if (!truncated) {
            long actualSize = queryFileSize(uri, signal);
            if (actualSize != payload.length) {
                throw new IOException("Provider could not verify truncated backup length (expected=" + payload.length + ", actual=" + actualSize + ")");
            }
        }
    }

    private void handleCoverResult(int resultCode, Intent data) {
        if (!requestingCover) return;
        requestingCover = false;
        final int token = coverToken;
        if (resultCode != RESULT_OK) {
            coverResult(null, "", token);
            return;
        }
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !"content".equals(uri.getScheme())) {
            coverResult(null, "无法读取选中的图片", token);
            return;
        }
        if (ioWorker.isShutdown()) return;
        try {
            ioWorker.execute(() -> {
                Bitmap bitmap = null;
                Bitmap opaque = null;
                try {
                    android.graphics.ImageDecoder.Source src = android.graphics.ImageDecoder.createSource(getContentResolver(), uri);
                    bitmap = android.graphics.ImageDecoder.decodeBitmap(src, (decoder, info, source) -> {
                        int w = info.getSize().getWidth(), h = info.getSize().getHeight();
                        if (w <= 0 || h <= 0 || (long) w * h > 160000000L || Math.max(w, h) > Math.min(w, h) * 12L)
                            throw new IllegalArgumentException("Unsupported image dimensions");
                        float scale = Math.min(1f, Math.max(800f / w, 504f / h));
                        int tw = Math.max(1, Math.round(w * scale)), th = Math.max(1, Math.round(h * scale));
                        int cw = Math.max(1, Math.min(tw, Math.round(th * 800f / 504))), ch = Math.max(1, Math.min(th, Math.round(tw * 504f / 800)));
                        int left = (tw - cw) / 2, top = (th - ch) / 2;
                        decoder.setTargetSize(tw, th);
                        decoder.setCrop(new android.graphics.Rect(left, top, left + cw, top + ch));
                        decoder.setAllocator(android.graphics.ImageDecoder.ALLOCATOR_SOFTWARE);
                    });
                    Bitmap target = bitmap;
                    if (bitmap.hasAlpha()) {
                        // Composite transparent PNG/WebP onto paper white before JPEG encoding.
                        opaque = Bitmap.createBitmap(bitmap.getWidth(), bitmap.getHeight(), Bitmap.Config.ARGB_8888);
                        Canvas canvas = new Canvas(opaque);
                        canvas.drawColor(Color.WHITE);
                        canvas.drawBitmap(bitmap, 0f, 0f, null);
                        target = opaque;
                    }
                    String url = null;
                    for (int quality : PHOTO_QUALITIES) {
                        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
                        if (!target.compress(Bitmap.CompressFormat.JPEG, quality, bytes))
                            throw new IOException("Could not encode cover");
                        int encodedLen = 23 + ((bytes.size() + 2) / 3) * 4;
                        if (encodedLen < MAX_PHOTO_DATA_URI_CHARS) {
                            url = "data:image/jpeg;base64," + android.util.Base64.encodeToString(bytes.toByteArray(), android.util.Base64.NO_WRAP);
                            break;
                        }
                    }
                    if (url == null) {
                        runOnUiThread(() -> coverResult(null, "图片细节过多超出大小限制，请换一张照片", token));
                        return;
                    }
                    final String finalUrl = url;
                    runOnUiThread(() -> coverResult(finalUrl, "", token));
                } catch (SecurityException error) {
                    android.util.Log.w("YuBai", "No permission to read selected cover", error);
                    runOnUiThread(() -> coverResult(null, "没有权限读取选中的图片，请重新选择", token));
                } catch (IllegalArgumentException error) {
                    android.util.Log.w("YuBai", "Unsupported cover dimensions", error);
                    runOnUiThread(() -> coverResult(null, "图片尺寸或宽高比不受支持，请换一张照片", token));
                } catch (OutOfMemoryError error) {
                    android.util.Log.e("YuBai", "Out of memory decoding cover", error);
                    runOnUiThread(() -> coverResult(null, "设备内存不足，请换一张尺寸更小的照片", token));
                } catch (IOException | RuntimeException error) {
                    android.util.Log.e("YuBai", "Failed decoding cover image", error);
                    runOnUiThread(() -> coverResult(null, "未能处理图片，请换一张尺寸适中的照片", token));
                } finally {
                    if (opaque != null) opaque.recycle();
                    if (bitmap != null) bitmap.recycle();
                }
            });
        } catch (RejectedExecutionException e) {
            android.util.Log.w("YuBai", "Cover decode rejected", e);
            coverResult(null, "当前无法处理图片，请重试", token);
        }
    }

    private void handleBackupExportResult(int resultCode, Intent data) {
        final byte[] payload = pendingExportBytes;
        final String fallbackName = pendingBackupName == null ? "yubai-backup.json" : pendingBackupName;
        if (!backupAwaitingPicker || !"export".equals(pendingBackupMode)) return;
        backupAwaitingPicker = false;
        if (resultCode != RESULT_OK) {
            clearBackupState();
            deliverBackupResult(false, "export", fallbackName, null, "cancelled", "");
            return;
        }
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !"content".equals(uri.getScheme())) {
            clearBackupState();
            deliverBackupResult(false, "export", fallbackName, null, "invalid", "无法访问所选保存位置");
            return;
        }
        if (payload == null) {
            clearBackupState();
            deliverBackupResult(false, "export", fallbackName, null, "invalid", "页面已重建，请重新导出备份");
            return;
        }
        if (ioWorker.isShutdown()) {
            clearBackupState();
            return;
        }
        backupRunningIo = true;
        final AtomicBoolean settled = new AtomicBoolean(false);
        final CancellationSignal signal = new CancellationSignal();
        activeBackupSignal.set(signal);
        final ScheduledFuture<?> timeout = Api.scheduleTimeout(() -> {
            if (!settled.compareAndSet(false, true)) return;
            abortActiveBackupIo();
            final String timeoutJson = buildBackupPayloadJson(false, "export", fallbackName, null, "io", "保存备份超时，请检查所选存储位置后重试");
            runOnUiThread(() -> {
                clearBackupState();
                deliverBackupPayloadJson(timeoutJson);
            });
        }, BACKUP_IO_TIMEOUT_MS);
        try {
            ioWorker.execute(() -> {
                try {
                    writeBackupPayload(uri, payload, signal);
                    final String displayName = queryDisplayName(uri, fallbackName, signal);
                    final String okJson = buildBackupPayloadJson(true, "export", displayName, null, "", "");
                    if (settled.compareAndSet(false, true)) {
                        runOnUiThread(() -> {
                            clearBackupState();
                            deliverBackupPayloadJson(okJson);
                        });
                    }
                } catch (OperationCanceledException e) {
                    if (settled.compareAndSet(false, true)) {
                        final String errJson = buildBackupPayloadJson(false, "export", fallbackName, null, "io", "保存备份已中断，请重试");
                        runOnUiThread(() -> {
                            clearBackupState();
                            deliverBackupPayloadJson(errJson);
                        });
                    }
                } catch (IOException | RuntimeException error) {
                    android.util.Log.e("YuBai", "Backup export failed", error);
                    if (settled.compareAndSet(false, true)) {
                        final String errJson = buildBackupPayloadJson(false, "export", fallbackName, null, "io", "保存备份失败，请检查存储空间或重试");
                        runOnUiThread(() -> {
                            clearBackupState();
                            deliverBackupPayloadJson(errJson);
                        });
                    }
                } finally {
                    timeout.cancel(false);
                    activeBackupSignal.compareAndSet(signal, null);
                }
            });
        } catch (RejectedExecutionException e) {
            timeout.cancel(false);
            activeBackupSignal.compareAndSet(signal, null);
            if (settled.compareAndSet(false, true)) {
                clearBackupState();
                deliverBackupResult(false, "export", fallbackName, null, "io", "系统忙，请稍后重试导出");
            }
        }
    }

    private void handleBackupImportResult(int resultCode, Intent data) {
        if (!backupAwaitingPicker || !"import".equals(pendingBackupMode)) return;
        backupAwaitingPicker = false;
        if (resultCode != RESULT_OK) {
            clearBackupState();
            deliverBackupResult(false, "import", "", "", "cancelled", "");
            return;
        }
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !"content".equals(uri.getScheme())) {
            clearBackupState();
            deliverBackupResult(false, "import", "", "", "invalid", "无法读取选中的备份文件");
            return;
        }
        if (ioWorker.isShutdown()) {
            clearBackupState();
            return;
        }
        backupRunningIo = true;
        final AtomicBoolean settled = new AtomicBoolean(false);
        final CancellationSignal signal = new CancellationSignal();
        activeBackupSignal.set(signal);
        final ScheduledFuture<?> timeout = Api.scheduleTimeout(() -> {
            if (!settled.compareAndSet(false, true)) return;
            abortActiveBackupIo();
            final String timeoutJson = buildBackupPayloadJson(false, "import", "", "", "io", "读取备份文件超时，请检查所选存储位置后重试");
            runOnUiThread(() -> {
                clearBackupState();
                deliverBackupPayloadJson(timeoutJson);
            });
        }, BACKUP_IO_TIMEOUT_MS);
        try {
            ioWorker.execute(() -> {
                String displayName = "";
                try {
                    displayName = queryDisplayName(uri, "", signal);
                    long declared = queryFileSize(uri, signal);
                    if (declared > MAX_BACKUP_BYTES) {
                        final String errJson = buildBackupPayloadJson(false, "import", displayName, "", "too_large", "备份文件超过 12 MB 上限");
                        if (settled.compareAndSet(false, true)) {
                            runOnUiThread(() -> {
                                clearBackupState();
                                deliverBackupPayloadJson(errJson);
                            });
                        }
                        return;
                    }
                    int initCap = (declared > 0 && declared <= MAX_BACKUP_BYTES) ? (int) declared : 16384;
                    DirectByteArrayOutputStream received = new DirectByteArrayOutputStream(initCap);
                    InputStream in = getContentResolver().openInputStream(uri);
                    if (in == null) throw new IOException("Null input stream");
                    activeBackupCloseable.set(in);
                    try {
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) != -1) {
                            if (signal.isCanceled()) throw new OperationCanceledException();
                            if (received.size() + n > MAX_BACKUP_BYTES) {
                                final String errJson = buildBackupPayloadJson(false, "import", displayName, "", "too_large", "备份文件超过 12 MB 上限");
                                if (settled.compareAndSet(false, true)) {
                                    runOnUiThread(() -> {
                                        clearBackupState();
                                        deliverBackupPayloadJson(errJson);
                                    });
                                }
                                return;
                            }
                            received.write(buf, 0, n);
                        }
                    } finally {
                        activeBackupCloseable.compareAndSet(in, null);
                        in.close();
                    }
                    CharsetDecoder decoder = StandardCharsets.UTF_8.newDecoder()
                        .onMalformedInput(CodingErrorAction.REPORT)
                        .onUnmappableCharacter(CodingErrorAction.REPORT);
                    String text = decoder.decode(ByteBuffer.wrap(received.rawBuffer(), 0, received.size())).toString();
                    received = null;
                    if (!text.isEmpty() && text.charAt(0) == '\uFEFF') text = text.substring(1);
                    // Pre-serialize and escape off the UI thread to prevent main-thread jank on large backups.
                    final String okJson = buildBackupPayloadJson(true, "import", displayName, text, "", "");
                    if (settled.compareAndSet(false, true)) {
                        runOnUiThread(() -> {
                            clearBackupState();
                            deliverBackupPayloadJson(okJson);
                        });
                    }
                } catch (OperationCanceledException e) {
                    if (settled.compareAndSet(false, true)) {
                        final String errJson = buildBackupPayloadJson(false, "import", displayName, "", "io", "读取备份文件已中断，请重试");
                        runOnUiThread(() -> {
                            clearBackupState();
                            deliverBackupPayloadJson(errJson);
                        });
                    }
                } catch (CharacterCodingException e) {
                    if (settled.compareAndSet(false, true)) {
                        final String errJson = buildBackupPayloadJson(false, "import", displayName, "", "invalid", "所选文件不是有效的 UTF-8 备份文件");
                        runOnUiThread(() -> {
                            clearBackupState();
                            deliverBackupPayloadJson(errJson);
                        });
                    }
                } catch (OutOfMemoryError error) {
                    android.util.Log.e("YuBai", "Out of memory importing backup", error);
                    if (settled.compareAndSet(false, true)) {
                        final String errJson = buildBackupPayloadJson(false, "import", displayName, "", "too_large", "设备可用内存不足，无法处理该备份文件");
                        runOnUiThread(() -> {
                            clearBackupState();
                            deliverBackupPayloadJson(errJson);
                        });
                    }
                } catch (IOException | RuntimeException error) {
                    android.util.Log.e("YuBai", "Backup import failed", error);
                    if (settled.compareAndSet(false, true)) {
                        final String errJson = buildBackupPayloadJson(false, "import", displayName, "", "io", "读取备份文件失败，请重试");
                        runOnUiThread(() -> {
                            clearBackupState();
                            deliverBackupPayloadJson(errJson);
                        });
                    }
                } finally {
                    timeout.cancel(false);
                    activeBackupSignal.compareAndSet(signal, null);
                }
            });
        } catch (RejectedExecutionException e) {
            timeout.cancel(false);
            activeBackupSignal.compareAndSet(signal, null);
            if (settled.compareAndSet(false, true)) {
                clearBackupState();
                deliverBackupResult(false, "import", "", "", "io", "系统忙，请稍后重试导入");
            }
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == COVER) handleCoverResult(resultCode, data);
        else if (requestCode == BACKUP_EXPORT) handleBackupExportResult(resultCode, data);
        else if (requestCode == BACKUP_IMPORT) handleBackupImportResult(resultCode, data);
    }

    private android.content.SharedPreferences appearancePreferences() {
        // getPreferences() follows the entry component. A launcher alias and
        // ACTION_SEND can target the same activity but get different files.
        // Always use the original launcher's private file, across all icons.
        return getSharedPreferences("Main", MODE_PRIVATE);
    }

    private String savedAppearance() {
        return appearancePreferences().getString(PREF_APPEARANCE, "auto");
    }

    private void applyWindowAppearance(boolean dark) {
        night = dark;
        if (launchCover != null && !coverFading) {
            if (nativeLaunch) return; // Keep the artwork on its own paper.
            launchCover.setBackgroundColor(dark ? DARK_BG : LIGHT_BG);
        }
        cancelPendingThemeSync();
        setThemeColors(dark);
    }

    private void setThemeColors(boolean dark) {
        paintThemeSurfaces(dark);
        setSystemBarAppearance(dark);
    }

    private void paintThemeSurfaces(boolean dark) {
        // IME resizing and WebView frame replacement can expose distinct layers.
        // The opaque launch cover owns its paper colour independently.
        int bg = dark ? DARK_BG : LIGHT_BG;
        if (windowSurface == null) {
            windowSurface = new ColorDrawable(bg);
            getWindow().setBackgroundDrawable(windowSurface);
        } else {
            windowSurface.setColor(bg);
        }
        if (root != null) root.setBackgroundColor(bg);
        if (webArea != null) webArea.setBackgroundColor(bg);
        if (web != null) web.setBackgroundColor(bg);
        paintReloadHint(dark);
        // A failed load leaves only native UI; there is no page to repaint it.
        if (pageError != null) {
            pageError.setTextColor(dark ? Color.parseColor("#EFF4FC") : Color.parseColor("#254E82"));
            pageError.setBackgroundColor(bg);
        }
    }

    @SuppressWarnings("deprecation")
    private void setSystemBarAppearance(boolean dark) {
        // The page itself paints the status and navigation regions, including scrims.
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController control = getWindow().getInsetsController();
            int mode = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            if (control != null) control.setSystemBarsAppearance(dark ? 0 : mode, mode);
        } else {
            getWindow().getDecorView().setSystemUiVisibility(EDGE_FLAGS | (dark ? 0 : (View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR)));
        }
    }

    @Override protected void onNewIntent(Intent in) {
        super.onNewIntent(in);
        setIntent(in);
        shareConsumed = false;
        accept(in);
    }

    private void accept(Intent in) {
        if (in == null || !Intent.ACTION_SEND.equals(in.getAction())) return;
        String mime = in.getType();
        if (mime == null) return;
        String lowerMime = mime.toLowerCase(Locale.ROOT);
        if (!"text/plain".equals(lowerMime) && !lowerMime.startsWith("text/plain;")) return;
        CharSequence raw = in.getCharSequenceExtra(Intent.EXTRA_TEXT);
        if (raw == null && in.getClipData() != null && in.getClipData().getItemCount() > 0) {
            raw = in.getClipData().getItemAt(0).getText();
        }
        if (raw != null) {
            String text = raw.toString();
            shareConsumed = true;
            in.removeExtra(Intent.EXTRA_TEXT);
            in.setClipData(null);
            if (text.trim().isEmpty()) return;
            if (intro != null) intro.skip();
            int end = Math.min(text.length(), 360);
            if (end > 0 && end < text.length() && Character.isHighSurrogate(text.charAt(end - 1))) end--;
            shared = text.substring(0, end);
            clippedShare = end < text.length();
            deliver();
        }
    }

    private void deliver() {
        if (shared == null || !ready || web == null) return;
        web.evaluateJavascript("window.yubaiShare(" + jsQuote(shared) + "," + clippedShare + ")", null);
        shared = null;
        clippedShare = false;
    }

    private void handleBack() {
        if (isFinishing() || isDestroyed()) return;
        if (intro != null) { intro.skip(); return; }
        if (!ready || web == null) { finish(); return; }
        web.evaluateJavascript("window.yubaiBack()", handled -> {
            if (isFinishing() || isDestroyed()) return;
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { handleBack(); }

    @Override protected void onStart() {
        super.onStart();
        activityStarted = true;
        if (pendingWebRecreate && web == null && !isFinishing() && !isDestroyed()) {
            pendingWebRecreate = false;
            initWebView(false);
        } else if (web != null) {
            web.onResume();
        }
    }

    private static boolean isNightMode(Configuration config) {
        return (config.uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        boolean dark = isNightMode(config);
        if (systemNight == dark) return;
        systemNight = dark;
        if (web != null && ready) {
            web.evaluateJavascript("window.yubaiSystemTheme(" + dark + ")", null);
        } else if ("auto".equals(savedAppearance())) {
            // During a rebuild there is no live page to update the loading
            // surface. The new page also receives systemNight when ready.
            applyWindowAppearance(dark);
        }
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null && ready) web.evaluateJavascript("window.yubaiResume()", null);
    }

    @Override protected void onPause() {
        if (intro != null) intro.skip();
        if (web != null && ready) web.evaluateJavascript("window.yubaiLock&&window.yubaiLock()", null);
        super.onPause();
    }

    @Override protected void onStop() {
        activityStarted = false;
        if (web != null) web.onPause();
        super.onStop();
    }

    @Override protected void onDestroy() {
        pageError = null;
        ready = false;
        clearReloadHint();
        cancelPendingThemeSync();
        if (Build.VERSION.SDK_INT >= 33 && backCallback != null) {
            getOnBackInvokedDispatcher().unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCallback);
            backCallback = null;
        }
        cancelDetached(activeRequest.getAndSet(null));
        cancelDetached(activeQuotes.getAndSet(null));
        abortActiveBackupIo();
        ioWorker.shutdownNow();
        netPool.shutdownNow();
        clearBackupState();
        pendingCoverJs = null;
        pendingBackupJs = null;
        if (intro != null) { intro.release(); intro = null; }
        if (launchCover != null) { launchCover.animate().cancel(); launchCover = null; }
        if (root != null) root.setOnApplyWindowInsetsListener(null);
        if (web != null) {
            web.stopLoading();
            web.removeJavascriptInterface("Yubai");
            web.setWebViewClient(new WebViewClient());
            web.loadUrl("about:blank");
            webArea.removeView(web);
            web.destroy();
            web = null;
        }
        super.onDestroy();
    }

    public final class AppBridge {
        @JavascriptInterface public boolean setLauncher(String id) {
            int index = Arrays.asList(MARK_IDS).indexOf(id);
            if (index < 0) return false;
            PackageManager pm = getPackageManager();
            try {
                if (Build.VERSION.SDK_INT >= 33) setModernLauncher(index, pm);
                else setLegacyLauncher(index, pm);
                return true;
            } catch (IllegalArgumentException | IllegalStateException | SecurityException e) {
                android.util.Log.e("YuBai", "Launcher selection failed", e);
                return false;
            }
        }

        // Ask the system for a semantic effect, respecting its device mapping and user settings.
        @JavascriptInterface public void tap(String kind) {
            if (kind == null) return;
            final int effect;
            final int sdk = Build.VERSION.SDK_INT;
            switch (kind) {
                case "ruler": effect = sdk >= 34 ? HapticFeedbackConstants.SEGMENT_FREQUENT_TICK : HapticFeedbackConstants.CLOCK_TICK; break;
                case "select": effect = sdk >= 34 ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK; break;
                case "lift": effect = sdk >= 33 ? HapticFeedbackConstants.DRAG_START : HapticFeedbackConstants.LONG_PRESS; break;
                case "drop": effect = sdk >= 30 ? HapticFeedbackConstants.GESTURE_END : HapticFeedbackConstants.VIRTUAL_KEY; break;
                case "save": effect = sdk >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY; break;
                case "error": effect = sdk >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS; break;
                case "switchOn": effect = sdk >= 34 ? HapticFeedbackConstants.TOGGLE_ON : HapticFeedbackConstants.VIRTUAL_KEY; break;
                case "switchOff": effect = sdk >= 34 ? HapticFeedbackConstants.TOGGLE_OFF : HapticFeedbackConstants.VIRTUAL_KEY; break;
                case "key": effect = HapticFeedbackConstants.KEYBOARD_TAP; break;
                default: return;
            }
            runOnUiThread(() -> { if (web != null) web.performHapticFeedback(effect); });
        }

        @JavascriptInterface public void vaultPrivacy(boolean enabled) {
            runOnUiThread(() -> {
                if (web == null) return;
                if (enabled) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
                else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
            });
        }

        @JavascriptInterface public void pickImage() { runOnUiThread(() -> chooseCover(0)); }
        @JavascriptInterface public void pickImage(int token) { runOnUiThread(() -> chooseCover(token)); }

        @JavascriptInterface public void exportBackup(String filename, String content) {
            final String safeName = sanitizeFilename(filename);
            if (content == null) {
                runOnUiThread(() -> deliverBackupResult(false, "export", safeName, null, "invalid", "备份内容为空"));
                return;
            }
            if (content.length() > MAX_BACKUP_BYTES) {
                runOnUiThread(() -> deliverBackupResult(false, "export", safeName, null, "too_large", "备份文件超过 12 MB 上限"));
                return;
            }
            final byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            if (bytes.length > MAX_BACKUP_BYTES) {
                runOnUiThread(() -> deliverBackupResult(false, "export", safeName, null, "too_large", "备份文件超过 12 MB 上限"));
                return;
            }
            runOnUiThread(() -> {
                if (!ready) return;
                if (isBackupBusy()) {
                    deliverBackupResult(false, "export", safeName, null, "busy", "正在处理另一项备份操作");
                    return;
                }
                Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("application/json");
                intent.putExtra(Intent.EXTRA_TITLE, safeName);
                try {
                    backupAwaitingPicker = true;
                    pendingBackupMode = "export";
                    pendingBackupName = safeName;
                    pendingExportBytes = bytes;
                    startActivityForResult(intent, BACKUP_EXPORT);
                } catch (ActivityNotFoundException e) {
                    clearBackupState();
                    deliverBackupResult(false, "export", safeName, null, "unavailable", "系统文件选择器不可用");
                } catch (RuntimeException e) {
                    android.util.Log.w("YuBai", "Could not open SAF create document", e);
                    clearBackupState();
                    deliverBackupResult(false, "export", safeName, null, "io", "无法打开系统文件选择器，请重试");
                }
            });
        }

        @JavascriptInterface public void importBackup() {
            runOnUiThread(() -> {
                if (!ready) return;
                if (isBackupBusy()) {
                    deliverBackupResult(false, "import", "", "", "busy", "正在处理另一项备份操作");
                    return;
                }
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*");
                try {
                    backupAwaitingPicker = true;
                    pendingBackupMode = "import";
                    pendingBackupName = "";
                    pendingExportBytes = null;
                    startActivityForResult(intent, BACKUP_IMPORT);
                } catch (ActivityNotFoundException e) {
                    clearBackupState();
                    deliverBackupResult(false, "import", "", "", "unavailable", "系统文件选择器不可用");
                } catch (RuntimeException e) {
                    android.util.Log.w("YuBai", "Could not open SAF open document", e);
                    clearBackupState();
                    deliverBackupResult(false, "import", "", "", "io", "无法打开系统文件选择器，请重试");
                }
            });
        }

        @JavascriptInterface public String insets() { return safeArea; }
        @JavascriptInterface public boolean launching() { return nativeLaunch; }
        @JavascriptInterface public boolean systemDark() { return systemNight; }
        @JavascriptInterface public String appearanceMode() {
            return savedAppearance();
        }
        @JavascriptInterface public boolean motionEnabled() { return android.animation.ValueAnimator.areAnimatorsEnabled(); }

        @JavascriptInterface public void rememberAppearance(String mode) {
            if (!"auto".equals(mode) && !"light".equals(mode) && !"dark".equals(mode)) return;
            android.content.SharedPreferences prefs = appearancePreferences();
            if (!mode.equals(prefs.getString(PREF_APPEARANCE, null))) {
                prefs.edit().putString(PREF_APPEARANCE, mode).apply();
            }
        }

        @JavascriptInterface public void dark(boolean dark) {
            runOnUiThread(() -> {
                if (web != null) applyWindowAppearance(dark);
            });
        }

        // No transaction fields, amounts, account identifiers or user-provided URLs.
        @JavascriptInterface public void cancelQuotes(int token) {
            Api.Call active = activeQuotes.get();
            if (active != null && active.token == token && activeQuotes.compareAndSet(active, null))
                cancelDetached(active);
        }

        @JavascriptInterface public void quotes(int token) {
            if (netPool.isShutdown()) return;
            Api.Call call = new Api.Call(token);
            Api.Call previous = activeQuotes.getAndSet(call);
            if (previous != null) cancelDetached(previous);
            try {
                netPool.execute(() -> {
                    String body = "", error = "";
                    try {
                        body = call.quotes();
                    } catch (Api.HttpError e) {
                        error = (e.code >= 300 && e.code < 400)
                            ? "中国银行牌价接口返回重定向，已安全拦截（HTTP " + e.code + "）"
                            : "中国银行牌价暂不可用（HTTP " + e.code + "）";
                    } catch (java.net.SocketTimeoutException e) {
                        error = "查询中国银行牌价超时";
                    } catch (IOException e) {
                        error = "无法连接中国银行牌价，请检查网络";
                    } catch (Throwable t) {
                        android.util.Log.e("YuBai", "Unexpected quotes failure", t);
                        error = "查询中国银行牌价失败，请稍后重试";
                    } finally {
                        if (activeQuotes.compareAndSet(call, null)) {
                            final String script = "window.yubaiQuotes(" + token + "," + jsQuote(body) + "," + jsQuote(error) + ")";
                            runOnUiThread(() -> { if (ready && web != null) web.evaluateJavascript(script, null); });
                        }
                    }
                });
            } catch (RejectedExecutionException e) {
                android.util.Log.w("YuBai", "Quotes request rejected", e);
                activeQuotes.compareAndSet(call, null);
            }
        }

        // WebView receives metadata only. An unreadable record is distinct
        // from an empty one, so the user can replace or explicitly erase it.
        @JavascriptInterface public String readAiConfig() {
            try {
                return providers.metadata();
            } catch (IOException | java.security.GeneralSecurityException | JSONException | RuntimeException e) {
                return "!";
            }
        }

        @JavascriptInterface public boolean saveAiConfig(String id, String endpoint, String format,
                                                        String model, String secret) {
            try {
                providers.save(id, endpoint, format, model, secret);
                return true;
            } catch (IOException | java.security.GeneralSecurityException | JSONException | RuntimeException e) {
                return false;
            }
        }

        @JavascriptInterface public boolean clearAiConfig() {
            try {
                providers.clear();
                return true;
            } catch (IOException | java.security.GeneralSecurityException | RuntimeException e) {
                return false;
            }
        }

        @JavascriptInterface public void cancelRequest(int token) {
            Api.Call active = activeRequest.get();
            if (active != null && active.token == token && activeRequest.compareAndSet(active, null))
                cancelDetached(active);
        }

        @JavascriptInterface public void request(int token, String endpoint, String format, String providerId, String body) {
            if (netPool.isShutdown()) return;
            Api.Call call = new Api.Call(token);
            Api.Call previous = activeRequest.getAndSet(call);
            if (previous != null) cancelDetached(previous);
            try {
                netPool.execute(() -> {
                    String result = "", error = "";
                    int status = 0;
                    try {
                        String key = providers.keyFor(providerId, endpoint, format, body);
                        result = call.sendSaved(providerId, endpoint, format, key, body);
                    } catch (java.security.GeneralSecurityException | JSONException e) {
                        error = "密钥不可用、接口发生变化或文字含有密钥，已停止发送。请检查 AI 接口。";
                    } catch (Api.HttpError e) {
                        status = e.code;
                        if (status < 300) error = "未收到有效的 HTTP 响应，请检查网络。";
                    } catch (java.net.SocketTimeoutException e) {
                        error = "连接超时，请检查网络或稍后再试。";
                    } catch (java.net.UnknownHostException e) {
                        error = "无法解析服务商域名，请检查 DNS 或切换网络。";
                    } catch (javax.net.ssl.SSLException e) {
                        error = "无法建立安全连接，请检查设备时间、网络或代理配置。";
                    } catch (Api.BlockedRoute e) {
                        error = "接口解析到受限网络地址，已停止发送。请检查接口地址、DNS 或代理设置。";
                    } catch (java.net.ConnectException e) {
                        error = "连接不到服务商，请检查网络或代理设置。";
                    } catch (IOException | IllegalArgumentException e) {
                        error = "请求未完成。请检查网络和 HTTPS 接口地址。";
                    } catch (Throwable t) {
                        android.util.Log.e("YuBai", "Request failed: " + t.getClass().getSimpleName());
                        error = "请求遇到异常，请稍后重试。";
                    } finally {
                        if (activeRequest.compareAndSet(call, null)) {
                            final String script = "window.yubaiResult(" + token + "," + jsQuote(result) + "," + jsQuote(error) + "," + status + ")";
                            runOnUiThread(() -> { if (ready && web != null) web.evaluateJavascript(script, null); });
                        }
                    }
                });
            } catch (RejectedExecutionException e) {
                android.util.Log.w("YuBai", "API request rejected", e);
                activeRequest.compareAndSet(call, null);
            }
        }
    }
}
