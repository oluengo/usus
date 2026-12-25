package io.github.oluengo.usus;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

/** Puente con UsusTimerService: la web manda el estado de la sesión y de la cuenta atrás; los botones de la notificación vuelven aquí. */
@CapacitorPlugin(name = "UsusTimer", permissions = @Permission(alias = "notifications", strings = { Manifest.permission.POST_NOTIFICATIONS }))
public class UsusTimerPlugin extends Plugin {
    private static UsusTimerPlugin me;

    @Override public void load() { me = this; }
    @Override protected void handleOnResume() { UsusTimerService.appVisible = true; }
    @Override protected void handleOnPause() { UsusTimerService.appVisible = false; }

    static void fire(String a, long at) {
        if (me == null) return;
        JSObject d = new JSObject(); d.put("a", a); d.put("at", at);
        me.notifyListeners("action", d, true);
    }

    @PluginMethod
    public void show(PluginCall call) {
        UsusTimerService.St s = new UsusTimerService.St();
        s.title = call.getString("title", "Usus"); s.text = call.getString("text", "");
        s.endTitle = call.getString("endTitle", ""); s.endText = call.getString("endText", "");
        // optLong: las marcas de tiempo (Date.now()) llegan como Long y getDouble() las daría por 0
        s.start = call.getData().optLong("start", 0); s.end = call.getData().optLong("end", 0); s.rem = call.getData().optLong("rem", 0);
        s.paused = call.getBoolean("paused", false); s.actions = call.getBoolean("actions", false);
        s.lPause = call.getString("lPause", s.lPause); s.lResume = call.getString("lResume", s.lResume); s.lSkip = call.getString("lSkip", s.lSkip); s.lPaused = call.getString("lPaused", s.lPaused);
        s.sound = call.getBoolean("sound", true); s.vib = call.getBoolean("vib", true);
        try { UsusTimerService.apply(getContext(), s); call.resolve(); }
        catch (Exception e) { call.reject(e.getMessage()); }   // p. ej. Android no deja empezar el servicio desde segundo plano
    }

    @PluginMethod
    public void hide(PluginCall call) { UsusTimerService.stop(getContext()); call.resolve(); }

    /** Permiso de notificaciones (Android 13+); antes no hace falta */
    @PluginMethod
    public void ask(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) { ok(call, true); return; }
        requestPermissionForAlias("notifications", call, "asked");
    }
    @PermissionCallback
    private void asked(PluginCall call) { ok(call, getPermissionState("notifications") == PermissionState.GRANTED); }
    private void ok(PluginCall call, boolean g) { JSObject r = new JSObject(); r.put("granted", g); call.resolve(r); }

    /**
     * Aviso de versión nueva (USU-015): notificación que, al tocarla, abre Usus en «Actualizar a X».
     * No descarga ni instala nada por sí sola. Sin permiso de notificaciones devuelve shown=false y la web enseña el aviso dentro.
     * Solo acepta enlaces a las releases de Usus en GitHub.
     */
    static final String CH_UPD = "usus_update";
    static final int ID_UPD = 7403;
    @PluginMethod
    public void update(PluginCall call) {
        Context ctx = getContext();
        String url = call.getString("url", "");
        JSObject r = new JSObject();
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        boolean ok = (Build.VERSION.SDK_INT < 33 || getPermissionState("notifications") == PermissionState.GRANTED) && nm != null && nm.areNotificationsEnabled();
        if (!ok || url == null || !url.startsWith("https://github.com/oluengo/usus/releases/")) { r.put("shown", false); call.resolve(r); return; }
        try {
            if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(CH_UPD, call.getString("channel", "Updates"), NotificationManager.IMPORTANCE_DEFAULT));
            // Abre Usus en «Actualizar a X» (antes abría la página de la release)
            Intent view = new Intent(ctx, MainActivity.class).putExtra(UsusUpdatePlugin.EXTRA_OPEN, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(ctx, ID_UPD, view, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            String text = call.getString("text", "");
            nm.notify(ID_UPD, new NotificationCompat.Builder(ctx, CH_UPD)
                .setSmallIcon(R.drawable.ic_stat_usus).setContentTitle(call.getString("title", "Usus"))
                .setContentText(text).setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setContentIntent(pi).setAutoCancel(true).build());
            r.put("shown", true);
        } catch (Exception e) { r.put("shown", false); }
        call.resolve(r);
    }
}
