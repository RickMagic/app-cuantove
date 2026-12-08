package com.cuantove.app.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.widget.RemoteViews;
import com.cuantove.app.MainActivity;
import com.cuantove.app.R;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public final class WidgetUpdater {

    public static final String ACTION_WIDGET_REFRESH = "com.cuantove.app.widgets.ACTION_REFRESH";

    private WidgetUpdater() {}

    public static void refreshAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;

        int[] pillIds = manager.getAppWidgetIds(new ComponentName(context, PillWidgetProvider.class));
        for (int id : pillIds) {
            updatePillWidget(context, manager, id);
        }

        int[] squareIds = manager.getAppWidgetIds(new ComponentName(context, SquareWidgetProvider.class));
        for (int id : squareIds) {
            updateSquareWidget(context, manager, id);
        }

        int[] stripIds = manager.getAppWidgetIds(new ComponentName(context, StripWidgetProvider.class));
        for (int id : stripIds) {
            updateStripWidget(context, manager, id);
        }

        int[] duoIds = manager.getAppWidgetIds(new ComponentName(context, DuoWidgetProvider.class));
        for (int id : duoIds) {
            updateDuoWidget(context, manager, id);
        }
    }

    public static void updateSingleWidget(Context context, int appWidgetId) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        if (manager == null) return;

        android.appwidget.AppWidgetProviderInfo info = manager.getAppWidgetInfo(appWidgetId);
        if (info == null || info.provider == null) {
            refreshAllWidgets(context);
            return;
        }

        String cls = info.provider.getClassName();
        if (PillWidgetProvider.class.getName().equals(cls)) {
            updatePillWidget(context, manager, appWidgetId);
        } else if (SquareWidgetProvider.class.getName().equals(cls)) {
            updateSquareWidget(context, manager, appWidgetId);
        } else if (StripWidgetProvider.class.getName().equals(cls)) {
            updateStripWidget(context, manager, appWidgetId);
        } else if (DuoWidgetProvider.class.getName().equals(cls)) {
            updateDuoWidget(context, manager, appWidgetId);
        }
    }

    public static void updatePillWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        String currency = WidgetStore.getWidgetCurrency(context, appWidgetId);
        double rate = WidgetStore.getRate(context, currency);
        CurrencyVisual visual = visualFor(currency);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_pill);
        views.setImageViewResource(R.id.pill_dot, visual.dotRes);
        views.setTextViewText(R.id.pill_label, visual.shortCode);
        views.setTextViewText(R.id.pill_value, rate > 0d ? "Bs " + formatVes(rate) : "Bs --,--");

        bindRootAndRefresh(context, views, PillWidgetProvider.class, appWidgetId);
        manager.updateAppWidget(appWidgetId, views);
    }

    public static void updateSquareWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        String currency = WidgetStore.getWidgetCurrency(context, appWidgetId);
        double rate = WidgetStore.getRate(context, currency);
        CurrencyVisual visual = visualFor(currency);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_square);
        views.setTextViewText(R.id.square_badge, visual.symbol);
        views.setInt(R.id.square_badge, "setBackgroundResource", visual.pillBgRes);
        views.setTextColor(R.id.square_badge, visual.accentColor);

        views.setTextViewText(R.id.square_title, visual.title);
        views.setTextViewText(R.id.square_unit, "1 " + visual.unitSymbol + " hoy");
        views.setTextViewText(R.id.square_value, rate > 0d ? formatVes(rate) : "--,--");

        views.setTextViewText(R.id.square_source_pill, visual.sourceTag);
        views.setInt(R.id.square_source_pill, "setBackgroundResource", visual.pillBgRes);
        views.setTextColor(R.id.square_source_pill, visual.accentColor);
        views.setTextViewText(R.id.square_updated, formatTime(WidgetStore.getUpdatedAtMs(context)));

        bindRootAndRefresh(context, views, SquareWidgetProvider.class, appWidgetId);
        manager.updateAppWidget(appWidgetId, views);
    }

    public static void updateStripWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        double bcv = WidgetStore.getRate(context, WidgetStore.CURRENCY_BCV);
        double usdt = WidgetStore.getRate(context, WidgetStore.CURRENCY_USDT);
        double euro = WidgetStore.getRate(context, WidgetStore.CURRENCY_EURO);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_strip);
        views.setTextViewText(R.id.strip_bcv_value, bcv > 0d ? formatVes(bcv) : "--,--");
        views.setTextViewText(R.id.strip_usdt_value, usdt > 0d ? formatVes(usdt) : "--,--");
        views.setTextViewText(R.id.strip_euro_value, euro > 0d ? formatVes(euro) : "--,--");

        bindRootAndRefresh(context, views, StripWidgetProvider.class, appWidgetId);
        manager.updateAppWidget(appWidgetId, views);
    }

    public static void updateDuoWidget(Context context, AppWidgetManager manager, int appWidgetId) {
        double bcv = WidgetStore.getRate(context, WidgetStore.CURRENCY_BCV);
        double usdt = WidgetStore.getRate(context, WidgetStore.CURRENCY_USDT);

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_duo);
        views.setTextViewText(R.id.duo_bcv_value, bcv > 0d ? "Bs " + formatVes(bcv) : "Bs --,--");
        views.setTextViewText(R.id.duo_usdt_value, usdt > 0d ? "Bs " + formatVes(usdt) : "Bs --,--");
        views.setTextViewText(R.id.duo_updated, formatTime(WidgetStore.getUpdatedAtMs(context)));

        if (bcv > 0d && usdt > 0d) {
            double spreadPct = ((usdt - bcv) / bcv) * 100d;
            String sign = spreadPct >= 0d ? "+" : "-";
            views.setTextViewText(
                R.id.duo_spread_pill,
                "Brecha " + sign + formatOneDecimal(Math.abs(spreadPct)) + "%"
            );
        } else {
            views.setTextViewText(R.id.duo_spread_pill, "En vivo");
        }

        bindRootAndRefresh(context, views, DuoWidgetProvider.class, appWidgetId);
        manager.updateAppWidget(appWidgetId, views);
    }

    private static void bindRootAndRefresh(
        Context context,
        RemoteViews views,
        Class<?> providerClass,
        int appWidgetId
    ) {
        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent openPi = PendingIntent.getActivity(context, 3000 + appWidgetId, openIntent, flags);
        views.setOnClickPendingIntent(R.id.widget_root, openPi);

        Intent refreshIntent = new Intent(context, providerClass);
        refreshIntent.setAction(ACTION_WIDGET_REFRESH);
        PendingIntent refreshPi = PendingIntent.getBroadcast(context, 4000 + appWidgetId, refreshIntent, flags);
        views.setOnClickPendingIntent(R.id.btn_refresh, refreshPi);
    }

    private static CurrencyVisual visualFor(String currency) {
        if (WidgetStore.CURRENCY_USDT.equals(currency)) {
            return new CurrencyVisual("USDT", "USDT P2P", "₮", "₮", "Binance P2P",
                R.drawable.widget_dot_green, R.drawable.widget_pill_green, 0xFF32D74B);
        }
        if (WidgetStore.CURRENCY_EURO.equals(currency)) {
            return new CurrencyVisual("EUR", "Euro BCV", "€", "€", "Oficial",
                R.drawable.widget_dot_indigo, R.drawable.widget_pill_indigo, 0xFF9491FF);
        }
        if (WidgetStore.CURRENCY_PARALELO.equals(currency)) {
            return new CurrencyVisual("PAR", "Paralelo", "↗", "$", "Promedio",
                R.drawable.widget_dot_orange, R.drawable.widget_pill_orange, 0xFFFFB340);
        }
        return new CurrencyVisual("BCV", "Dólar BCV", "$", "$", "Oficial",
            R.drawable.widget_dot_blue, R.drawable.widget_pill_blue, 0xFF409CFF);
    }

    private static String formatVes(double value) {
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(new Locale("es", "VE"));
        symbols.setDecimalSeparator(',');
        symbols.setGroupingSeparator('.');
        DecimalFormat df = new DecimalFormat("#,##0.00", symbols);
        return df.format(value);
    }

    private static String formatOneDecimal(double value) {
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(new Locale("es", "VE"));
        symbols.setDecimalSeparator(',');
        DecimalFormat df = new DecimalFormat("0.0", symbols);
        return df.format(value);
    }

    private static String formatTime(long timestampMs) {
        if (timestampMs <= 0L) return "Toca ↻";
        SimpleDateFormat sdf = new SimpleDateFormat("HH:mm", Locale.getDefault());
        return sdf.format(new Date(timestampMs));
    }

    private static final class CurrencyVisual {
        final String shortCode;
        final String title;
        final String symbol;
        final String unitSymbol;
        final String sourceTag;
        final int dotRes;
        final int pillBgRes;
        final int accentColor;

        CurrencyVisual(
            String shortCode,
            String title,
            String symbol,
            String unitSymbol,
            String sourceTag,
            int dotRes,
            int pillBgRes,
            int accentColor
        ) {
            this.shortCode = shortCode;
            this.title = title;
            this.symbol = symbol;
            this.unitSymbol = unitSymbol;
            this.sourceTag = sourceTag;
            this.dotRes = dotRes;
            this.pillBgRes = pillBgRes;
            this.accentColor = accentColor;
        }
    }
}
