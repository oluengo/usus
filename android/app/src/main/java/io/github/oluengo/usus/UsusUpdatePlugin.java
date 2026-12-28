package io.github.oluengo.usus;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.HashSet;
import java.util.Set;

/**
 * Actualizar dentro de la app (USU-015), con el mismo método que Mimamori: descarga el APK de la release de GitHub
 * en la caché de la app, comprueba que es Usus, que es más nuevo y que lo firma el mismo certificado que la app
 * instalada (y su SHA-256, si la release lo publica), y se lo pasa a Android, que pide confirmación. Nunca se instala
 * sola. El archivo se borra al terminar o al fallar.
 */
@CapacitorPlugin(name = "UsusUpdate")
public class UsusUpdatePlugin extends Plugin {
    static final String EXTRA_OPEN = "usus_update";
    private static final String TAG = "Usus";
    private static final String ALLOWED = "https://github.com/oluengo/usus/releases/download/";
    private static UsusUpdatePlugin me;
    private static volatile boolean busy;

    @Override public void load() { me = this; }

    /** La notificación de versión nueva abre la app con este extra: la web enseña «Actualizar a X». */
    @Override protected void handleOnNewIntent(Intent intent) {
        if (intent != null && intent.getBooleanExtra(EXTRA_OPEN, false)) { intent.removeExtra(EXTRA_OPEN); notifyListeners("open", new JSObject(), true); }
    }

    @PluginMethod
    public void pending(PluginCall call) {
        Intent i = getActivity() != null ? getActivity().getIntent() : null;
        boolean open = i != null && i.getBooleanExtra(EXTRA_OPEN, false);
        if (open) i.removeExtra(EXTRA_OPEN);
        JSObject r = new JSObject(); r.put("open", open); call.resolve(r);
    }

    /** ¿Deja Android que Usus instale sus actualizaciones? (permiso «Instalar apps desconocidas») */
    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject r = new JSObject();
        r.put("ok", Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(r);
    }

