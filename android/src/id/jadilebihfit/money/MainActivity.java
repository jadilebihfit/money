package id.jadilebihfit.money;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.ColorFilter;
import android.graphics.Paint;
import android.graphics.PixelFormat;
import android.graphics.Rect;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.AtomicFile;
import android.util.Log;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;
import android.window.OnBackInvokedDispatcher;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONException;
import org.json.JSONObject;

/** Menampilkan app/ dari dalam APK, plus jembatan untuk simpan data, jaringan, file, dan cetak. */
public class MainActivity extends Activity {
    private static final String HOST = "money.local";
    private static final int PILIH_FILE = 1, SIMPAN_FILE = 2;
    private static final String CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'";

    private WebView web;
    private FrameLayout akar;
    private AtomicFile berkas;
    private AtomicFile rahasia;
    private ValueCallback<Uri[]> tungguFile;
    private String isiSimpan;
    private final ExecutorService kerja = Executors.newFixedThreadPool(4);

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        berkas = new AtomicFile(new File(getFilesDir(), "money.json"));
        rahasia = new AtomicFile(new File(getFilesDir(), "bursa.bin"));
        akar = new FrameLayout(this);
        akar.setBackgroundColor(getColor(R.color.latar));
        web = new WebView(this);
        web.setBackgroundColor(Color.TRANSPARENT);
        akar.addView(web, new FrameLayout.LayoutParams(-1, -1));
        setContentView(akar);
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            akar.setOnApplyWindowInsetsListener((v, i) -> {
                android.graphics.Insets s = i.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(s.left, s.top, s.right, s.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        if (Build.VERSION.SDK_INT >= 33) {
            setRecentsScreenshotEnabled(false); // isi saldo tidak kelihatan di daftar aplikasi terakhir
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::kembali);
        }

        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return sajikan(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost()); // halaman luar tidak pernah dibuka di sini
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (tungguFile != null) tungguFile.onReceiveValue(null);
                tungguFile = cb;
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                if (!buka(i, PILIH_FILE)) {
                    tungguFile = null;
                    return false;
                }
                return true;
            }
        });
        web.addJavascriptInterface(new Jembatan(), "MoneyAndroid");
        web.loadUrl("https://" + HOST + "/index.html");
    }

    @Override
    protected void onDestroy() {
        kerja.shutdown();
        akar.removeView(web);
        web.destroy();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        kembali();
    }

    private void kembali() {
        web.evaluateJavascript("!!(window.tombolKembali && tombolKembali())", r -> {
            if (!"true".equals(r)) moveTaskToBack(true);
        });
    }

    private static final Map<String, String> TIPE = new HashMap<>();
    static {
        TIPE.put("html", "text/html");
        TIPE.put("js", "text/javascript");
        TIPE.put("css", "text/css");
        TIPE.put("svg", "image/svg+xml");
        TIPE.put("png", "image/png");
        TIPE.put("woff2", "font/woff2");
        TIPE.put("webmanifest", "application/manifest+json");
    }

    private WebResourceResponse sajikan(Uri u) {
        Map<String, String> kepala = new HashMap<>();
        kepala.put("Content-Security-Policy", CSP);
        String p = u.getPath() == null ? "" : u.getPath();
        String tipe = TIPE.get(p.substring(p.lastIndexOf('.') + 1));
        if (HOST.equals(u.getHost()) && tipe != null) {
            try {
                return new WebResourceResponse(tipe, "utf-8", 200, "OK", kepala, getAssets().open("app" + p));
            } catch (IOException e) {
                Log.w("Money", "Aset tidak ada: " + p);
            }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", kepala, new ByteArrayInputStream(new byte[0]));
    }

    private boolean buka(Intent i, int kode) {
        try {
            startActivityForResult(i, kode);
            return true;
        } catch (ActivityNotFoundException e) {
            pesan("Aplikasi pengelola file nggak ada di HP ini");
            return false;
        }
    }

    private void pesan(String s) {
        Toast.makeText(this, s, Toast.LENGTH_LONG).show();
    }

    @Override
    protected void onActivityResult(int kode, int hasil, Intent data) {
        Uri u = hasil == RESULT_OK && data != null ? data.getData() : null;
        if (kode == PILIH_FILE && tungguFile != null) {
            tungguFile.onReceiveValue(u == null ? null : new Uri[] {u});
            tungguFile = null;
        } else if (kode == SIMPAN_FILE) {
            String isi = isiSimpan;
            isiSimpan = null;
            if (u == null || isi == null) return;
            kerja.execute(() -> {
                String m = "File tersimpan";
                try (OutputStream o = getContentResolver().openOutputStream(u, "wt")) {
                    o.write(isi.getBytes(StandardCharsets.UTF_8));
                } catch (Exception e) {
                    Log.e("Money", "simpan file", e);
                    m = "Gagal menyimpan file";
                }
                String akhir = m;
                runOnUiThread(() -> pesan(akhir));
            });
        }
    }

    private static byte[] habiskan(InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
        return o.toByteArray();
    }

    private static final List<String> BURSA = Arrays.asList("indodax.com", "api.indodax.com", "www.tokocrypto.com", "www.tokocrypto.site");

    /** Kunci AES di Android Keystore: tidak bisa diambil keluar dari HP. */
    private static SecretKey kunciHp() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        SecretKey k = (SecretKey) ks.getKey("bursa", null);
        if (k != null) return k;
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder("bursa", KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }

    private void minta(int id, String metode, String url, JSONObject kepala, String badan) {
        int kode = 0;
        String set = "", isi = "";
        HttpURLConnection c = null;
        try {
            URL u = new URL(url);
            if (!u.getProtocol().matches("https?")) throw new IOException("protokol");
            c = (HttpURLConnection) u.openConnection();
            c.setConnectTimeout(6000);
            c.setReadTimeout(15000);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod(metode);
            for (Iterator<String> i = kepala.keys(); i.hasNext(); ) {
                String k = i.next();
                c.setRequestProperty(k, kepala.getString(k));
            }
            if ("POST".equals(metode)) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = c.getOutputStream()) {
                    o.write(badan.getBytes(StandardCharsets.UTF_8));
                }
            }
            int k = c.getResponseCode();
            InputStream in = k >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in != null) isi = new String(habiskan(in), StandardCharsets.UTF_8);
            if (c.getHeaderField("Set-Cookie") != null) set = c.getHeaderField("Set-Cookie");
            kode = k;
        } catch (Exception e) {
            Log.w("Money", "jaringan: " + e.getClass().getSimpleName()); // tanpa URL: bisa berisi tanda tangan
        } finally {
            if (c != null) c.disconnect();
        }
        String js = "balasanHP(" + id + "," + kode + "," + JSONObject.quote(set) + "," + JSONObject.quote(isi) + ")";
        runOnUiThread(() -> {
            if (!isDestroyed()) web.evaluateJavascript(js, null);
        });
    }

    /** Dipanggil dari app/hp.js. */
    private class Jembatan {
        @JavascriptInterface
        public String baca() throws IOException {
            try {
                return new String(berkas.readFully(), StandardCharsets.UTF_8);
            } catch (FileNotFoundException e) {
                return "";
            }
        }

        @JavascriptInterface
        public boolean tulis(String isi) {
            FileOutputStream o = null;
            try {
                o = berkas.startWrite();
                o.write(isi.getBytes(StandardCharsets.UTF_8));
                berkas.finishWrite(o);
                return true;
            } catch (IOException e) {
                Log.e("Money", "tulis data", e);
                if (o != null) berkas.failWrite(o);
                return false;
            }
        }

        @JavascriptInterface
        public void http(int id, String metode, String url, String cookie, String badan) {
            kerja.execute(() -> {
                JSONObject k = new JSONObject();
                try {
                    if (!cookie.isEmpty()) k.put("Cookie", cookie);
                } catch (JSONException e) {
                    Log.w("Money", "kepala", e);
                }
                minta(id, metode, url, k, badan);
            });
        }

        /** GET ke exchange. Hanya https dan hanya alamat yang dikenal. */
        @JavascriptInterface
        public void ambil(int id, String url, String kepala) throws JSONException {
            Uri u = Uri.parse(url);
            JSONObject k = new JSONObject(kepala);
            boolean boleh = "https".equals(u.getScheme()) && BURSA.contains(u.getHost());
            kerja.execute(() -> minta(id, "GET", boleh ? url : "", k, ""));
        }

        @JavascriptInterface
        public String rahasiaBaca() {
            try {
                byte[] b = rahasia.readFully();
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, kunciHp(), new GCMParameterSpec(128, b, 0, 12));
                return new String(c.doFinal(b, 12, b.length - 12), StandardCharsets.UTF_8);
            } catch (FileNotFoundException e) {
                return "";
            } catch (Exception e) {
                Log.e("Money", "baca kunci", e);
                return "";
            }
        }

        @JavascriptInterface
        public boolean rahasiaTulis(String isi) {
            FileOutputStream o = null;
            try {
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.ENCRYPT_MODE, kunciHp());
                byte[] b = c.doFinal(isi.getBytes(StandardCharsets.UTF_8));
                o = rahasia.startWrite();
                o.write(c.getIV());
                o.write(b);
                rahasia.finishWrite(o);
                return true;
            } catch (Exception e) {
                Log.e("Money", "tulis kunci", e);
                if (o != null) rahasia.failWrite(o);
                return false;
            }
        }

        @JavascriptInterface
        public void simpan(String nama, String isi, String tipe) {
            runOnUiThread(() -> {
                isiSimpan = isi;
                buka(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(tipe).putExtra(Intent.EXTRA_TITLE, nama), SIMPAN_FILE);
            });
        }

        @JavascriptInterface
        public void cetak() {
            runOnUiThread(() -> ((PrintManager) getSystemService(Context.PRINT_SERVICE)).print("Money - Laba Rugi", web.createPrintDocumentAdapter("Money"), new PrintAttributes.Builder().build()));
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void warna(String atas, String bawah, boolean terangAtas, boolean terangBawah) {
            runOnUiThread(() -> {
                int a = Color.parseColor(atas), w = Color.parseColor(bawah);
                akar.setBackground(new DuaWarna(a, w));
                getWindow().setStatusBarColor(a);
                getWindow().setNavigationBarColor(w);
                if (Build.VERSION.SDK_INT >= 30) {
                    int s = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS, n = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    getWindow().getInsetsController().setSystemBarsAppearance((terangAtas ? s : 0) | (terangBawah ? n : 0), s | n);
                } else {
                    getWindow().getDecorView().setSystemUiVisibility((terangAtas ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : 0) | (terangBawah ? View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : 0));
                }
            });
        }
    }

    // Belakang bar sistem: separuh atas dan separuh bawah beda warna.
    private static final class DuaWarna extends Drawable {
        private final Paint a = new Paint(), b = new Paint();
        DuaWarna(int atas, int bawah) { a.setColor(atas); b.setColor(bawah); }
        @Override public void draw(Canvas c) {
            Rect r = getBounds();
            c.drawRect(r.left, r.top, r.right, r.centerY(), a);
            c.drawRect(r.left, r.centerY(), r.right, r.bottom, b);
        }
        @Override public void setAlpha(int n) { }
        @Override public void setColorFilter(ColorFilter f) { }
        @Override @SuppressWarnings("deprecation") public int getOpacity() { return PixelFormat.OPAQUE; }
    }
}
