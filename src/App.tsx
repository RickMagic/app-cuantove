import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import {
  ArrowLeftRight,
  Check,
  Coins,
  Euro,
  Keyboard,
  Landmark,
  RefreshCw,
  ShoppingCart,
  SlidersHorizontal,
  TrendingUp,
  WifiOff,
} from 'lucide-react';
import {
  BentoCard,
  ChristmasBackdrop,
  ConvenienceComparator,
  CopyToast,
  GroupedList,
  GroupedListRow,
  IosButton,
  LaunchSplash,
  MarketCartSheet,
  NumericKeypad,
  QuickPresetStrip,
  RateRowSkeleton,
  RateTrendCard,
  RatesDetailSheet,
  SantaHatMark,
  SegmentedControl,
  SettingsSheet,
  StatusPill,
  ThemeToggleButton,
  ThumbActionDock,
  UpdateBanner,
  UpdateSheet,
} from './components';
import type { ComparatorCopyId, SegmentOption } from './components';
import {
  useAppUpdate,
  useConverter,
  useMarketCart,
  useNotifications,
  useRateHistory,
  useRates,
  useSettings,
  useTheme,
} from './hooks';
import type { ConversionDirection } from './hooks';
import { syncWidgetRates } from './services';
import type { NotificationTapAction } from './services';
import type {
  DisplayRateKey,
  NumberLocale,
  RateKey,
  ThemePreference,
} from './types/currency';
import { copyToClipboard } from './utils/clipboard';
import {
  CURRENCY_META,
  computeRateConversions,
  formatLiveInput,
} from './utils/converter';
import { formatAmount, formatSpreadPercent } from './utils/format';
import {
  hapticMedium,
  hapticSelection,
  hapticSuccess,
  hapticTap,
} from './utils/haptics';

interface RateRowVisual {
  key: RateKey;
  title: string;
  symbol: string;
  tintBg: string;
  tintColor: string;
  icon: typeof Landmark;
}

const RATE_VISUALS: readonly RateRowVisual[] = [
  {
    key: 'bcv',
    title: 'Dólar BCV',
    symbol: '$',
    tintBg: 'var(--ios-blue-soft)',
    tintColor: 'var(--ios-blue)',
    icon: Landmark,
  },
  {
    key: 'usdt',
    title: 'USDT',
    symbol: 'USDT',
    tintBg: 'var(--ios-green-soft)',
    tintColor: 'var(--ios-green)',
    icon: Coins,
  },
  {
    key: 'paralelo',
    title: 'Dólar Paralelo',
    symbol: '$',
    tintBg: 'var(--ios-orange-soft)',
    tintColor: 'var(--ios-orange)',
    icon: TrendingUp,
  },
  {
    key: 'euro',
    title: 'Euro BCV',
    symbol: '€',
    tintBg: 'var(--ios-indigo-soft)',
    tintColor: 'var(--ios-indigo)',
    icon: Euro,
  },
];

const RATE_KEYS: readonly RateKey[] = RATE_VISUALS.map((r) => r.key);
const RATE_SYMBOLS: Record<RateKey, string> = {
  bcv: '$',
  usdt: 'USDT',
  paralelo: '$',
  euro: '€',
};

function getHeroFontClass(formattedText: string): string {
  const len = formattedText.length;
  if (len <= 9) return 'text-[clamp(1.9rem,8.5vw,2.65rem)] min-[680px]:text-[clamp(1.85rem,3.6vw,2.75rem)]';
  if (len <= 12) return 'text-[clamp(1.5rem,6.8vw,2.05rem)] min-[680px]:text-[clamp(1.5rem,2.8vw,2.15rem)]';
  return 'text-[clamp(1.25rem,5.4vw,1.65rem)] min-[680px]:text-[clamp(1.25rem,2.2vw,1.7rem)]';
}

function useIsWideLayout(): boolean {
  const [isWide, setIsWide] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(min-width: 680px)').matches
      : false,
  );

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 680px)');
    const onChange = (event: MediaQueryListEvent) => setIsWide(event.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  return isWide;
}

