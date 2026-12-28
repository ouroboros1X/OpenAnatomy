package io.github.ouroboros1x.openanatomy;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.*;
import android.window.OnBackInvokedDispatcher;
import java.io.*;
import java.util.Collections;
import java.util.zip.GZIPInputStream;

/** Serve only packaged assets at a secure origin. No JS bridge, file access or network permission. */
public final class AtlasActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private WebView viewer;

    private static boolean local(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getEncodedAuthority());
    }

    private WebResourceResponse resource(Uri uri) {
        String path = uri.getPath();
        if (local(uri) && path != null && path.matches("/[a-zA-Z0-9._/-]*") && !path.contains("..")) {
            String name = path.equals("/") ? "index.html" : path.substring(1);
            String mime = name.endsWith(".html") ? "text/html" :
                name.endsWith(".js") ? "application/javascript" :
                name.endsWith(".css") ? "text/css" :
                name.endsWith(".json") || name.endsWith(".webmanifest") ? "application/json" :
                name.endsWith(".png") ? "image/png" :
                name.endsWith(".webp") ? "image/webp" :
                name.endsWith(".svg") ? "image/svg+xml" :
                name.endsWith(".woff2") ? "font/woff2" :
                name.endsWith(".md") ? "text/plain" : "application/octet-stream";
            try {
                // Keep only the compressed copy in the bundle even on older WebViews.
                InputStream input = name.endsWith(".bin")
                    ? new GZIPInputStream(getAssets().open(name + ".gz"))
                    : getAssets().open(name);
                return new WebResourceResponse(mime, null, input);
            } catch (IOException missing) { /* return an explicit 404 below */ }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
            Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        viewer = new WebView(this);
        viewer.setOnApplyWindowInsetsListener((view, insets) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.systemBars()
                    | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            }
            return insets;
        });
        setContentView(viewer);
        WebSettings settings = viewer.getSettings();
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        viewer.setWebChromeClient(new WebChromeClient());
        viewer.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView web, WebResourceRequest req) {
                return resource(req.getUrl());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView web, WebResourceRequest req) {
                Uri uri = req.getUrl();
                if (local(uri)) return false;
                if (req.isForMainFrame() && req.hasGesture() && "https".equals(uri.getScheme())) {
                    try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); }
                    catch (ActivityNotFoundException ignored) { }
                }
                return true;
            }
        });
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }
        viewer.loadUrl("https://" + HOST + "/");
        if (state == null) new AlertDialog.Builder(this)
            .setTitle("Human Atlas · Internal test")
            .setMessage("Educational use only. This app is not a medical device. It does not diagnose, treat, cure or prevent medical conditions. Models and lessons may contain errors. Consult a healthcare professional for medical advice.\n\nStudy data stays on this device. Clearing app data or uninstalling removes it. Do not enter patient information. External references open in your browser and are subject to the publisher’s privacy policy.")
            .setPositiveButton("Explore anatomy", null).show();
    }

    private void back() {
        if (viewer.canGoBack()) viewer.goBack();
        else finish();
    }

    @Override public void onBackPressed() { back(); }
    @Override protected void onPause() { viewer.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); viewer.onResume(); }
    @Override protected void onDestroy() {
        ((android.view.ViewGroup)viewer.getParent()).removeView(viewer);
        viewer.destroy();
        super.onDestroy();
    }
}
