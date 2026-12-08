package com.cuantove.app.widgets;

import android.content.Context;
import android.content.SharedPreferences;

public final class WidgetStore {

    public static final String CURRENCY_BCV = "bcv";
    public static final String CURRENCY_USDT = "usdt";
    public static final String CURRENCY_EURO = "euro";
    public static final String CURRENCY_PARALELO = "paralelo";

    private static final String PREFS_NAME = "cuantove_widgets";
    private static final String KEY_BCV = "rate_bcv";
    private static final String KEY_USDT = "rate_usdt";
    private static final String KEY_EURO = "rate_euro";
    private static final String KEY_PARALELO = "rate_paralelo";
    private static final String KEY_UPDATED_AT = "updated_at_ms";
    private static final String KEY_WIDGET_CUR_PREFIX = "widget_currency_";

    private WidgetStore() {}

    private static SharedPreferences prefs(Context context) {
        return context.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static void saveRates(
        Context context,
        double bcv,
        double usdt,
        double paralelo,
        double euro
    ) {
        SharedPreferences.Editor editor = prefs(context).edit();
        boolean any = false;
        if (bcv > 0d && Double.isFinite(bcv)) {
            editor.putString(KEY_BCV, Double.toString(bcv));
            any = true;
        }
        if (usdt > 0d && Double.isFinite(usdt)) {
            editor.putString(KEY_USDT, Double.toString(usdt));
            any = true;
        }
        if (paralelo > 0d && Double.isFinite(paralelo)) {
            editor.putString(KEY_PARALELO, Double.toString(paralelo));
            any = true;
        }
        if (euro > 0d && Double.isFinite(euro)) {
            editor.putString(KEY_EURO, Double.toString(euro));
            any = true;
        }
        if (any) {
            editor.putLong(KEY_UPDATED_AT, System.currentTimeMillis());
        }
        editor.apply();
    }

    public static double getRate(Context context, String currency) {
        String key;
        if (CURRENCY_USDT.equals(currency)) key = KEY_USDT;
        else if (CURRENCY_EURO.equals(currency)) key = KEY_EURO;
        else if (CURRENCY_PARALELO.equals(currency)) key = KEY_PARALELO;
        else key = KEY_BCV;

        String raw = prefs(context).getString(key, null);
        if (raw == null || raw.isEmpty()) return 0d;
        try {
            double v = Double.parseDouble(raw);
            return Double.isFinite(v) && v > 0d ? v : 0d;
        } catch (NumberFormatException ignored) {
            return 0d;
        }
    }

    public static long getUpdatedAtMs(Context context) {
        return prefs(context).getLong(KEY_UPDATED_AT, 0L);
    }

    public static boolean hasAnyRate(Context context) {
        return getRate(context, CURRENCY_BCV) > 0d
            || getRate(context, CURRENCY_USDT) > 0d
            || getRate(context, CURRENCY_EURO) > 0d
            || getRate(context, CURRENCY_PARALELO) > 0d;
    }

    public static void setWidgetCurrency(Context context, int appWidgetId, String currency) {
        prefs(context).edit().putString(KEY_WIDGET_CUR_PREFIX + appWidgetId, normalizeCurrency(currency)).apply();
    }

    public static String getWidgetCurrency(Context context, int appWidgetId) {
        String stored = prefs(context).getString(KEY_WIDGET_CUR_PREFIX + appWidgetId, CURRENCY_BCV);
        return normalizeCurrency(stored);
    }

    public static void removeWidgetConfig(Context context, int appWidgetId) {
        prefs(context).edit().remove(KEY_WIDGET_CUR_PREFIX + appWidgetId).apply();
    }

    private static String normalizeCurrency(String raw) {
        if (CURRENCY_USDT.equals(raw) || CURRENCY_EURO.equals(raw) || CURRENCY_PARALELO.equals(raw)) {
            return raw;
        }
        return CURRENCY_BCV;
    }
}
