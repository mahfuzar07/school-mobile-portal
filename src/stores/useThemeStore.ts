import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Appearance } from 'react-native';

interface ThemeState {
  isDark: boolean;
  hydrate: () => Promise<void>;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  isDark: false,
  hydrate: async () => {
    try {
      const savedTheme = await SecureStore.getItemAsync('educore-theme');
      const isDark = savedTheme === 'dark';
      Appearance.setColorScheme(isDark ? 'dark' : 'light');
      set({ isDark });
    } catch {
      // Keep the default light theme when device storage is unavailable.
    }
  },
  toggleTheme: () => {
    const isDark = !get().isDark;
    Appearance.setColorScheme(isDark ? 'dark' : 'light');
    set({ isDark });
    void SecureStore.setItemAsync('educore-theme', isDark ? 'dark' : 'light').catch(() => {});
  },
}));
