import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export type NotificationPermissionState =
  | 'granted'
  | 'denied'
  | 'prompt'
  | 'unsupported';

export type NotificationTapAction = 'open_rates' | 'open_update';

export interface NotificationPreferences {
  enabled: boolean;
  muted: boolean;
  notifyBcv: boolean;
  notifyUpdates: boolean;
}

export interface NotificationStatus extends NotificationPreferences {
  supported: boolean;
  permission: NotificationPermissionState;
}

interface SyncPreferencesPayload extends Partial<NotificationPreferences> {
  currentBcvUsd?: number;
  currentBcvEur?: number;
}

interface CuantoNotificationsNativePlugin {
  getStatus(): Promise<NotificationStatus>;
  requestPermission(): Promise<{ permission: NotificationPermissionState }>;
  syncPreferences(payload: SyncPreferencesPayload): Promise<NotificationStatus>;
  syncWidgetRates(payload: {
    bcv?: number;
    usdt?: number;
    paralelo?: number;
    euro?: number;
  }): Promise<void>;
  sendTestNotification(payload?: { muted?: boolean }): Promise<{ sent: boolean }>;
  openSystemSettings(): Promise<void>;
  consumePendingAction(): Promise<{ action: NotificationTapAction | null }>;
  addListener(
    eventName: 'notificationAction',
    listenerFunc: (event: { action: NotificationTapAction }) => void,
  ): Promise<PluginListenerHandle>;
}

const CuantoNotifications = registerPlugin<CuantoNotificationsNativePlugin>(
  'CuantoNotifications',
);

const STORAGE_KEY = 'cuantove.notifications.v1';

export const DEFAULT_NOTIFICATION_PREFS: NotificationPreferences = {
  enabled: false,
  muted: false,
  notifyBcv: true,
  notifyUpdates: true,
};

export function isNativeNotificationsSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export function loadLocalNotificationPrefs(): NotificationPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NOTIFICATION_PREFS;
    const parsed = JSON.parse(raw) as Partial<NotificationPreferences>;
    return {
      enabled: Boolean(parsed.enabled),
      muted: Boolean(parsed.muted),
      notifyBcv:
        typeof parsed.notifyBcv === 'boolean'
          ? parsed.notifyBcv
          : DEFAULT_NOTIFICATION_PREFS.notifyBcv,
      notifyUpdates:
        typeof parsed.notifyUpdates === 'boolean'
          ? parsed.notifyUpdates
          : DEFAULT_NOTIFICATION_PREFS.notifyUpdates,
    };
  } catch {
    return DEFAULT_NOTIFICATION_PREFS;
  }
}

function saveLocalNotificationPrefs(prefs: NotificationPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignorar restricciones de almacenamiento
  }
}

export async function getNotificationStatus(): Promise<NotificationStatus> {
  const local = loadLocalNotificationPrefs();
  if (!isNativeNotificationsSupported()) {
    return {
      ...local,
      supported: false,
      permission: 'unsupported',
    };
  }

  try {
    const nativeStatus = await CuantoNotifications.getStatus();
    saveLocalNotificationPrefs({
      enabled: nativeStatus.enabled,
      muted: nativeStatus.muted,
      notifyBcv: nativeStatus.notifyBcv,
      notifyUpdates: nativeStatus.notifyUpdates,
    });
    return nativeStatus;
  } catch {
    return {
      ...local,
      supported: false,
      permission: 'unsupported',
    };
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (!isNativeNotificationsSupported()) return 'unsupported';
  try {
    const res = await CuantoNotifications.requestPermission();
    return res.permission;
  } catch {
    return 'denied';
  }
}

export async function syncNotificationPreferences(
  prefs: NotificationPreferences,
  ratesBaseline?: { bcvUsd?: number; bcvEur?: number },
): Promise<NotificationStatus> {
  saveLocalNotificationPrefs(prefs);

  if (!isNativeNotificationsSupported()) {
    return {
      ...prefs,
      supported: false,
      permission: 'unsupported',
    };
  }

  try {
    return await CuantoNotifications.syncPreferences({
      enabled: prefs.enabled,
      muted: prefs.muted,
      notifyBcv: prefs.notifyBcv,
      notifyUpdates: prefs.notifyUpdates,
      currentBcvUsd: ratesBaseline?.bcvUsd,
      currentBcvEur: ratesBaseline?.bcvEur,
    });
  } catch {
    return {
      ...prefs,
      supported: true,
      permission: 'prompt',
    };
  }
}

export async function sendTestNotification(muted: boolean): Promise<boolean> {
  if (!isNativeNotificationsSupported()) return false;
  try {
    const res = await CuantoNotifications.sendTestNotification({ muted });
    return Boolean(res.sent);
  } catch {
    return false;
  }
}

export async function openAndroidNotificationSettings(): Promise<void> {
  if (!isNativeNotificationsSupported()) return;
  try {
    await CuantoNotifications.openSystemSettings();
  } catch {
    // Ignorar
  }
}

export async function syncWidgetRates(payload: {
  bcv?: number;
  usdt?: number;
  paralelo?: number;
  euro?: number;
}): Promise<void> {
  if (!isNativeNotificationsSupported()) return;
  try {
    await CuantoNotifications.syncWidgetRates(payload);
  } catch {
    // Ignorar errores de sincronización de widgets
  }
}

export async function consumePendingNotificationAction(): Promise<NotificationTapAction | null> {
  if (!isNativeNotificationsSupported()) return null;
  try {
    const res = await CuantoNotifications.consumePendingAction();
    return res.action ?? null;
  } catch {
    return null;
  }
}

export async function listenNotificationActions(
  handler: (action: NotificationTapAction) => void,
): Promise<(() => void) | null> {
  if (!isNativeNotificationsSupported()) return null;
  try {
    const handle = await CuantoNotifications.addListener(
      'notificationAction',
      (event) => {
        if (event?.action) {
          handler(event.action);
        }
      },
    );
    return () => {
      void handle.remove();
    };
  } catch {
    return null;
  }
}
