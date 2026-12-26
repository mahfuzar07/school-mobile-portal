import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { apiRequest } from './apiClient';
import { apiEndpoint } from './constants/apiEndpoint';

export { resolveNotificationTargetRoute } from './notification-helpers';

const PUSH_TOKEN_KEY = 'educore-push-token';
const PUSH_ENABLED_KEY = 'educore-push-notifications-enabled';
const MAX_SEEN_LOCAL_IDS = 100;

let handlerConfigured = false;
let channelsConfigured = false;
let cachedPushToken: string | null = null;
const seenLocalIds: string[] = [];
const seenLocalIdSet = new Set<string>();

export type PushPermissionStatus =
  | 'granted'
  | 'denied'
  | 'undetermined'
  | 'unavailable';

export function configureNotificationPresentation(): void {
  if (!handlerConfigured) {
    try {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: true,
        }),
      });
      handlerConfigured = true;
    } catch {
      // Notification handler may be unavailable in older/unconfigured runtimes.
    }
  }
}

export async function ensureNotificationChannels(): Promise<void> {
  if (channelsConfigured || Platform.OS !== 'android') return;
  try {
    await Promise.all([
      Notifications.setNotificationChannelAsync('default', {
        name: 'School Notifications',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        sound: 'default',
      }),
      Notifications.setNotificationChannelAsync('calls', {
        name: 'Incoming Calls',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 500, 500, 500],
        sound: 'default',
      }),
    ]);
    channelsConfigured = true;
  } catch {
    // Channel configuration may be unavailable in Expo Go or web.
  }
}

export async function getPushPermissionStatus(): Promise<PushPermissionStatus> {
  try {
    if (Platform.OS === 'web') return 'unavailable';
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return 'granted';
    if (existing.status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'unavailable';
  }
}

export async function getPushNotificationsEnabled(): Promise<boolean> {
  try {
    const raw = await AsyncStorage.getItem(PUSH_ENABLED_KEY);
    return raw !== 'false';
  } catch {
    return true;
  }
}

export async function setPushNotificationsEnabled(
  enabled: boolean,
): Promise<{ enabled: boolean; permissionDenied?: boolean; unavailable?: boolean }> {
  if (!enabled) {
    await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'false').catch(() => undefined);
    await unregisterPushToken().catch(() => undefined);
    return { enabled: false };
  }

  await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'true').catch(() => undefined);
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'false').catch(() => undefined);
    return { enabled: false, unavailable: true };
  }

  await registerPushToken();
  const status = await getPushPermissionStatus();
  if (status === 'denied') {
    await AsyncStorage.setItem(PUSH_ENABLED_KEY, 'false').catch(() => undefined);
    return { enabled: false, permissionDenied: true };
  }
  return { enabled: true };
}

/**
 * Best-effort Expo push registration. Always configures foreground presentation
 * and Android channels. Respects the user's in-app push toggle; failures never
 * block sign-in.
 */
export async function registerPushToken(): Promise<string | null> {
  try {
    if (!(await getPushNotificationsEnabled())) return null;
    configureNotificationPresentation();
    await ensureNotificationChannels();

    if (Platform.OS === 'web' || !Device.isDevice) return null;

    const existing = await Notifications.getPermissionsAsync();
    let status = existing.status;
    if (status !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      status = requested.status;
    }
    if (status !== 'granted') return null;

    const projectId =
      Constants.expoConfig?.extra?.eas?.projectId ??
      Constants.easConfig?.projectId ??
      undefined;
    const tokenResponse = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    const token = tokenResponse.data;
    if (!token) return null;

    cachedPushToken = token;
    await SecureStore.setItemAsync(PUSH_TOKEN_KEY, token).catch(() => undefined);

    await apiRequest(
      apiEndpoint.notifications.devices,
      {
        method: 'POST',
        body: JSON.stringify({ token, platform: Platform.OS }),
      },
      true,
    );
    return token;
  } catch {
    return null;
  }
}

/**
 * Deactivates the stored Expo push token on the API before signing out so a
 * signed-out device never receives another account's notifications.
 */
export async function unregisterPushToken(): Promise<void> {
  try {
    const token =
      cachedPushToken ??
      (await SecureStore.getItemAsync(PUSH_TOKEN_KEY).catch(() => null));
    cachedPushToken = null;
    await SecureStore.deleteItemAsync(PUSH_TOKEN_KEY).catch(() => undefined);
    if (!token) return;
    await apiRequest(
      apiEndpoint.notifications.unregisterDevice,
      {
        method: 'DELETE',
        body: JSON.stringify({ token }),
      },
      false,
    );
  } catch {
    // Sign-out proceeds even if token unregistration fails offline.
  }
}

/**
 * Presents a native OS notification immediately (deduplicated by `id`). Used
 * when instant Socket.IO events arrive so users always see a real push banner
 * even when FCM background push is not yet configured.
 */
export async function presentLocalNotification(params: {
  id?: string | null;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  channelId?: 'default' | 'calls';
}): Promise<void> {
  try {
    if (Platform.OS === 'web') return;
    if (!(await getPushNotificationsEnabled())) return;
    const dedupeId = params.id?.trim();
    if (dedupeId) {
      if (seenLocalIdSet.has(dedupeId)) return;
      seenLocalIdSet.add(dedupeId);
      seenLocalIds.push(dedupeId);
      if (seenLocalIds.length > MAX_SEEN_LOCAL_IDS) {
        const oldest = seenLocalIds.shift();
        if (oldest) seenLocalIdSet.delete(oldest);
      }
    }
    configureNotificationPresentation();
    await ensureNotificationChannels();

    const perms = await Notifications.getPermissionsAsync();
    if (perms.status !== 'granted') return;

    await Notifications.scheduleNotificationAsync({
      content: {
        title: params.title,
        body: params.body,
        data: params.data ?? {},
        sound: 'default',
        ...(Platform.OS === 'android'
          ? { channelId: params.channelId ?? 'default' }
          : {}),
      },
      trigger: null,
    });
  } catch {
    // Local notification presentation is best-effort.
  }
}
