package com.yaya.playgarden;

import android.app.Activity;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.graphics.Color;
import android.net.Uri;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebResourceError;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Button;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.Locale;
import java.util.Set;

/** Hosts only bundled resources. No network or runtime permissions. */
public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/assets/index.html";
    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView web;
    private FrameLayout container;
    private TextToSpeech tts;
    private volatile String speechStatus = "loading";
    private boolean foreground = false;
    private boolean destroyed = false;

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        container = new FrameLayout(this);
        container.setBackgroundColor(Color.rgb(249,247,238));
        container.setOnApplyWindowInsetsListener(new View.OnApplyWindowInsetsListener() {
            @Override public WindowInsets onApplyWindowInsets(View v, WindowInsets insets) {
                v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
                return insets;
            }
        });
        setContentView(container);
        try { createWeb(); } catch (RuntimeException error) { showError(); }
        try {
            tts = new TextToSpeech(getApplicationContext(), new TextToSpeech.OnInitListener() {
                @Override public void onInit(final int status) {
                    // Always queue, so assignment of the TTS field finishes first.
                    main.post(new Runnable() { @Override public void run() { configureSpeech(status); } });
                }
            });
        } catch (RuntimeException error) { speechStatus = "missing"; }
    }

    @SuppressWarnings("deprecation")
    private void createWeb() {
        if (web != null) { web.removeJavascriptInterface("GardenNative"); web.destroy(); }
        web = new WebView(this);
        web.setBackgroundColor(Color.rgb(249,247,238));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setBlockNetworkLoads(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportMultipleWindows(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        web.addJavascriptInterface(new SpeechBridge(), "GardenNative");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) { return !HOME.equals(url); }
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) { return !HOME.equals(request.getUrl().toString()); }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return "GET".equals(request.getMethod()) ? bundled(request.getUrl()) : denied();
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, String url) { return bundled(Uri.parse(url)); }
            @Override public void onPageFinished(WebView view, String url) { javascript(foreground ? "resume" : "pause"); }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                if (request.isForMainFrame()) main.post(new Runnable(){ @Override public void run(){ if(!destroyed) showError(); } });
            }
        });
        container.removeAllViews();
        container.addView(web,new FrameLayout.LayoutParams(-1,-1));
        web.loadUrl(HOME);
    }

    private WebResourceResponse bundled(Uri uri) {
        if (!"https".equals(uri.getScheme()) || !HOST.equals(uri.getHost()) || uri.getPort() != -1 || uri.getQuery() != null) return denied();
        String path = uri.getPath();
        String name = "/assets/index.html".equals(path)?"index.html":
            "/assets/app.js".equals(path)?"app.js":
            "/assets/core.js".equals(path)?"core.js":
            "/assets/art.js".equals(path)?"art.js":
            "/assets/style.css".equals(path)?"style.css":null;
        if (name == null) return denied();
        String mime = name.endsWith(".js") ? "application/javascript" : name.endsWith(".css") ? "text/css" : "text/html";
        try {
            return new WebResourceResponse(mime,"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),getAssets().open(name));
        } catch (IOException error) { return denied(); }
    }

    private static WebResourceResponse denied() {
        return new WebResourceResponse("text/plain","UTF-8",403,"Forbidden",Collections.<String,String>emptyMap(),new ByteArrayInputStream(new byte[0]));
    }

    private void configureSpeech(int status) {
        if (destroyed || tts == null || status != TextToSpeech.SUCCESS) { speechStatus="missing"; return; }
        try {
            Set<Voice> voices=tts.getVoices();
            Voice selected=null;
            if(voices!=null) for(Voice voice: voices) {
                Set<String> features=voice.getFeatures();
                if("zh".equals(voice.getLocale().getLanguage()) && !voice.isNetworkConnectionRequired() && (features==null || !features.contains("notInstalled"))) {
                    if(selected==null || ("CN".equals(voice.getLocale().getCountry()) && !"CN".equals(selected.getLocale().getCountry()))) selected=voice;
                }
            }
            if(selected!=null && tts.setVoice(selected)==TextToSpeech.SUCCESS) {
                tts.setSpeechRate(0.82f); tts.setPitch(1.03f); speechStatus="ready";
            } else speechStatus="missing";
        } catch(RuntimeException error) { speechStatus="missing"; }
    }

    public final class SpeechBridge {
        @JavascriptInterface public String status() { return speechStatus; }
        @JavascriptInterface public void speak(final String value) {
            if(value==null || value.length()>200) return;
            main.post(new Runnable() { @Override public void run() {
                if(!destroyed && foreground && tts!=null && "ready".equals(speechStatus)) {
                    try { if(tts.speak(value,TextToSpeech.QUEUE_FLUSH,null,"garden-prompt")==TextToSpeech.ERROR) speechStatus="missing"; }
                    catch(RuntimeException error) { speechStatus="missing"; }
                }
            }});
        }
        @JavascriptInterface public void stop() { main.post(new Runnable() { @Override public void run() { stopSpeech(); } }); }
    }

    private void stopSpeech() { if(tts!=null) try { tts.stop(); } catch(RuntimeException ignored) { } }
    private void javascript(String name) {
        if(web!=null && !destroyed) web.evaluateJavascript("if(window.GardenApp){window.GardenApp."+name+"();}",null);
    }
    @Override protected void onResume() { super.onResume(); foreground=true; if(web!=null){web.onResume();javascript("resume");} }
    @Override protected void onPause() { foreground=false; stopSpeech(); javascript("pause"); if(web!=null) web.onPause(); super.onPause(); }
    @Override public void onBackPressed() { javascript("back"); }
    @Override protected void onDestroy() {
        foreground=false; destroyed=true; main.removeCallbacksAndMessages(null); stopSpeech();
        if(tts!=null) { try{tts.shutdown();}catch(RuntimeException ignored){} tts=null; }
        if(web!=null) { web.removeJavascriptInterface("GardenNative"); container.removeAllViews(); web.destroy(); web=null; }
        super.onDestroy();
    }

    private void showError() {
        container.removeAllViews();
        LinearLayout panel=new LinearLayout(this);panel.setOrientation(LinearLayout.VERTICAL);panel.setPadding(40,90,40,40);
        TextView title=new TextView(this);title.setText("芽芽益智乐园");title.setTextSize(24);title.setTextColor(Color.rgb(65,90,55));panel.addView(title);
        TextView description=new TextView(this);description.setText("游戏页面暂时无法显示。请确认手机已启用 Android System WebView，或稍后再试。");description.setTextSize(16);description.setPadding(0,30,0,30);panel.addView(description);
        Button retry=new Button(this);retry.setText("重新打开");retry.setOnClickListener(new View.OnClickListener(){ @Override public void onClick(View v){try{createWeb();}catch(RuntimeException error){showError();}}});panel.addView(retry);container.addView(panel);
    }
}
