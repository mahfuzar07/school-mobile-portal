import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { apiRequest } from './apiClient';
import { apiEndpoint } from './constants/apiEndpoint';

let handlerConfigured = false;

/**
 * Best-effort Expo push registration. Push tokens are only available in a
 * real dev/production build on a physical device; every failure (simulator,
 * Expo Go, missing projectId, denied permission) is swallowed so login is
 * never blocked. The API stores tokens via POST /notifications/devices and
 * the CommunicationBusService sends via the Expo push API.
 */
export async function registerPushToken(): Promise<string | null> {
  try {
    if (!handlerConfigured) {
      Notifications.setNotificationHandler({
        handleNotification: async () => ({
          shouldShowAlert: true,
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: false,
          shouldSetBadge: false,
        }),
      });
      handlerConfigured = true;
    }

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

    await apiRequest(
      apiEndpoint.notifications.devices,
      {
        method: 'POST',
        body: JSON.stringify({ token, platform: Platform.OS }),
      },
      false,
    );
    return token;
  } catch {
    return null;
  }
}
