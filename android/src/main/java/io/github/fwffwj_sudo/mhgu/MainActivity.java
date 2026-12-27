package io.github.fwffwj_sudo.mhgu;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebMessage;
import android.webkit.WebMessagePort;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/** A single, offline, app-owned origin. No INTERNET or storage permissions. */
public final class MainActivity extends Activity {
    private static final Uri ORIGIN = Uri.parse("https://appassets.androidplatform.net");
    private static final String HOME = ORIGIN + "/index.html";
    private static final int OPEN = 10, SAVE = 11;
    private FrameLayout root;
    private WebView page;
    private FrameLayout loading;
    private WebMessagePort exportPort;
    private ValueCallback<Uri[]> pendingFile;
    private String pendingBackup;
    private String language = Locale.getDefault().getLanguage();

    private String text(String zh, String en, String ja) {
        return "ja".equals(language) ? ja : "en".equals(language) ? en : zh;
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(14,56,51));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 30) configureInsets();
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::handleBack);
        }
        openPage();
    }

    private void configureInsets() {
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        getWindow().getInsetsController().setSystemBarsAppearance(0,
            WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS |
            WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            Insets bars = insets.getInsets(WindowInsets.Type.systemBars() |
                WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            return WindowInsets.CONSUMED;
        });
        root.requestApplyInsets();
    }

    private void openPage() {
        if (WebView.getCurrentWebViewPackage() == null) {
            new AlertDialog.Builder(this).setMessage(text("请先启用或更新 Android 系统 WebView，再打开猎装工坊。","Enable or update Android System WebView before starting MHGU Outfitter.","Android System WebView を有効にするか更新してください。"))
                .setPositiveButton(text("关闭","Close","閉じる"), (d, which) -> finish()).setCancelable(false).show();
            return;
        }
        page = new WebView(this);
        page.setBackgroundColor(Color.rgb(243,243,236));
        page.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = page.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setBlockNetworkLoads(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        page.setWebViewClient(new LocalPage());
        page.setWebChromeClient(new Documents());
        root.addView(page, new FrameLayout.LayoutParams(-1,-1));
        TextView opening = new TextView(this);
        opening.setGravity(Gravity.CENTER);
        opening.setTextSize(20);
        opening.setTextColor(Color.rgb(255,211,132));
        opening.setText(R.string.app_name);
        opening.setCompoundDrawablesWithIntrinsicBounds(0,R.drawable.crest,0,0);
        loading = new FrameLayout(this);
        loading.setBackgroundColor(Color.rgb(14,56,51));
        loading.addView(opening, new FrameLayout.LayoutParams(-2,-2,Gravity.CENTER));
        root.addView(loading, new FrameLayout.LayoutParams(-1,-1));
        page.loadUrl(HOME);
    }

    private void hideOpening() {
        if (loading == null) return;
        root.removeView(loading);
        loading = null;
    }

    private final class LocalPage extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            return !HOME.equals(req.getUrl().buildUpon().fragment(null).build().toString());
        }

        @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri uri = req.getUrl();
            String path = uri.getEncodedPath();
            if ("https".equals(uri.getScheme()) && ORIGIN.getAuthority().equals(uri.getEncodedAuthority())
                    && "GET".equals(req.getMethod()) && path != null &&
                    ("/index.html".equals(path) || path.matches("/assets/[A-Za-z0-9_-]+\\.(js|css)"))) {
                String mime = path.endsWith(".js") ? "application/javascript" :
                    path.endsWith(".css") ? "text/css" : "text/html";
                try {
                    InputStream stream = getAssets().open(path.substring(1));
                    Map<String,String> headers = new HashMap<>();
                    headers.put("Cache-Control", "no-store");
                    headers.put("X-Content-Type-Options","nosniff");
                    headers.put("Content-Security-Policy",
                        "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
                        "img-src 'self' data:; worker-src 'self' blob: data:; " +
                        "frame-src 'none'; base-uri 'none'; form-action 'none'");
                    return new WebResourceResponse(mime,"UTF-8",200,"OK",headers,stream);
                } catch (IOException ignored) { /* fall through to a local error */ }
            }
            return new WebResourceResponse("text/plain","UTF-8",404,"Not Found",null,
                new ByteArrayInputStream(new byte[0]));
        }

        @Override public void onPageStarted(WebView view, String url, android.graphics.Bitmap icon) {
            // Changing language reloads the document and invalidates its old port.
            if (page == view && exportPort != null) {
                exportPort.close();
                exportPort = null;
            }
        }

        @Override public void onPageFinished(WebView view, String url) {
            if (view != page || !HOME.equals(url.split("#",2)[0]) || exportPort != null) return;
            hideOpening();
            WebMessagePort[] ports = view.createWebMessageChannel();
            exportPort = ports[0];
            exportPort.setWebMessageCallback(new WebMessagePort.WebMessageCallback() {
                @Override public void onMessage(WebMessagePort port, WebMessage msg) {
                    if (port != exportPort || msg.getData() == null) return;
                    String data = msg.getData();
                    if (data.matches("lang:(zh|ja|en)")) language = data.substring(5);
                    else if (data.startsWith("{")) saveAs(data);
                }
            });
            view.postWebMessage(new WebMessage("mhgu-files-v1",new WebMessagePort[]{ports[1]}), ORIGIN);
            view.evaluateJavascript("Boolean(document.querySelector('main[data-page]'))", result -> {
                if (view == page && "false".equals(result)) {
                    new AlertDialog.Builder(MainActivity.this)
                        .setMessage(text("配装器未能启动。请更新 Android 系统 WebView 后重试。","Startup failed. Please update Android System WebView and try again.","起動できません。Android System WebView を更新してください。"))
                        .setPositiveButton(text("关闭","Close","閉じる"),(dialog,which) -> finish()).setCancelable(false).show();
                }
            });
        }

        @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (view == page) {
                disposePage();
                if (!isFinishing() && !isDestroyed()) {
                    new AlertDialog.Builder(MainActivity.this)
                        .setMessage(text("页面已被系统关闭。重新打开可恢复本机存档，未完成的搜索需要重新开始。","Android closed this page. Reopen to reload saved sets. Start any unfinished search again.","ページが閉じられました。再起動で保存した装備を復元できます。未完了の検索はやり直してください。"))
                        .setPositiveButton(text("重新打开","Reopen","再起動"),(d,w) -> openPage())
                        .setNegativeButton(text("退出","Exit","終了"),(d,w) -> finish()).setCancelable(false).show();
                }
            }
            return true;
        }
    }

    private final class Documents extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,
                                                    FileChooserParams params) {
            if (pendingFile != null || pendingBackup != null) {
                result.onReceiveValue(null);
                return true;
            }
            pendingFile = result;
            // Some document providers label .json or .tsv as plain text or binary.
            // The web importers check file size, schema and game data before applying.
            Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
            try {
                startActivityForResult(intent, OPEN);
            } catch (ActivityNotFoundException e) {
                pendingFile = null;
                result.onReceiveValue(null);
                notifyUser(text("没有找到系统文件选择器","File picker unavailable","ファイルを選択できません"));
            }
            return true;
        }
    }

    private void saveAs(String json) {
        if (pendingBackup != null || pendingFile != null) return;
        if (json.getBytes(StandardCharsets.UTF_8).length > 8000000) {
            notifyUser(text("备份超过 8 MB，请先精简护石或配装","Backup exceeds 8 MB. Reduce saved charms or sets.","バックアップが 8 MB を超えました。装備やお守りを減らしてください。"));
            return;
        }
        pendingBackup = json;
        String day = new SimpleDateFormat("yyyy-MM-dd",Locale.ROOT).format(new Date());
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, text("猎装工坊备份-","MHGU-backup-","MHGUバックアップ-") + day + ".json");
        try {
            startActivityForResult(intent, SAVE);
        } catch (ActivityNotFoundException e) {
            pendingBackup = null;
            notifyUser(text("没有找到系统文件保存器","File saver unavailable","保存先を選択できません"));
        }
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode,resultCode,data);
        Uri uri = resultCode == RESULT_OK && data != null ? data.getData() : null;
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (requestCode == OPEN && pendingFile != null) {
            ValueCallback<Uri[]> cb = pendingFile;
            pendingFile = null;
            cb.onReceiveValue(uri == null ? null : new Uri[]{uri});
        } else if (requestCode == SAVE && pendingBackup != null) {
            String text = pendingBackup;
            pendingBackup = null;
            if (uri == null) return;
            final Uri destination = uri;
            new Thread(() -> {
                try (OutputStream out = getContentResolver().openOutputStream(destination,"wt")) {
                    if (out == null) throw new IOException();
                    out.write(text.getBytes(StandardCharsets.UTF_8));
                } catch (IOException | SecurityException e) {
                    runOnUiThread(() -> notifyUser(text("备份写入失败，请选择其他位置","Could not save the backup. Choose another location.","保存に失敗しました。別の保存先を選択してください。")));
                    return;
                }
                runOnUiThread(() -> notifyUser(text("已导出备份","Backup exported","バックアップを書き出しました")));
            },"backup-writer").start();
        }
    }

    private void notifyUser(String text) {
        Toast.makeText(getApplicationContext(),text,Toast.LENGTH_SHORT).show();
    }

    private void handleBack() {
        WebView current = page;
        if (current == null) { finish(); return; }
        current.evaluateJavascript("typeof window.mhguBack==='function' && window.mhguBack()", result -> {
            if (current != page || "true".equals(result)) return;
            if (current.canGoBack()) current.goBack();
            else moveTaskToBack(true);
        });
    }

    @Override public void onBackPressed() { handleBack(); }

    @Override protected void onPause() {
        if (page != null) page.onPause();
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (page != null) page.onResume();
    }

    private void disposePage() {
        hideOpening();
        if (exportPort != null) { exportPort.close(); exportPort = null; }
        if (pendingFile != null) { pendingFile.onReceiveValue(null); pendingFile = null; }
        pendingBackup = null;
        if (page != null) {
            root.removeView(page);
            page.destroy();
            page = null;
        }
    }

    @Override protected void onDestroy() {
        disposePage();
        super.onDestroy();
    }
}