    /** Abre los ajustes de Android de «Instalar apps desconocidas» para Usus */
    @PluginMethod
    public void settings(PluginCall call) {
        try {
            Intent i = Build.VERSION.SDK_INT >= 26
                ? new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()))
                : new Intent(Settings.ACTION_SECURITY_SETTINGS);
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) { call.reject(e.getMessage()); }
    }

    /** Descarga, comprueba y entrega a Android. Responde {ok} o {ok:false, err: net|sign|sha|old|pkg|fail}. */
    @PluginMethod
    public void install(PluginCall call) {
        String url = call.getString("url", "");
        String sha = call.getString("sha256", "");
        if (url == null || !url.startsWith(ALLOWED) || !url.endsWith(".apk")) { fail(call, "fail"); return; }
        if (busy) { fail(call, "fail"); return; }
        busy = true;
        final Context ctx = getContext().getApplicationContext();
        new Thread(() -> {
            File dir = new File(ctx.getCacheDir(), "updates"), file = new File(dir, "usus.apk");
            try {
                deleteAll(dir); dir.mkdirs();
                String got = download(url, file);
                if (sha != null && !sha.isEmpty() && !sha.equalsIgnoreCase(got)) { file.delete(); fail(call, "sha"); return; }
                String bad = verify(ctx, file);
                if (bad != null) { file.delete(); fail(call, bad); return; }
                commit(ctx, file);
                JSObject r = new JSObject(); r.put("ok", true); call.resolve(r);
            } catch (IOException e) {
                Log.w(TAG, "No se pudo descargar la actualización", e); fail(call, "net");
            } catch (Exception e) {
                Log.w(TAG, "No se pudo actualizar", e); fail(call, "fail");
            } finally {
                file.delete();   // los datos ya están en la sesión de Android, o ha fallado
                busy = false;
            }
        }).start();
    }

    private static void fail(PluginCall call, String err) {
        JSObject r = new JSObject(); r.put("ok", false); r.put("err", err); call.resolve(r);
    }

    private static void deleteAll(File f) {
        File[] in = f.listFiles();
        if (in != null) for (File x : in) deleteAll(x);
        f.delete();
    }

    private String download(String url, File file) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setInstanceFollowRedirects(true);
        try {
            int code = c.getResponseCode();
            if (code != 200) throw new IOException("GitHub ha respondido " + code);
            long size = c.getContentLengthLong(), got = 0;
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            int last = -1;
            try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(file)) {
                byte[] b = new byte[64 * 1024];
                for (int n; (n = in.read(b)) >= 0; ) {
                    out.write(b, 0, n); md.update(b, 0, n); got += n;
                    if (size > 0) { int p = (int) (got * 100 / size); if (p != last) { last = p; progress(p); } }
                }
            }
            if (size > 0 && got != size) throw new IOException("descarga incompleta");
            StringBuilder h = new StringBuilder();
            for (byte x : md.digest()) h.append(String.format("%02x", x));
            return h.toString();
        } finally { c.disconnect(); }
    }

    private static void progress(int p) {
        if (me == null) return;
        JSObject d = new JSObject(); d.put("p", p); me.notifyListeners("progress", d);
    }

    /** null si vale; si no, el motivo. Android vuelve a comprobar la firma al instalar; esto falla antes y más claro. */
    @SuppressWarnings("deprecation")
    private static String verify(Context ctx, File file) throws Exception {
        PackageManager pm = ctx.getPackageManager();
        // USU-018: también GET_SIGNATURES, como Installer.kt de Tansu: en algunos Android (9-10) signingInfo llega vacío al leer un APK
        int flags = PackageManager.GET_SIGNATURES | (Build.VERSION.SDK_INT >= 28 ? PackageManager.GET_SIGNING_CERTIFICATES : 0);
        PackageInfo up = pm.getPackageArchiveInfo(file.getPath(), flags);
        if (up == null) return "fail";
        PackageInfo own = pm.getPackageInfo(ctx.getPackageName(), flags);
        if (!ctx.getPackageName().equals(up.packageName)) return "pkg";
        Set<String> a = signers(up), b = signers(own);
        if (a.isEmpty() || !a.equals(b)) return "sign";
        long vu = Build.VERSION.SDK_INT >= 28 ? up.getLongVersionCode() : up.versionCode;
        long vo = Build.VERSION.SDK_INT >= 28 ? own.getLongVersionCode() : own.versionCode;
        if (vu <= vo) return "old";
        return null;
    }

    @SuppressWarnings("deprecation")
    private static Set<String> signers(PackageInfo info) throws Exception {
        Signature[] s = Build.VERSION.SDK_INT >= 28 && info.signingInfo != null ? info.signingInfo.getApkContentsSigners() : null;
        if (s == null || s.length == 0) s = info.signatures;   // si la nueva llega vacía, la antigua
        Set<String> out = new HashSet<>();
        if (s == null) return out;
        for (Signature x : s) {
            StringBuilder h = new StringBuilder();
            for (byte y : MessageDigest.getInstance("SHA-256").digest(x.toByteArray())) h.append(String.format("%02x", y));
            out.add(h.toString());
        }
        return out;
    }

    /** Sesión de PackageInstaller sin «sin confirmación»: Android siempre pide que confirmes. */
    private static void commit(Context ctx, File file) throws Exception {
        PackageInstaller inst = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        p.setAppPackageName(ctx.getPackageName());
        int id = inst.createSession(p);
        try (PackageInstaller.Session s = inst.openSession(id)) {
            try (OutputStream out = s.openWrite("usus", 0, file.length()); InputStream in = new FileInputStream(file)) {
                byte[] b = new byte[64 * 1024];
                for (int n; (n = in.read(b)) >= 0; ) out.write(b, 0, n);
                s.fsync(out);
            }
            Intent answer = new Intent(ctx, UsusUpdateReceiver.class);
            int fl = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
            s.commit(PendingIntent.getBroadcast(ctx, id, answer, fl).getIntentSender());
        }
    }

    /** Respuestas de Android mientras instala: confirm (esperando al usuario) · ok · fail · cancel */
    static void status(Context ctx, Intent intent) {
        int st = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
        String s;
        if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
            Intent confirm = Build.VERSION.SDK_INT >= 33 ? intent.getParcelableExtra(Intent.EXTRA_INTENT, Intent.class) : intent.getParcelableExtra(Intent.EXTRA_INTENT);
            if (confirm != null) { confirm.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); try { ctx.startActivity(confirm); s = "confirm"; } catch (Exception e) { s = "fail"; } }
            else s = "fail";
        } else if (st == PackageInstaller.STATUS_SUCCESS) s = "ok";
        else if (st == PackageInstaller.STATUS_FAILURE_ABORTED) s = "cancel";
        else { Log.w(TAG, "Actualización rechazada: " + st + " " + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)); s = "fail"; }
        if (me != null) { JSObject d = new JSObject(); d.put("s", s); me.notifyListeners("status", d, true); }
    }

}
