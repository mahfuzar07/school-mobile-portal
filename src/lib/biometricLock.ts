import { requireOptionalNativeModule } from 'expo';
import * as SecureStore from 'expo-secure-store';

const BIOMETRIC_LOCK_KEY = 'educore-biometric-lock-enabled-v1';

type LocalAuthModule = typeof import('expo-local-authentication');

function loadLocalAuth(): LocalAuthModule | null {
  try {
    if (!requireOptionalNativeModule('ExpoLocalAuthentication')) {
      return null;
    }
    // Loaded dynamically only when the native module is compiled into the binary.
    return require('expo-local-authentication') as LocalAuthModule;
  } catch {
    return null;
  }
}

export interface BiometricCapability {
  available: boolean;
  label: string;
}

export async function getBiometricCapability(): Promise<BiometricCapability> {
  const localAuth = loadLocalAuth();
  if (!localAuth) {
    return { available: false, label: 'Biometric Lock' };
  }
  try {
    const [hasHardware, isEnrolled, types] = await Promise.all([
      localAuth.hasHardwareAsync(),
      localAuth.isEnrolledAsync(),
      localAuth.supportedAuthenticationTypesAsync(),
    ]);
    if (!hasHardware || !isEnrolled) {
      return { available: false, label: 'Biometric Lock' };
    }
    if (types.includes(localAuth.AuthenticationType.FACIAL_RECOGNITION)) {
      return { available: true, label: 'Face ID' };
    }
    if (types.includes(localAuth.AuthenticationType.FINGERPRINT)) {
      return { available: true, label: 'Fingerprint' };
    }
    return { available: true, label: 'Biometric Lock' };
  } catch {
    return { available: false, label: 'Biometric Lock' };
  }
}

export async function readBiometricLockEnabled(): Promise<boolean> {
  try {
    return (await SecureStore.getItemAsync(BIOMETRIC_LOCK_KEY)) === 'true';
  } catch {
    return false;
  }
}

export async function writeBiometricLockEnabled(enabled: boolean): Promise<void> {
  try {
    if (enabled) {
      await SecureStore.setItemAsync(BIOMETRIC_LOCK_KEY, 'true');
    } else {
      await SecureStore.deleteItemAsync(BIOMETRIC_LOCK_KEY);
    }
  } catch {
    // Ignore storage write errors on unsupported platforms.
  }
}

export async function promptBiometricAuth(promptMessage: string): Promise<boolean> {
  const localAuth = loadLocalAuth();
  if (!localAuth) return false;
  try {
    const result = await localAuth.authenticateAsync({
      promptMessage,
      fallbackLabel: 'Use passcode',
      disableDeviceFallback: false,
      cancelLabel: 'Cancel',
    });
    return result.success;
  } catch {
    return false;
  }
}
