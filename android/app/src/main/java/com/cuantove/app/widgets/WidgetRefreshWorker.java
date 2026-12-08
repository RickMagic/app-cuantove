package com.cuantove.app.widgets;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import com.cuantove.app.BuildConfig;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONArray;
import org.json.JSONObject;

public class WidgetRefreshWorker extends Worker {

    private static final String UNIQUE_REFRESH_WORK = "cuantove_widget_refresh_now";
    private static final String DOLARES_API = "https://ve.dolarapi.com/v1/dolares";
    private static final String EUROS_API = "https://ve.dolarapi.com/v1/euros";
    private static final String CRIPTOYA_USDT_API = "https://criptoya.com/api/binancep2p/USDT/VES/100";
    private static final int TIMEOUT_MS = 10_000;

    public WidgetRefreshWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    public static void enqueueImmediateRefresh(Context context) {
        Constraints constraints = new Constraints.Builder()
            .setRequiredNetworkType(NetworkType.CONNECTED)
            .build();

        OneTimeWorkRequest req = new OneTimeWorkRequest.Builder(WidgetRefreshWorker.class)
            .setConstraints(constraints)
            .build();

        WorkManager.getInstance(context.getApplicationContext())
            .enqueueUniqueWork(UNIQUE_REFRESH_WORK, ExistingWorkPolicy.REPLACE, req);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context ctx = getApplicationContext();

        double bcv = 0d;
        double paralelo = 0d;
        double euro = 0d;
        double usdt = 0d;

        String dolaresJson = httpGet(DOLARES_API);
        if (dolaresJson != null) {
            try {
                JSONArray arr = new JSONArray(dolaresJson);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item == null) continue;
                    String fuente = item.optString("fuente", "").trim().toLowerCase();
                    double val = pickValue(item);
                    if (val <= 0d) continue;
                    if ("oficial".equals(fuente)) bcv = val;
                    else if ("paralelo".equals(fuente)) paralelo = val;
                }
            } catch (Exception ignored) {}
        }

        String eurosJson = httpGet(EUROS_API);
        if (eurosJson != null) {
            try {
                JSONArray arr = new JSONArray(eurosJson);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject item = arr.optJSONObject(i);
                    if (item == null) continue;
                    String fuente = item.optString("fuente", "").trim().toLowerCase();
                    if (!"oficial".equals(fuente)) continue;
                    double val = pickValue(item);
                    if (val > 0d) euro = val;
                }
            } catch (Exception ignored) {}
        }

        String usdtJson = httpGet(CRIPTOYA_USDT_API);
        if (usdtJson != null) {
            try {
                JSONObject obj = new JSONObject(usdtJson);
                double ask = obj.optDouble("totalAsk", obj.optDouble("ask", 0d));
                double bid = obj.optDouble("totalBid", obj.optDouble("bid", 0d));
                if (ask > 0d && bid > 0d && Double.isFinite(ask) && Double.isFinite(bid)) {
                    usdt = (ask + bid) / 2d;
                } else if (ask > 0d && Double.isFinite(ask)) {
                    usdt = ask;
                } else if (bid > 0d && Double.isFinite(bid)) {
                    usdt = bid;
                }
            } catch (Exception ignored) {}
        }

        WidgetStore.saveRates(ctx, bcv, usdt, paralelo, euro);
        WidgetUpdater.refreshAllWidgets(ctx);
        return Result.success();
    }

    private static double pickValue(JSONObject item) {
        double p = item.optDouble("promedio", 0d);
        if (Double.isFinite(p) && p > 0d) return p;
        double v = item.optDouble("venta", 0d);
        if (Double.isFinite(v) && v > 0d) return v;
        return 0d;
    }

    private static String httpGet(String targetUrl) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(targetUrl);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(TIMEOUT_MS);
            conn.setReadTimeout(TIMEOUT_MS);
            conn.setRequestProperty("Accept", "application/json");
            conn.setRequestProperty("User-Agent", "CuantoVE-Widget/" + BuildConfig.VERSION_NAME);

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
            if (conn != null) conn.disconnect();
        }
    }
}
