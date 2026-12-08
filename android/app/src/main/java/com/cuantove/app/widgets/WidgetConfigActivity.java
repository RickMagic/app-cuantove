package com.cuantove.app.widgets;

import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.os.Bundle;
import androidx.appcompat.app.AppCompatActivity;
import com.cuantove.app.R;

public class WidgetConfigActivity extends AppCompatActivity {

    private int appWidgetId = AppWidgetManager.INVALID_APPWIDGET_ID;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setResult(RESULT_CANCELED);

        Intent intent = getIntent();
        Bundle extras = intent != null ? intent.getExtras() : null;
        if (extras != null) {
            appWidgetId = extras.getInt(
                AppWidgetManager.EXTRA_APPWIDGET_ID,
                AppWidgetManager.INVALID_APPWIDGET_ID
            );
        }

        if (appWidgetId == AppWidgetManager.INVALID_APPWIDGET_ID) {
            finish();
            return;
        }

        setContentView(R.layout.activity_widget_config);

        findViewById(R.id.opt_bcv).setOnClickListener(v -> selectCurrency(WidgetStore.CURRENCY_BCV));
        findViewById(R.id.opt_usdt).setOnClickListener(v -> selectCurrency(WidgetStore.CURRENCY_USDT));
        findViewById(R.id.opt_euro).setOnClickListener(v -> selectCurrency(WidgetStore.CURRENCY_EURO));
        findViewById(R.id.opt_paralelo).setOnClickListener(v -> selectCurrency(WidgetStore.CURRENCY_PARALELO));
    }

    private void selectCurrency(String currency) {
        WidgetStore.setWidgetCurrency(this, appWidgetId, currency);
        WidgetUpdater.updateSingleWidget(this, appWidgetId);
        WidgetRefreshWorker.enqueueImmediateRefresh(this);

        Intent resultValue = new Intent();
        resultValue.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, appWidgetId);
        setResult(RESULT_OK, resultValue);
        finish();
    }
}
