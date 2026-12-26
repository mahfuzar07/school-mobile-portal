import { create } from 'zustand';
import {
  getBiometricCapability,
  promptBiometricAuth,
  readBiometricLockEnabled,
  writeBiometricLockEnabled,
} from '@/lib/biometricLock';

interface BiometricLockState {
  hydrated: boolean;
  available: boolean;
  biometricLabel: string;
  enabled: boolean;
  locked: boolean;
  hydrate: (isAuthenticated: boolean) => Promise<void>;
  setEnabled: (next: boolean) => Promise<boolean>;
  lockIfEnabled: () => void;
  unlock: (promptMessage?: string) => Promise<boolean>;
  resetLock: () => void;
}

export const useBiometricLockStore = create<BiometricLockState>((set, get) => ({
  hydrated: false,
  available: false,
  biometricLabel: 'Biometric Lock',
  enabled: false,
  locked: false,

  hydrate: async (isAuthenticated) => {
    const [cap, enabled] = await Promise.all([
      getBiometricCapability(),
      readBiometricLockEnabled(),
    ]);
    const effectiveEnabled = cap.available && enabled;
    set({
      hydrated: true,
      available: cap.available,
      biometricLabel: cap.label,
      enabled: effectiveEnabled,
      locked: isAuthenticated && effectiveEnabled,
    });
  },

  setEnabled: async (next) => {
    const cap = await getBiometricCapability();
    if (!cap.available) {
      set({ available: false, enabled: false, locked: false });
      await writeBiometricLockEnabled(false);
      return false;
    }
    if (next) {
      const ok = await promptBiometricAuth('Confirm identity to enable App Lock');
      if (!ok) return false;
    }
    await writeBiometricLockEnabled(next);
    set({
      available: true,
      biometricLabel: cap.label,
      enabled: next,
      locked: false,
    });
    return true;
  },

  lockIfEnabled: () => {
    const { enabled, available } = get();
    if (enabled && available) {
      set({ locked: true });
    }
  },

  unlock: async (promptMessage = 'Unlock Projuktik School') => {
    const ok = await promptBiometricAuth(promptMessage);
    if (ok) set({ locked: false });
    return ok;
  },

  resetLock: () => set({ locked: false }),
}));
