package io.github.oluengo.usus;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Respuestas de Android mientras instala una actualización (USU-015) */
public class UsusUpdateReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) { UsusUpdatePlugin.status(context, intent); }
}
