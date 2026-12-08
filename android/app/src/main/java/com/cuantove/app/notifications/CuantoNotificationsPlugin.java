package com.cuantove.app.notifications;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.cuantove.app.widgets.WidgetStore;
import com.cuantove.app.widgets.WidgetUpdater;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

@CapacitorPlugin(
    name = "CuantoNotifications",
    permissions = {
        @Permission(
            alias = "notifications",
            strings = { Manifest.permission.POST_NOTIFICATIONS }
        )
    }
)
public class CuantoNotificationsPlugin extends Plugin {

    private static volatile String pendingAction = null;
    private static volatile CuantoNotificationsPlugin activeInstance = null;

    @Override
    public void load() {
        super.load();
        activeInstance = this;
        NotificationHelper.ensureChannels(getContext());
        NotificationPrefs.scheduleOrCancelWork(getContext());
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        super.handleOnDestroy();
    }

    public static void handleIncomingAction(String action) {
        if (action == null || action.isEmpty()) return;
        pendingAction = action;
        CuantoNotificationsPlugin instance = activeInstance;
        if (instance != null) {
            JSObject payload = new JSObject();
            payload.put("action", action);
            instance.notifyListeners("notificationAction", payload, true);
        }
    }

    @PluginMethod
    public void getStatus(PluginCall call) {
        Context ctx = getContext();
        JSObject result = buildStatusPayload(ctx);
        call.resolve(result);
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        Context ctx = getContext();
        NotificationHelper.ensureChannels(ctx);

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            JSObject res = new JSObject();
            res.put("permission", NotificationHelper.hasNotificationPermission(ctx) ? "granted" : "denied");
            NotificationPrefs.scheduleOrCancelWork(ctx);
            call.resolve(res);
            return;
        }

        if (NotificationHelper.hasNotificationPermission(ctx)) {
            JSObject res = new JSObject();
            res.put("permission", "granted");
            NotificationPrefs.scheduleOrCancelWork(ctx);
            call.resolve(res);
            return;
        }

        NotificationPrefs.markAskedPermission(ctx);
        requestPermissionForAlias("notifications", call, "notificationsPermissionCallback");
    }

    @PermissionCallback
    private void notificationsPermissionCallback(PluginCall call) {
        Context ctx = getContext();
        boolean granted = NotificationHelper.hasNotificationPermission(ctx);
        NotificationPrefs.scheduleOrCancelWork(ctx);
        JSObject res = new JSObject();
        res.put("permission", granted ? "granted" : "denied");
        call.resolve(res);
    }

    @PluginMethod
    public void syncPreferences(PluginCall call) {
        Context ctx = getContext();
        boolean enabled = call.getBoolean("enabled", NotificationPrefs.isEnabled(ctx));
        boolean muted = call.getBoolean("muted", NotificationPrefs.isMuted(ctx));
        boolean notifyBcv = call.getBoolean("notifyBcv", NotificationPrefs.isNotifyBcv(ctx));
        boolean notifyUpdates = call.getBoolean("notifyUpdates", NotificationPrefs.isNotifyUpdates(ctx));

        NotificationPrefs.saveUserPrefs(ctx, enabled, muted, notifyBcv, notifyUpdates);

        Double currentBcvUsd = call.getDouble("currentBcvUsd");
        Double currentBcvEur = call.getDouble("currentBcvEur");
        if (
            (currentBcvUsd != null && currentBcvUsd > 0d)
            || (currentBcvEur != null && currentBcvEur > 0d)
        ) {
            NotificationPrefs.saveLastBcvRates(
                ctx,
                currentBcvUsd != null ? currentBcvUsd : 0d,
                currentBcvEur != null ? currentBcvEur : 0d
            );
        }

        NotificationPrefs.scheduleOrCancelWork(ctx);
        call.resolve(buildStatusPayload(ctx));
    }

    @PluginMethod
    public void syncWidgetRates(PluginCall call) {
        Context ctx = getContext();
        double bcv = call.getDouble("bcv", 0d);
        double usdt = call.getDouble("usdt", 0d);
        double paralelo = call.getDouble("paralelo", 0d);
        double euro = call.getDouble("euro", 0d);

        WidgetStore.saveRates(ctx, bcv, usdt, paralelo, euro);
        WidgetUpdater.refreshAllWidgets(ctx);
        call.resolve();
    }

    @PluginMethod
    public void sendTestNotification(PluginCall call) {
        Context ctx = getContext();
        boolean muted = call.getBoolean("muted", NotificationPrefs.isMuted(ctx));
        boolean sent = NotificationHelper.showTestNotification(ctx, muted);
        JSObject res = new JSObject();
        res.put("sent", sent);
        call.resolve(res);
    }

    @PluginMethod
    public void openSystemSettings(PluginCall call) {
        Context ctx = getContext();
        try {
            Intent intent;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                intent.putExtra(Settings.EXTRA_APP_PACKAGE, ctx.getPackageName());
            } else {
                intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
                intent.setData(Uri.fromParts("package", ctx.getPackageName(), null));
            }
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("No se pudieron abrir los ajustes de notificaciones", e);
        }
    }

    @PluginMethod
    public void consumePendingAction(PluginCall call) {
        String action = pendingAction;
        pendingAction = null;
        JSObject res = new JSObject();
        if (action != null) {
            res.put("action", action);
        } else {
            res.put("action", JSObject.NULL);
        }
        call.resolve(res);
    }

    private JSObject buildStatusPayload(Context ctx) {
        boolean granted = NotificationHelper.hasNotificationPermission(ctx);
        String permission;
        if (granted) {
            permission = "granted";
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && !NotificationPrefs.hasAskedPermission(ctx)) {
            permission = "prompt";
        } else {
            permission = "denied";
        }

        JSObject result = new JSObject();
        result.put("supported", true);
        result.put("permission", permission);
        result.put("enabled", NotificationPrefs.isEnabled(ctx));
        result.put("muted", NotificationPrefs.isMuted(ctx));
        result.put("notifyBcv", NotificationPrefs.isNotifyBcv(ctx));
        result.put("notifyUpdates", NotificationPrefs.isNotifyUpdates(ctx));
        result.put("sdkInt", Build.VERSION.SDK_INT);
        return result;
    }
}