export function App() {
  const { preference, isDark, setTheme, toggleLightDark } = useTheme();
  const {
    settings,
    setLocale,
    setDecimals,
    setCustomRateVes,
    setHapticsEnabled,
    setChristmasMode,
  } = useSettings();
  const {
    snapshot,
    isInitialLoading,
    isRefreshing,
    hasAnyRate,
    statusTone,
    statusLabel,
    refresh,
  } = useRates();
  const {
    history,
    isLoading: isHistoryLoading,
    refreshHistory,
  } = useRateHistory();

  const [ratesSheetOpen, setRatesSheetOpen] = useState(false);
  const [settingsSheetOpen, setSettingsSheetOpen] = useState(false);
  const [updateSheetOpen, setUpdateSheetOpen] = useState(false);
  const [cartSheetOpen, setCartSheetOpen] = useState(false);
  const [keypadOpen, setKeypadOpen] = useState(false);
  const [launchSplashMounted, setLaunchSplashMounted] = useState(true);
  const [launchAppRevealed, setLaunchAppRevealed] = useState(false);
  const isWideLayout = useIsWideLayout();
  const marketCart = useMarketCart();

  const {
    availableUpdate,
    showBanner: showUpdateBanner,
    status: updateStatus,
    checkForUpdates,
    dismissBanner: dismissUpdateBanner,
    openDownload: openUpdateDownload,
  } = useAppUpdate();

  const rates = snapshot?.rates ?? {};

  const handleNotificationTap = useCallback(
    (action: NotificationTapAction) => {
      if (action === 'open_update') {
        void (async () => {
          const found = await checkForUpdates(true);
          if (found) {
            setSettingsSheetOpen(false);
            setRatesSheetOpen(false);
            setUpdateSheetOpen(true);
          }
        })();
        return;
      }
      void refresh();
    },
    [checkForUpdates, refresh],
  );

  const {
    status: notificationStatus,
    setEnabled: setNotificationsEnabled,
    setMuted: setNotificationsMuted,
    setNotifyBcv,
    setNotifyUpdates,
    sendTest: sendTestNotification,
    openSystemSettings: openNotificationSystemSettings,
  } = useNotifications({
    bcvUsd: rates.bcv?.vesPerUnit,
    bcvEur: rates.euro?.vesPerUnit,
    onNotificationTap: handleNotificationTap,
  });

  // Sincronizar tasas frescas con los 4 Widgets de la pantalla de inicio en Android
  useEffect(() => {
    const bcv = rates.bcv?.vesPerUnit;
    const usdt = rates.usdt?.vesPerUnit;
    const paralelo = rates.paralelo?.vesPerUnit;
    const euro = rates.euro?.vesPerUnit;
    if (!bcv && !usdt && !paralelo && !euro) return;
    void syncWidgetRates({ bcv, usdt, paralelo, euro });
  }, [
    rates.bcv?.vesPerUnit,
    rates.usdt?.vesPerUnit,
    rates.paralelo?.vesPerUnit,
    rates.euro?.vesPerUnit,
  ]);

  // Cerrar el teclado de la app si se abre un Bottom Sheet
  useEffect(() => {
    if (ratesSheetOpen || settingsSheetOpen || updateSheetOpen || cartSheetOpen) {
      setKeypadOpen(false);
    }
  }, [ratesSheetOpen, settingsSheetOpen, updateSheetOpen, cartSheetOpen]);

  // En PC, Enter cierra el teclado desplegable
  useEffect(() => {
    if (!keypadOpen) return;
    const onEnter = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        setKeypadOpen(false);
      }
    };
    window.addEventListener('keydown', onEnter);
    return () => window.removeEventListener('keydown', onEnter);
  }, [keypadOpen]);

  const anySheetOpen =
    ratesSheetOpen || settingsSheetOpen || updateSheetOpen || cartSheetOpen;

  const converter = useConverter({
    rates,
    maxDecimals: settings.decimals,
    keyboardEnabled: !anySheetOpen,
  });

  const {
    currency,
    direction,
    useEuro,
    rawInput,
    numericAmount,
    swapCount,
    appendDigit,
    appendDoubleZero,
    appendDecimal,
    backspace,
    clear,
    setPresetAmount,
    setDirection,
    toggleEuroMode,
    swapCurrency,
  } = converter;

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [justCopiedPrimary, setJustCopiedPrimary] = useState<boolean>(false);

  const toastTimerRef = useRef<number | null>(null);
  const copyResetTimerRef = useRef<number | null>(null);
  const feedScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (copyResetTimerRef.current !== null) {
        window.clearTimeout(copyResetTimerRef.current);
      }
    };
  }, []);

  const showCopyFeedback = useCallback(
    (displayText: string, itemId: string | null, isPrimary: boolean) => {
      hapticSuccess(settings.hapticsEnabled);
      setToastMessage(`Copiado · ${displayText}`);
      setCopiedId(itemId);
      setJustCopiedPrimary(isPrimary);

      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (copyResetTimerRef.current !== null) {
        window.clearTimeout(copyResetTimerRef.current);
      }

      toastTimerRef.current = window.setTimeout(() => {
        setToastMessage(null);
      }, 1800);

      copyResetTimerRef.current = window.setTimeout(() => {
        setCopiedId(null);
        setJustCopiedPrimary(false);
      }, 1500);
    },
    [settings.hapticsEnabled],
  );

  const directionSegments = useMemo<
    readonly SegmentOption<ConversionDirection>[]
  >(
    () => [
      {
        value: 'FOREIGN_TO_VES',
        label: useEuro ? 'Euros → Bs' : 'Dólares → Bs',
      },
      {
        value: 'VES_TO_FOREIGN',
        label: useEuro ? 'Bolívares → €' : 'Bolívares → $',
      },
    ],
    [useEuro],
  );

  const activeMeta = CURRENCY_META[currency];
  const formattedInput = useMemo(
    () => formatLiveInput(rawInput, settings.locale),
    [rawInput, settings.locale],
  );

  const spreadBcvUsdt = useMemo(() => {
    const bcv = rates.bcv?.vesPerUnit;
    const usdt = rates.usdt?.vesPerUnit;
    if (!bcv || !usdt) return null;
    return formatSpreadPercent(bcv, usdt, settings.locale);
  }, [rates.bcv?.vesPerUnit, rates.usdt?.vesPerUnit, settings.locale]);

  const conversions = useMemo(
    () =>
      computeRateConversions({
        currency,
        amount: numericAmount,
        rates,
        keys: RATE_KEYS,
        symbols: RATE_SYMBOLS,
        locale: settings.locale,
        decimals: settings.decimals,
      }),
    [currency, numericAmount, rates, settings.decimals, settings.locale],
  );

  const customRow = useMemo(() => {
    const customRate = settings.customRateVes;
    if (!customRate || customRate <= 0) return null;

    let totalVes: number | null;
    if (currency === 'VES') {
      totalVes = numericAmount;
    } else if (currency === 'USD') {
      totalVes = numericAmount * customRate;
    } else {
      const anchor = activeMeta.anchorRate;
      const anchorRate = anchor ? rates[anchor]?.vesPerUnit : undefined;
      totalVes = anchorRate ? numericAmount * anchorRate : null;
    }

    if (totalVes === null) return null;

    const isVesOutput = currency === 'USD';
    const value = isVesOutput ? totalVes : totalVes / customRate;
    const plain = formatAmount(value, settings.locale, settings.decimals);

    return {
      formattedOutput: isVesOutput ? `Bs ${plain}` : `$ ${plain}`,
      copyPlainValue: plain,
      formattedRate: `Bs ${formatAmount(customRate, settings.locale, 2)}`,
    };
  }, [
    activeMeta.anchorRate,
    currency,
    numericAmount,
    rates,
    settings.customRateVes,
    settings.decimals,
    settings.locale,
  ]);

  const primaryRow = useMemo(() => {
    if (currency === 'VES') {
      return conversions.find((c) => c.key === 'bcv' && !c.isUnavailable) ?? null;
    }
    return (
      conversions.find((c) => c.isPrimaryVesRow && !c.isUnavailable) ??
      conversions.find((c) => !c.isUnavailable) ??
      null
    );
  }, [conversions, currency]);

  const handleCopyRow = useCallback(
    async (
      rowKey: DisplayRateKey,
      formattedOutput: string,
      plainValue: string,
    ) => {
      if (!plainValue) return;
      const ok = await copyToClipboard(plainValue);
      if (ok) {
        showCopyFeedback(formattedOutput, rowKey, false);
      }
    },
    [showCopyFeedback],
  );

  const handleCopyComparator = useCallback(
    async (id: ComparatorCopyId, displayText: string, plainValue: string) => {
      if (!plainValue) return;
      const ok = await copyToClipboard(plainValue);
      if (ok) {
        showCopyFeedback(displayText, id, false);
      }
    },
    [showCopyFeedback],
  );

  const handleCopyPrimary = useCallback(async () => {
    if (!primaryRow || !primaryRow.copyPlainValue) return;
    const ok = await copyToClipboard(primaryRow.copyPlainValue);
    if (ok) {
      showCopyFeedback(primaryRow.formattedOutput, primaryRow.key, true);
    }
  }, [primaryRow, showCopyFeedback]);

  // Handlers con feedback háptico coherente
  const onDigit = useCallback(
    (d: string) => {
      hapticTap(settings.hapticsEnabled);
      appendDigit(d);
    },
    [appendDigit, settings.hapticsEnabled],
  );

  const onDoubleZero = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    appendDoubleZero();
  }, [appendDoubleZero, settings.hapticsEnabled]);

  const onDecimal = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    appendDecimal();
  }, [appendDecimal, settings.hapticsEnabled]);

  const onBackspace = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    backspace();
  }, [backspace, settings.hapticsEnabled]);

  const onClear = useCallback(() => {
    hapticMedium(settings.hapticsEnabled);
    clear();
  }, [clear, settings.hapticsEnabled]);

  const onDirectionChange = useCallback(
    (next: ConversionDirection) => {
      hapticSelection(settings.hapticsEnabled);
      setDirection(next);
    },
    [setDirection, settings.hapticsEnabled],
  );

  const onToggleEuro = useCallback(() => {
    hapticSelection(settings.hapticsEnabled);
    toggleEuroMode();
  }, [settings.hapticsEnabled, toggleEuroMode]);

  const onSwap = useCallback(() => {
    hapticMedium(settings.hapticsEnabled);
    swapCurrency();
  }, [settings.hapticsEnabled, swapCurrency]);

  const onRefresh = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    void refresh();
    void refreshHistory(true);
  }, [refresh, refreshHistory, settings.hapticsEnabled]);

  const onSelectPreset = useCallback(
    (rawValue: string, isAutoBcv?: boolean) => {
      hapticSelection(settings.hapticsEnabled);
      setPresetAmount(rawValue, Boolean(isAutoBcv));
    },
    [setPresetAmount, settings.hapticsEnabled],
  );

  const onChartScrubStep = useCallback(() => {
    hapticSelection(settings.hapticsEnabled);
  }, [settings.hapticsEnabled]);

  const onToggleTheme = useCallback(() => {
    hapticSelection(settings.hapticsEnabled);
    toggleLightDark();
  }, [settings.hapticsEnabled, toggleLightDark]);

  const onOpenRatesSheet = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    setRatesSheetOpen(true);
  }, [settings.hapticsEnabled]);

  const onOpenSettingsSheet = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    setSettingsSheetOpen(true);
  }, [settings.hapticsEnabled]);

  const onOpenUpdateSheet = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    setSettingsSheetOpen(false);
    setUpdateSheetOpen(true);
  }, [settings.hapticsEnabled]);

  const onDismissUpdateBanner = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    dismissUpdateBanner();
  }, [dismissUpdateBanner, settings.hapticsEnabled]);

  const onCheckUpdatesManual = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    void checkForUpdates(true);
  }, [checkForUpdates, settings.hapticsEnabled]);

  const onDownloadUpdate = useCallback(() => {
    hapticSuccess(settings.hapticsEnabled);
    openUpdateDownload();
    setUpdateSheetOpen(false);
  }, [openUpdateDownload, settings.hapticsEnabled]);

  const onLaterUpdate = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    dismissUpdateBanner();
    setUpdateSheetOpen(false);
  }, [dismissUpdateBanner, settings.hapticsEnabled]);

  const onOpenKeypad = useCallback(() => {
    if (isWideLayout) return;
    hapticTap(settings.hapticsEnabled);
    setKeypadOpen(true);
    feedScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [isWideLayout, settings.hapticsEnabled]);

  const onCloseKeypad = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    setKeypadOpen(false);
  }, [settings.hapticsEnabled]);

  const onThemeChange = useCallback(
    (next: ThemePreference) => {
      hapticSelection(settings.hapticsEnabled);
      setTheme(next);
    },
    [setTheme, settings.hapticsEnabled],
  );

  const onChristmasModeChange = useCallback(
    (enabled: boolean) => {
      hapticSelection(settings.hapticsEnabled);
      setChristmasMode(enabled);
    },
    [setChristmasMode, settings.hapticsEnabled],
  );

  const onLocaleChange = useCallback(
    (next: NumberLocale) => {
      hapticSelection(settings.hapticsEnabled);
      setLocale(next);
    },
    [setLocale, settings.hapticsEnabled],
  );

  const onDecimalsChange = useCallback(
    (next: 2 | 4) => {
      hapticSelection(settings.hapticsEnabled);
      setDecimals(next);
    },
    [setDecimals, settings.hapticsEnabled],
  );

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 2200);
  }, []);

  const onHapticsChange = useCallback(
    (enabled: boolean) => {
      setHapticsEnabled(enabled);
      if (enabled) hapticSelection(true);
    },
    [setHapticsEnabled],
  );

  const onNotificationsEnabledChange = useCallback(
    (enabled: boolean) => {
      hapticSelection(settings.hapticsEnabled);
      void (async () => {
        const active = await setNotificationsEnabled(enabled);
        if (enabled && !active && notificationStatus.supported) {
          showToast('Permite notificaciones en Android');
        }
      })();
    },
    [
      notificationStatus.supported,
      setNotificationsEnabled,
      settings.hapticsEnabled,
      showToast,
    ],
  );

  const onNotificationsMutedChange = useCallback(
    (muted: boolean) => {
      hapticSelection(settings.hapticsEnabled);
      void setNotificationsMuted(muted);
    },
    [setNotificationsMuted, settings.hapticsEnabled],
  );

  const onNotifyBcvChange = useCallback(
    (enabled: boolean) => {
      hapticSelection(settings.hapticsEnabled);
      void setNotifyBcv(enabled);
    },
    [setNotifyBcv, settings.hapticsEnabled],
  );

  const onNotifyUpdatesChange = useCallback(
    (enabled: boolean) => {
      hapticSelection(settings.hapticsEnabled);
      void setNotifyUpdates(enabled);
    },
    [setNotifyUpdates, settings.hapticsEnabled],
  );

  const onTestNotification = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    if (!notificationStatus.supported) {
      showToast('Prueba disponible en el APK Android');
      return;
    }
    void (async () => {
      const sent = await sendTestNotification();
      if (sent) {
        hapticSuccess(settings.hapticsEnabled);
        showToast(
          notificationStatus.muted
            ? 'Notificación silenciosa enviada'
            : 'Notificación de prueba enviada',
        );
      } else {
        showToast('Habilita el permiso en Android');
      }
    })();
  }, [
    notificationStatus.muted,
    notificationStatus.supported,
    sendTestNotification,
    settings.hapticsEnabled,
    showToast,
  ]);

  const onOpenNotificationSettings = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    void openNotificationSystemSettings();
  }, [openNotificationSystemSettings, settings.hapticsEnabled]);

  const onSaveCustomRate = useCallback(
    (rateVes: number | null) => {
      setCustomRateVes(rateVes);
      if (rateVes !== null) {
        hapticSuccess(settings.hapticsEnabled);
      } else {
        hapticTap(settings.hapticsEnabled);
      }
    },
    [setCustomRateVes, settings.hapticsEnabled],
  );

  const swapPairLabel =
    direction === 'VES_TO_FOREIGN'
      ? `Bs ↔ ${useEuro ? '€' : '$'}`
      : `${useEuro ? '€' : '$'} ↔ Bs`;

  const heroTitle =
    direction === 'VES_TO_FOREIGN'
      ? 'Monto en Bolívares'
      : useEuro
        ? 'Monto en Euros'
        : 'Monto en Dólares';

  const heroCardNode = (
    <section className="relative shrink-0 overflow-hidden rounded-[22px]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[22px] opacity-90 blur-2xl"
        style={{
          background:
            'radial-gradient(circle at 18% 22%, var(--ios-ambient-a), transparent 58%), radial-gradient(circle at 86% 80%, var(--ios-ambient-b), transparent 55%)',
        }}
      />

      <BentoCard
        variant="glass"
        radius="lg"
        className="relative px-4 pt-2.5 pb-3"
        style={
          !isWideLayout && keypadOpen
            ? {
                boxShadow:
                  '0 0 0 1.5px var(--ios-cta-bg), var(--ios-glass-shadow)',
              }
            : {
                borderColor: 'var(--ios-hero-border)',
              }
        }
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className="ios-footnote truncate"
            style={{ color: 'var(--ios-label-secondary)' }}
          >
            {heroTitle}
          </span>

          <div className="flex shrink-0 items-center gap-1.5">
            {direction === 'FOREIGN_TO_VES' ? (
              <button
                type="button"
                onClick={onToggleEuro}
                aria-label={useEuro ? 'Cambiar a Dólares' : 'Cambiar a Euros'}
                className="ios-press cursor-pointer rounded-full border-0 px-2.5 py-0.5 text-[11.5px] font-semibold"
                style={
                  useEuro
                    ? {
                        backgroundColor: 'var(--ios-indigo-soft)',
                        color: 'var(--ios-indigo)',
                      }
                    : {
                        backgroundColor: 'var(--ios-fill-tertiary)',
                        color: 'var(--ios-label-secondary)',
                      }
                }
              >
                {useEuro ? 'Usar $' : 'Usar €'}
              </button>
            ) : null}

            <button
              type="button"
              onClick={onSwap}
              aria-label={`Intercambiar ${swapPairLabel}`}
              className="ios-press inline-flex cursor-pointer items-center gap-1 rounded-full border-0 px-2.5 py-0.5 text-[11.5px] font-semibold tracking-tight tabular-nums"
              style={{
                backgroundColor: 'var(--ios-blue-soft)',
                color: 'var(--ios-blue)',
              }}
            >
              <ArrowLeftRight className="h-3 w-3" strokeWidth={2.3} />
              <span>{swapPairLabel}</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenKeypad}
          aria-label="Editar monto con teclado numérico"
          aria-expanded={!isWideLayout ? keypadOpen : true}
          className="ios-press mt-1 flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 border-0 bg-transparent p-0 text-left"
        >
          <div className="flex min-w-0 items-baseline gap-2">
            <span
              className="text-[22px] font-semibold tracking-tight"
              style={{ color: 'var(--ios-label-secondary)' }}
            >
              {activeMeta.symbol}
            </span>

            <span
              aria-live="polite"
              className={[
                'truncate leading-[1.04] font-bold tracking-[-0.034em] tabular-nums',
                getHeroFontClass(formattedInput),
              ].join(' ')}
              style={{
                color:
                  rawInput === '0'
                    ? 'var(--ios-label-tertiary)'
                    : 'var(--ios-label-primary)',
              }}
            >
              {formattedInput}
            </span>

            {!isWideLayout && keypadOpen ? (
              <span
                aria-hidden="true"
                className="ios-caret inline-block h-[28px] w-[2.5px] shrink-0 self-center rounded-full"
                style={{ backgroundColor: 'var(--ios-blue)' }}
              />
            ) : null}
          </div>

          {!isWideLayout && !keypadOpen ? (
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] font-semibold"
              style={{
                backgroundColor: 'var(--ios-fill-tertiary)',
                color: 'var(--ios-label-secondary)',
              }}
            >
              <Keyboard className="h-3.5 w-3.5" strokeWidth={2.1} />
              <span>Editar</span>
            </span>
          ) : null}
        </button>
      </BentoCard>
    </section>
  );

  const statusRowNode = (
    <div className="flex shrink-0 items-center justify-between gap-2 px-0.5">
      <StatusPill
        tone={statusTone}
        label={statusLabel}
        onClick={onOpenRatesSheet}
        showChevron
      />
      {spreadBcvUsdt ? (
        <button
          type="button"
          onClick={onOpenRatesSheet}
          aria-label={`Ver detalle de brecha BCV/USDT ${spreadBcvUsdt}`}
          className="ios-press shrink-0 cursor-pointer rounded-full border-0 px-2.5 py-1 text-[11.5px] font-semibold tabular-nums"
          style={{
            backgroundColor: 'var(--ios-orange-soft)',
            color: 'var(--ios-orange)',
          }}
        >
          Brecha BCV/USDT {spreadBcvUsdt}
        </button>
      ) : null}
    </div>
  );

  const ratesSectionNode =
    isInitialLoading && !hasAnyRate ? (
      <RateRowSkeleton count={4} compact />
    ) : !hasAnyRate ? (
      <BentoCard
        variant="solid"
        radius="lg"
        className="flex flex-col items-center px-5 py-6 text-center"
      >
        <div
          className="flex h-11 w-11 items-center justify-center rounded-[14px]"
          style={{
            backgroundColor: 'var(--ios-red-soft)',
            color: 'var(--ios-red)',
          }}
        >
          <WifiOff className="h-5 w-5" strokeWidth={2} />
        </div>
        <h2 className="ios-headline mt-2.5">Sin conexión a las tasas</h2>
        <p
          className="ios-footnote mt-1 max-w-[250px]"
          style={{ color: 'var(--ios-label-secondary)' }}
        >
          Verifica tu conexión e intenta actualizar nuevamente.
        </p>
        <IosButton
          variant="primary"
          size="sm"
          onClick={onRefresh}
          className="mt-3.5"
        >
          <RefreshCw
            className={['h-3.5 w-3.5', isRefreshing ? 'ios-spin' : '']
              .filter(Boolean)
              .join(' ')}
          />
          Reintentar
        </IosButton>
      </BentoCard>
    ) : (
      <>
        {/* Perspectiva 1: Comparador cara a cara "¿Qué te conviene?" (BCV vs USDT) */}
        <ConvenienceComparator
          direction={direction}
          useEuro={useEuro}
          amount={numericAmount}
          rates={rates}
          locale={settings.locale}
          decimals={settings.decimals}
          copiedId={copiedId}
          onCopy={(id, display, plain) =>
            void handleCopyComparator(id, display, plain)
          }
        />

        {/* Perspectiva 2: Todas las monedas en Grouped Inset List */}
        <section className="flex flex-col gap-1.5 pt-0.5">
          <div className="flex items-center justify-between px-1">
            <span
              className="text-[11.5px] font-semibold tracking-wide uppercase"
              style={{ color: 'var(--ios-label-secondary)' }}
            >
              Todas las monedas
            </span>
            <span
              className="text-[11px] font-medium"
              style={{ color: 'var(--ios-label-tertiary)' }}
            >
              Toca para copiar
            </span>
          </div>

          <GroupedList aria-label="Todas las monedas y equivalentes">
            {conversions.map((row, index) => {
              const visual = RATE_VISUALS[index];
              const Icon = visual.icon;
              const isCopied = copiedId === row.key;
              const hasMoreBelow =
                index < conversions.length - 1 || customRow !== null;

              return (
                <GroupedListRow
                  key={row.key}
                  compact
                  showDivider={hasMoreBelow}
                  onClick={
                    row.isUnavailable
                      ? undefined
                      : () =>
                          void handleCopyRow(
                            row.key,
                            row.formattedOutput,
                            row.copyPlainValue,
                          )
                  }
                  ariaLabel={
                    row.isUnavailable
                      ? `${visual.title} no disponible`
                      : `Copiar ${visual.title}: ${row.formattedOutput}`
                  }
                  leading={
                    <div
                      className="flex h-8 w-8 items-center justify-center rounded-[10px]"
                      style={{
                        backgroundColor: visual.tintBg,
                        color: visual.tintColor,
                      }}
                    >
                      <Icon className="h-[16px] w-[16px]" strokeWidth={2.1} />
                    </div>
                  }
                  title={visual.title}
                  subtitle={row.subtitle}
                  trailing={
                    <div className="flex flex-col items-end">
                      <span
                        className="inline-flex items-center gap-1 text-[15px] leading-[1.2] font-semibold tracking-[-0.014em] tabular-nums"
                        style={{
                          color: row.isUnavailable
                            ? 'var(--ios-label-tertiary)'
                            : isCopied
                              ? 'var(--ios-green)'
                              : 'var(--ios-label-primary)',
                        }}
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                        ) : null}
                        {row.formattedOutput}
                      </span>
                      <span
                        className="text-[11.5px] leading-[1.25] font-medium tabular-nums"
                        style={{ color: 'var(--ios-label-secondary)' }}
                      >
                        {row.formattedRate}
                      </span>
                    </div>
                  }
                />
              );
            })}

            {customRow ? (
              <GroupedListRow
                compact
                showDivider={false}
                onClick={() =>
                  void handleCopyRow(
                    'custom',
                    customRow.formattedOutput,
                    customRow.copyPlainValue,
                  )
                }
                ariaLabel={`Copiar Tasa manual: ${customRow.formattedOutput}`}
                leading={
                  <div
                    className="flex h-8 w-8 items-center justify-center rounded-[10px]"
                    style={{
                      backgroundColor: 'var(--ios-fill-secondary)',
                      color: 'var(--ios-label-primary)',
                    }}
                  >
                    <SlidersHorizontal
                      className="h-[15px] w-[15px]"
                      strokeWidth={2.1}
                    />
                  </div>
                }
                title="Tasa manual"
                subtitle="Personalizada"
                trailing={
                  <div className="flex flex-col items-end">
                    <span
                      className="inline-flex items-center gap-1 text-[15px] leading-[1.2] font-semibold tracking-[-0.014em] tabular-nums"
                      style={{
                        color:
                          copiedId === 'custom'
                            ? 'var(--ios-green)'
                            : 'var(--ios-label-primary)',
                      }}
                    >
                      {copiedId === 'custom' ? (
                        <Check className="h-3.5 w-3.5" strokeWidth={2.8} />
                      ) : null}
                      {customRow.formattedOutput}
                    </span>
                    <span
                      className="text-[11.5px] leading-[1.25] font-medium tabular-nums"
                      style={{ color: 'var(--ios-label-secondary)' }}
                    >
                      {customRow.formattedRate}
                    </span>
                  </div>
                }
              />
            ) : null}
          </GroupedList>
        </section>

        {/* Perspectiva 3: Tendencia minimalista 7D / 30D estilo Apple Stocks */}
        <RateTrendCard
          history={history}
          isLoading={isHistoryLoading}
          locale={settings.locale}
          liveUsdtRate={rates.usdt?.vesPerUnit}
          onScrubStep={onChartScrubStep}
        />
      </>
    );

  const onOpenCartSheet = useCallback(() => {
    hapticTap(settings.hapticsEnabled);
    setCartSheetOpen(true);
  }, [settings.hapticsEnabled]);

  const onCopiedCartList = useCallback(
    (message: string) => {
      hapticSuccess(settings.hapticsEnabled);
      showToast(message);
    },
    [settings.hapticsEnabled, showToast],
  );

  const keypadNode = (
    <NumericKeypad
      locale={settings.locale}
      swapCount={swapCount}
      swapLabel={swapPairLabel}
      primaryCopyLabel={primaryRow?.formattedOutput}
      justCopiedPrimary={justCopiedPrimary}
      canCopyPrimary={primaryRow !== null && numericAmount > 0}
      expanded={isWideLayout}
      collapsible={!isWideLayout}
      onDismiss={onCloseKeypad}
      onDigit={onDigit}
      onDoubleZero={onDoubleZero}
      onDecimal={onDecimal}
      onBackspace={onBackspace}
      onClear={onClear}
      onSwap={onSwap}
      onCopyPrimary={() => void handleCopyPrimary()}
    />
  );

  const handleLaunchReveal = useCallback(() => {
    setLaunchAppRevealed(true);
  }, []);

  const handleLaunchFinish = useCallback(() => {
    setLaunchSplashMounted(false);
  }, []);

  return (
    <>
      {launchSplashMounted ? (
        <LaunchSplash
          onRevealApp={handleLaunchReveal}
          onFinish={handleLaunchFinish}
        />
      ) : null}
      <main
        className={[
          'safe-shell relative mx-auto flex h-full w-full flex-col gap-2.5 2xl:max-w-[1280px]',
          launchSplashMounted
            ? launchAppRevealed
              ? 'launch-shell-visible'
              : 'launch-shell-hidden'
            : '',
        ]
          .filter(Boolean)
          .join(' ')}
      >
      {settings.christmasMode ? <ChristmasBackdrop /> : null}
      <CopyToast message={toastMessage} />

      {/* Encabezado estilo iOS Large Bold Title */}
      <header className="relative z-10 flex shrink-0 items-center justify-between pt-0.5">
        <h1 className="relative inline-flex items-center text-[clamp(24px,6.5vw,30px)] leading-[1.08] font-bold tracking-[-0.028em]">
          {settings.christmasMode ? <SantaHatMark /> : null}
          <span>CuantoVE</span>
        </h1>
        <div className="flex items-center gap-1.5">
          <IosButton
            variant="glass"
            size="icon"
            onClick={onOpenCartSheet}
            aria-label={
              marketCart.activeCount > 0
                ? `Abrir carrito de mercado (${marketCart.activeCount} productos)`
                : 'Abrir carrito de mercado'
            }
            title="Carrito de mercado"
            className="relative"
          >
            <ShoppingCart className="h-[17px] w-[17px]" strokeWidth={2} />
            {marketCart.activeCount > 0 ? (
              <span
                aria-hidden="true"
                className="absolute -top-1 -right-1 flex h-[17px] min-w-[17px] items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold text-white tabular-nums"
                style={{ backgroundColor: 'var(--ios-cta-bg)' }}
              >
                {marketCart.activeCount > 99 ? '99+' : marketCart.activeCount}
              </span>
            ) : null}
          </IosButton>
          <IosButton
            variant="glass"
            size="icon"
            onClick={onRefresh}
            aria-label="Actualizar tasas de cambio"
            title="Actualizar tasas"
          >
            <RefreshCw
              className={['h-[17px] w-[17px]', isRefreshing ? 'ios-spin' : '']
                .filter(Boolean)
                .join(' ')}
              strokeWidth={2}
            />
          </IosButton>
          <ThemeToggleButton isDark={isDark} onToggle={onToggleTheme} />
          <IosButton
            variant="glass"
            size="icon"
            onClick={onOpenSettingsSheet}
            aria-label={
              availableUpdate
                ? `Abrir ajustes (actualización v${availableUpdate.version} disponible)`
                : 'Abrir ajustes'
            }
            title="Ajustes"
            className="relative"
          >
            <SlidersHorizontal className="h-[17px] w-[17px]" strokeWidth={2} />
            {availableUpdate ? (
              <span
                aria-hidden="true"
                className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full"
                style={{ backgroundColor: 'var(--ios-blue)' }}
              />
            ) : null}
          </IosButton>
        </div>
      </header>

      {isWideLayout ? (
        /* Tablets, plegables y teléfonos en horizontal: 2 columnas a pantalla completa */
        <div className="grid min-h-0 flex-1 grid-cols-[minmax(280px,0.94fr)_minmax(310px,1.06fr)] gap-4">
          <div className="flex min-h-0 flex-col gap-2.5">
            <SegmentedControl
              options={directionSegments}
              value={direction}
              onChange={onDirectionChange}
              ariaLabel="Dirección de conversión"
            />
            {heroCardNode}
            <QuickPresetStrip
              direction={direction}
              useEuro={useEuro}
              bcvRateVes={rates.bcv?.vesPerUnit}
              currentRaw={rawInput}
              onSelectPreset={onSelectPreset}
            />
            {keypadNode}
          </div>

          <div className="sheet-scroll flex min-h-0 flex-col gap-2.5 pb-1">
            <AnimatePresence initial={false}>
              {showUpdateBanner && availableUpdate ? (
                <UpdateBanner
                  key={`update-banner-${availableUpdate.version}`}
                  update={availableUpdate}
                  onInspect={onOpenUpdateSheet}
                  onDismiss={onDismissUpdateBanner}
                />
              ) : null}
            </AnimatePresence>
            {statusRowNode}
            {ratesSectionNode}
          </div>
        </div>
      ) : (
        /* Teléfonos pequeños, medianos y grandes en vertical: 100% ancho y alto edge-to-edge */
        <>
          <SegmentedControl
            options={directionSegments}
            value={direction}
            onChange={onDirectionChange}
            ariaLabel="Dirección de conversión"
          />

          <div
            ref={feedScrollRef}
            className="sheet-scroll flex min-h-0 flex-1 flex-col gap-2.5 pb-1"
          >
            <AnimatePresence initial={false}>
              {showUpdateBanner && availableUpdate ? (
                <UpdateBanner
                  key={`update-banner-${availableUpdate.version}`}
                  update={availableUpdate}
                  onInspect={onOpenUpdateSheet}
                  onDismiss={onDismissUpdateBanner}
                />
              ) : null}
            </AnimatePresence>
            {heroCardNode}
            {statusRowNode}
            {ratesSectionNode}
          </div>

          <AnimatePresence mode="wait" initial={false}>
            {keypadOpen ? (
              <NumericKeypad
                key="keypad-panel"
                locale={settings.locale}
                swapCount={swapCount}
                swapLabel={swapPairLabel}
                primaryCopyLabel={primaryRow?.formattedOutput}
                justCopiedPrimary={justCopiedPrimary}
                canCopyPrimary={primaryRow !== null && numericAmount > 0}
                expanded={false}
                collapsible
                onDismiss={onCloseKeypad}
                onDigit={onDigit}
                onDoubleZero={onDoubleZero}
                onDecimal={onDecimal}
                onBackspace={onBackspace}
                onClear={onClear}
                onSwap={onSwap}
                onCopyPrimary={() => void handleCopyPrimary()}
              />
            ) : (
              <ThumbActionDock
                key="thumb-dock"
                direction={direction}
                useEuro={useEuro}
                bcvRateVes={rates.bcv?.vesPerUnit}
                currentRaw={rawInput}
                swapCount={swapCount}
                swapLabel={swapPairLabel}
                justCopiedPrimary={justCopiedPrimary}
                canCopyPrimary={primaryRow !== null && numericAmount > 0}
                onSelectPreset={onSelectPreset}
                onOpenKeypad={onOpenKeypad}
                onSwap={onSwap}
                onCopyPrimary={() => void handleCopyPrimary()}
              />
            )}
          </AnimatePresence>
        </>
      )}

      {/* Bottom Sheets iOS arrastrables con grabber gris */}
      <RatesDetailSheet
        open={ratesSheetOpen}
        onOpenChange={setRatesSheetOpen}
        rates={rates}
        locale={settings.locale}
        isRefreshing={isRefreshing}
        customRateVes={settings.customRateVes}
        onRefresh={onRefresh}
        onSaveCustomRate={onSaveCustomRate}
      />

      <SettingsSheet
        open={settingsSheetOpen}
        onOpenChange={setSettingsSheetOpen}
        themePreference={preference}
        settings={settings}
        availableUpdate={availableUpdate}
        updateStatus={updateStatus}
        notifications={notificationStatus}
        onThemeChange={onThemeChange}
        onChristmasModeChange={onChristmasModeChange}
        onLocaleChange={onLocaleChange}
        onDecimalsChange={onDecimalsChange}
        onHapticsChange={onHapticsChange}
        onNotificationsEnabledChange={onNotificationsEnabledChange}
        onNotificationsMutedChange={onNotificationsMutedChange}
        onNotifyBcvChange={onNotifyBcvChange}
        onNotifyUpdatesChange={onNotifyUpdatesChange}
        onTestNotification={onTestNotification}
        onOpenNotificationSettings={onOpenNotificationSettings}
        onCheckUpdates={onCheckUpdatesManual}
        onOpenUpdateSheet={onOpenUpdateSheet}
      />

      <MarketCartSheet
        open={cartSheetOpen}
        onOpenChange={setCartSheetOpen}
        items={marketCart.items}
        budgetUsd={marketCart.budgetUsd}
        activeCount={marketCart.activeCount}
        rates={rates}
        locale={settings.locale}
        onAddItem={(input) => {
          hapticSuccess(settings.hapticsEnabled);
          marketCart.addItem(input);
        }}
        onToggleItem={(id) => {
          hapticSelection(settings.hapticsEnabled);
          marketCart.toggleItem(id);
        }}
        onIncrementQty={(id) => {
          hapticTap(settings.hapticsEnabled);
          marketCart.incrementQty(id);
        }}
        onDecrementQty={(id) => {
          hapticTap(settings.hapticsEnabled);
          marketCart.decrementQty(id);
        }}
        onRemoveItem={(id) => {
          hapticMedium(settings.hapticsEnabled);
          marketCart.removeItem(id);
        }}
        onClearCart={() => {
          hapticMedium(settings.hapticsEnabled);
          marketCart.clearCart();
          showToast('Carrito vaciado');
        }}
        onSetBudgetUsd={(val) => {
          hapticSelection(settings.hapticsEnabled);
          marketCart.setBudgetUsd(val);
        }}
        onCopiedList={onCopiedCartList}
      />

      <UpdateSheet
        open={updateSheetOpen}
        onOpenChange={setUpdateSheetOpen}
        update={availableUpdate}
        onDownload={onDownloadUpdate}
        onLater={onLaterUpdate}
      />
      </main>
    </>
  );
}
