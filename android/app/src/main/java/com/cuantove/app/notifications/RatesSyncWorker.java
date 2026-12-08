package com.cuantove.app.notifications;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.cuantove.app.BuildConfig;
import com.cuantove.app.widgets.WidgetStore;
import com.cuantove.app.widgets.WidgetUpdater;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

public class RatesSyncWorker extends Worker {

    private static final String DOLARES_API_URL = "https://ve.dolarapi.com/v1/dolares";
    private static final String EUROS_API_URL = "https://ve.dolarapi.com/v1/euros";
    private static final String GITHUB_LATEST_URL =
        "https://api.github.com/repos/RickMagic/app-cuantove/releases/latest";

    private static final double MIN_CHANGE_THRESHOLD_VES = 0.01d;
    private static final long UPDATE_CHECK_INTERVAL_MS = 6L * 60L * 60L * 1000L; // 6 horas
    private static final int HTTP_TIMEOUT_MS = 10_000;

    public RatesSyncWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();

        if (!NotificationPrefs.isEnabled(context) || !NotificationHelper.hasNotificationPermission(context)) {
            return Result.success();
        }

        boolean muted = NotificationPrefs.isMuted(context);

        if (NotificationPrefs.isNotifyBcv(context)) {
            checkBcvRates(context, muted);
        }

        if (NotificationPrefs.isNotifyUpdates(context)) {
            checkAppUpdate(context, muted);
        }

        return Result.success();
    }

    private void checkBcvRates(Context context, boolean muted) {
        double latestUsd = fetchOfficialRate(DOLARES_API_URL);
        double latestEur = fetchOfficialRate(EUROS_API_URL);

        if (latestUsd <= 0d && latestEur <= 0d) return;

        double prevUsd = NotificationPrefs.getLastBcvUsd(context);
        double prevEur = NotificationPrefs.getLastBcvEur(context);

        boolean usdChanged =
            latestUsd > 0d
            && prevUsd > 0d
            && Math.abs(latestUsd - prevUsd) >= MIN_CHANGE_THRESHOLD_VES;

        boolean eurChanged =
            latestEur > 0d
            && prevEur > 0d
            && Math.abs(latestEur - prevEur) >= MIN_CHANGE_THRESHOLD_VES;

        // Guardar siempre el nuevo valor base (si era el primer registro, no notificar falsa alerta)
        NotificationPrefs.saveLastBcvRates(
            context,
            latestUsd > 0d ? latestUsd : prevUsd,
            latestEur > 0d ? latestEur : prevEur
        );

        // Mantener sincronizados los widgets de la pantalla de inicio
        WidgetStore.saveRates(context, latestUsd, 0d, 0d, latestEur);
        WidgetUpdater.refreshAllWidgets(context);

        if (usdChanged || eurChanged) {
            NotificationHelper.showRateChangeNotification(
                context,
                muted,
                usdChanged,
                latestUsd,
                prevUsd,
                eurChanged,
                latestEur,
                prevEur
            );
        }
    }

    private void checkAppUpdate(Context context, boolean muted) {
        long now = System.currentTimeMillis();
        long lastCheck = NotificationPrefs.getLastUpdateCheckMs(context);
        if (now - lastCheck < UPDATE_CHECK_INTERVAL_MS) {
            return;
        }

        String rawJson = httpGet(GITHUB_LATEST_URL);
        if (rawJson == null) return;

        NotificationPrefs.setLastUpdateCheckMs(context, now);

        try {
            JSONObject obj = new JSONObject(rawJson);
            if (obj.optBoolean("draft", false) || obj.optBoolean("prerelease", false)) {
                return;
            }
            String tagName = obj.optString("tag_name", "");
            if (tagName.isEmpty()) return;

            String candidateVersion = normalizeVersion(tagName);
            String installedVersion = normalizeVersion(BuildConfig.VERSION_NAME);
            String lastNotified = NotificationPrefs.getLastNotifiedVersion(context);

            if (compareSemver(candidateVersion, installedVersion) > 0 && !candidateVersion.equals(lastNotified)) {
                NotificationPrefs.setLastNotifiedVersion(context, candidateVersion);
                NotificationHelper.showUpdateAvailableNotification(context, muted, candidateVersion);
            }
        } catch (Exception ignored) {
            // Ignorar respuestas inesperadas de GitHub
        }
    }

    private double fetchOfficialRate(String endpointUrl) {
        String rawJson = httpGet(endpointUrl);
        if (rawJson == null) return 0d;

        try {
            JSONArray array = new JSONArray(rawJson);
            for (int i = 0; i < array.length(); i++) {
                JSONObject item = array.optJSONObject(i);
                if (item == null) continue;
                String fuente = item.optString("fuente", "").trim().toLowerCase();
                if (!"oficial".equals(fuente)) continue;

                double promedio = item.optDouble("promedio", 0d);
                if (Double.isFinite(promedio) && promedio > 0d) return promedio;

                double venta = item.optDouble("venta", 0d);
                if (Double.isFinite(venta) && venta > 0d) return venta;
            }
        } catch (Exception ignored) {
            return 0d;
        }
        return 0d;
    }

    private String httpGet(String targetUrl) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(targetUrl);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(HTTP_TIMEOUT_MS);
            conn.setReadTimeout(HTTP_TIMEOUT_MS);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "CuantoVE-Android/" + BuildConfig.VERSION_NAME);

            int code = conn.getResponseCode();
            if (code < 200 || code >= 300) return null;

            try (
                InputStream is = conn.getInputStream();
                BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))
            ) {
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    sb.append(line);
                }
                return sb.toString();
            }
        } catch (Exception ignored) {
            return null;
        } finally {
            if (conn != null) {
                conn.disconnect();
            }
        }
    }

    static String normalizeVersion(String raw) {
        if (raw == null) return "0.0.0";
        String cleaned = raw.trim().replaceFirst("^[vV]\\.?\\s*", "");
        int dashIndex = cleaned.indexOf('-');
        if (dashIndex >= 0) {
            cleaned = cleaned.substring(0, dashIndex);
        }
        return cleaned.trim();
    }

    static int compareSemver(String a, String b) {
        String[] pa = normalizeVersion(a).split("\\.");
        String[] pb = normalizeVersion(b).split("\\.");
        int maxLen = Math.max(Math.max(pa.length, pb.length), 3);
        for (int i = 0; i < maxLen; i++) {
            int va = i < pa.length ? parseIntSafe(pa[i]) : 0;
            int vb = i < pb.length ? parseIntSafe(pb[i]) : 0;
            if (va != vb) return va > vb ? 1 : -1;
        }
        return 0;
    }

    private static int parseIntSafe(String raw) {
        try {
            return Integer.parseInt(raw.trim());
        } catch (Exception ignored) {
            return 0;
        }
    }
}
