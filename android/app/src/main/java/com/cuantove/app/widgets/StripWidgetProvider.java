package com.cuantove.app.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;

public class StripWidgetProvider extends AppWidgetProvider {

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            WidgetUpdater.updateStripWidget(context, appWidgetManager, appWidgetId);
        }
        WidgetRefreshWorker.enqueueImmediateRefresh(context);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent != null && WidgetUpdater.ACTION_WIDGET_REFRESH.equals(intent.getAction())) {
            WidgetRefreshWorker.enqueueImmediateRefresh(context);
        }
    }
}
