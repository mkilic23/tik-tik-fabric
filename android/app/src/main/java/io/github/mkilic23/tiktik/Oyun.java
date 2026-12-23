package io.github.mkilic23.tiktik;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.util.Log;
import android.webkit.WebResourceResponse;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.SequenceInputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * Oyunun dosyaları. Paketin içindeki derlemeyle açılır, internet gerekmez. Canlı sayfada yenisi varsa arka planda
 * indirir; sayfa bunu kendi sürüm denetimiyle (src/update.ts) fark eder ve menüdeyken yenilenir.
 */
final class Oyun {
    static final String ALAN = "appassets.androidplatform.net";   // Android'in uygulama içi sayfalara ayırdığı ad; kayıtlar buna bağlı
    static final String ADRES = "https://" + ALAN + "/";
    private static final String CANLI = "https://mkilic23.github.io/tik-tik-fabric/";
    private static final long ARA = 10 * 60_000;
    // Oyundan önce çalışır: taşınan ilerlemeyi yazar, "Sonuçları kopyala"yı telefonun panosuna bağlar.
    private static final String EK = "<script>(function(){try{var s=Tik.tasinan();if(s){var o=JSON.parse(s),L=localStorage;"
            + "Object.keys(L).forEach(function(k){if(k.indexOf('tiktik-')===0)L.removeItem(k)});"
            + "Object.keys(o).forEach(function(k){if(k.indexOf('tiktik-')===0)L.setItem(k,o[k])})}}catch(e){console.error(e)}"
            + "try{Object.defineProperty(navigator,'clipboard',{value:{writeText:function(t){Tik.kopyala(String(t));return Promise.resolve()}}})}catch(e){}})()</script>";

    private static Oyun tek;
    private final Context ctx;
    private final SharedPreferences kayit;
    private final File klasor;
    private final AtomicBoolean mesgul = new AtomicBoolean();
    private volatile long sonBakis;

    static synchronized Oyun al(Context c) {
        if (tek == null) tek = new Oyun(c.getApplicationContext());
        return tek;
    }

    private Oyun(Context c) {
        ctx = c;
        kayit = c.getSharedPreferences("oyun", Context.MODE_PRIVATE);
        klasor = new File(c.getFilesDir(), "oyun");
        // Yeni paket kurulduysa içindeki oyun geçerlidir; eskiden indirilen kopya bırakılır.
        long kurulum = 0;
        try { kurulum = c.getPackageManager().getPackageInfo(c.getPackageName(), 0).lastUpdateTime; } catch (PackageManager.NameNotFoundException e) { /* olmaz */ }
        if (kayit.getLong("kurulum", 0) != kurulum) kayit.edit().clear().putLong("kurulum", kurulum).commit();
        String secili = kayit.getString("dosya", "");
        File[] eski = klasor.listFiles();
        if (eski != null) for (File f : eski) if (!f.getName().equals(secili)) f.delete();
    }

    WebResourceResponse ver(Uri u) {
        try {
            String yol = u.getPath() == null ? "/" : u.getPath();
            if ("fonts.googleapis.com".equals(u.getHost())) return yanit("text/css", ctx.getAssets().open("yazi/fredoka.css"));
            if (!ALAN.equals(u.getHost()) || yol.contains("..")) return yok();
            if (yol.equals("/")) return yanit("text/html", ekle(sayfa()));
            if (yol.equals("/surum.json")) {
                String s = kayit.getString("surum", null);
                return yanit("application/json", s != null ? metin(s) : ctx.getAssets().open("oyun/surum.json"));
            }
            if (yol.startsWith("/yazi/")) return yanit("font/woff2", ctx.getAssets().open(yol.substring(1)));
            return yanit(yol.endsWith(".png") ? "image/png" : "application/json", ctx.getAssets().open("oyun" + yol));
        } catch (IOException e) {
            return yok();
        }
    }

    private InputStream sayfa() throws IOException {
        String ad = kayit.getString("dosya", null);
        if (ad != null) {
            try { return new FileInputStream(new File(klasor, ad)); } catch (IOException e) { kayit.edit().remove("dosya").remove("surum").commit(); }
        }
        return ctx.getAssets().open("oyun/index.html");
    }

    /** EK'i <head> etiketinin hemen arkasına koyar. */
    private static InputStream ekle(InputStream in) throws IOException {
        ByteArrayOutputStream bas = new ByteArrayOutputStream();
        int b;
        while (bas.size() < 4096 && (b = in.read()) >= 0) {
            bas.write(b);
            if (b == '>' && bas.toString("UTF-8").endsWith("<head>")) { bas.write(EK.getBytes(StandardCharsets.UTF_8)); break; }
        }
        return new SequenceInputStream(new ByteArrayInputStream(bas.toByteArray()), in);
    }

    void yeniSurumeBak() {
        if (System.currentTimeMillis() - sonBakis < ARA || !mesgul.compareAndSet(false, true)) return;
        new Thread(() -> {
            try {
                indir();
                sonBakis = System.currentTimeMillis();
            } catch (Exception e) {
                Log.i("TikTik", "Yeni sürüme bakılamadı: " + e);   // internet yok: sonraki açılışta yine bakılır
            } finally {
                mesgul.set(false);
            }
        }, "surum").start();
    }

    private void indir() throws Exception {
        String canli = new String(oku(ac(CANLI + "surum.json")), StandardCharsets.UTF_8);
        String build = new JSONObject(canli).getString("build");
        String s = kayit.getString("surum", null);
        if (s == null) s = new String(oku(ctx.getAssets().open("oyun/surum.json")), StandardCharsets.UTF_8);
        if (build.isEmpty() || build.equals(new JSONObject(s).getString("build"))) return;
        byte[] html = oku(ac(CANLI));
        String yazi = new String(html, StandardCharsets.UTF_8);
        // yarım inen ya da henüz yenilenmemiş sayfa alınmaz
        if (!yazi.contains(build) || !yazi.trim().endsWith("</html>")) throw new IOException("sayfa hazır değil");
        String ad = System.currentTimeMillis() + ".html";
        klasor.mkdirs();
        try (FileOutputStream o = new FileOutputStream(new File(klasor, ad))) { o.write(html); o.getFD().sync(); }
        kayit.edit().putString("dosya", ad).putString("surum", canli).commit();
    }

    private static InputStream ac(String adres) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(adres).openConnection();
        c.setConnectTimeout(15_000);
        c.setReadTimeout(30_000);
        c.setUseCaches(false);
        c.setRequestProperty("Cache-Control", "no-cache");
        if (c.getResponseCode() != 200) throw new IOException(adres + " " + c.getResponseCode());
        return c.getInputStream();
    }

    private static byte[] oku(InputStream in) throws IOException {
        try (InputStream i = in) {
            ByteArrayOutputStream o = new ByteArrayOutputStream();
            byte[] b = new byte[65536];
            for (int n; (n = i.read(b)) > 0; ) o.write(b, 0, n);
            return o.toByteArray();
        }
    }

    private static InputStream metin(String s) { return new ByteArrayInputStream(s.getBytes(StandardCharsets.UTF_8)); }

    private static WebResourceResponse yanit(String tur, InputStream in) {
        return new WebResourceResponse(tur, "UTF-8", 200, "OK", Map.of("Access-Control-Allow-Origin", "*", "Cache-Control", "no-store"), in);
    }

    static WebResourceResponse yok() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found", Map.of(), new ByteArrayInputStream(new byte[0]));
    }
}
