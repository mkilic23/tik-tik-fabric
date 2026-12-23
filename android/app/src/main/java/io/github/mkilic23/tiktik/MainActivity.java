package io.github.mkilic23.tiktik;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ServiceWorkerClient;
import android.webkit.ServiceWorkerController;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONException;
import org.json.JSONObject;

/** Oyunu tam ekran açan tek pencere. Oyunun kendisi web derlemesidir; dosyaları Oyun sınıfı verir. */
public class MainActivity extends Activity {
    private WebView web;
    private Oyun oyun;
    /** Onaylanan ilerleme; sayfa açılırken oyundan önce yerine yazılır. */
    private volatile String tasinan;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        oyun = Oyun.al(this);
        // Klavye açılınca sayfa küçülürse oyun ekranı baştan kurar ve ad penceresi kapanır; sayfa küçülmez, yukarı kayar.
        getWindow().setSoftInputMode(Build.VERSION.SDK_INT >= 30
                ? WindowManager.LayoutParams.SOFT_INPUT_ADJUST_NOTHING : WindowManager.LayoutParams.SOFT_INPUT_ADJUST_PAN);

        FrameLayout kok = new FrameLayout(this);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.zemin));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        kok.addView(web, new FrameLayout.LayoutParams(-1, -1));
        kok.setOnApplyWindowInsetsListener((v, i) -> kenarlar(v, i));
        setContentView(kok);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        s.setSupportZoom(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);   // tools/apk-test.mjs
        web.addJavascriptInterface(new Kopru(), "Tik");
        web.setWebViewClient(new Istemci());
        // Dosyalar zaten uygulamada, güncellemeyi Oyun yapar: sayfanın çevrimdışı işçisi kurulmaz.
        ServiceWorkerController.getInstance().setServiceWorkerClient(new ServiceWorkerClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) { return Oyun.yok(); }
        });
        web.loadUrl(Oyun.ADRES);
        if (saved == null) tasimaIstegi(getIntent());
    }

    private WindowInsets kenarlar(View v, WindowInsets i) {
        if (Build.VERSION.SDK_INT < 30) {
            v.setPadding(i.getSystemWindowInsetLeft(), i.getSystemWindowInsetTop(), i.getSystemWindowInsetRight(), i.getStableInsetBottom());
            return i.consumeSystemWindowInsets();
        }
        Insets b = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
        v.setPadding(b.left, b.top, b.right, b.bottom);
        if (web == null) return WindowInsets.CONSUMED;
        int klavye = i.getInsets(WindowInsets.Type.ime()).bottom - b.bottom;
        if (klavye <= 0) web.setTranslationY(0);
        else web.evaluateJavascript("(function(){var e=document.activeElement;return e&&e.tagName==='INPUT'?e.getBoundingClientRect().bottom*devicePixelRatio:0})()", alt -> {
            float y;
            try { y = Float.parseFloat(alt); } catch (NumberFormatException e) { return; }
            float pay = 24 * getResources().getDisplayMetrics().density;
            if (web != null) web.setTranslationY(Math.min(0, web.getHeight() - klavye - pay - y));
        });
        return WindowInsets.CONSUMED;
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.onResume();
        oyun.yeniSurumeBak();
    }

    @Override
    protected void onPause() {
        if (web != null) web.onPause();   // oyun "arka plana geçti" bilgisini alır: koşu duraklar, ses kesilir
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (web != null) web.destroy();
        super.onDestroy();
    }

    /** Geri tuşu: oyunun kendi geri davranışı; ana sekmede açık pencere yoksa uygulama arka plana geçer. */
    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (web == null) return;
        web.evaluateJavascript("(function(){var m=window.__menu;if(!window.__back||(m&&m.scene.isActive()&&m.tab==='home'&&m.idle()))return true;window.__back();return false})()",
                r -> { if (!"false".equals(r)) moveTaskToBack(true); });
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        tasimaIstegi(i);
    }

    /** Bağlantıyı herhangi bir site açabilir; bu yüzden oyuncuya sorulmadan hiçbir şey değişmez. */
    private void tasimaIstegi(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"tiktikdeneme".equals(u.getScheme())) return;
        String veri;
        try {
            JSONObject o = new JSONObject(u.getQueryParameter("d"));
            new JSONObject(o.getString("tiktik-meta"));
            veri = o.toString();
        } catch (JSONException | NullPointerException e) {
            Toast.makeText(this, R.string.tasi_bozuk, Toast.LENGTH_LONG).show();
            return;
        }
        new AlertDialog.Builder(this)
                .setTitle(R.string.tasi_baslik)
                .setMessage(R.string.tasi_soru)
                .setPositiveButton(R.string.tasi_evet, (d, w) -> { tasinan = veri; web.reload(); })
                .setNegativeButton(R.string.tasi_hayir, null)
                .show();
    }

    /** Oyun sayfasının (yalnız uygulamanın içindeki dosyaların) çağırabildiği işler. */
    private class Kopru {
        @JavascriptInterface
        public String tasinan() {
            String t = tasinan;
            tasinan = null;
            return t;
        }

        @JavascriptInterface
        public void kopyala(String yazi) {
            runOnUiThread(() -> getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Tık Tık Fabrika", yazi)));
        }
    }

    private class Istemci extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return oyun.ver(r.getUrl()); }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (Oyun.ALAN.equals(u.getHost())) return false;
            if ("https".equals(u.getScheme())) {
                try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (ActivityNotFoundException e) { /* tarayıcı yok */ }
            }
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            // Bellek azalınca sistem sayfayı kapatabilir; uygulama çökmek yerine oyunu yeniden açar.
            ((FrameLayout) v.getParent()).removeView(v);
            v.destroy();
            web = null;
            recreate();
            return true;
        }
    }
}
