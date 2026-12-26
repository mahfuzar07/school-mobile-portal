import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { Appearance } from 'react-native';

interface ThemeState {
  isDark: boolean;
  hasUserOverride: boolean;
  hydrate: () => Promise<void>;
  applySchoolDefault: (theme?: 'light' | 'dark' | 'system') => void;
  toggleTheme: () => void;
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  isDark: false,
  hasUserOverride: false,
  hydrate: async () => {
    try {
      const savedTheme = await SecureStore.getItemAsync('educore-theme');
      if (savedTheme === 'dark' || savedTheme === 'light') {
        const isDark = savedTheme === 'dark';
        Appearance.setColorScheme(isDark ? 'dark' : 'light');
        set({ isDark, hasUserOverride: true });
      }
    } catch {
      // Keep the default light theme when device storage is unavailable.
    }
  },
  applySchoolDefault: (theme) => {
    if (get().hasUserOverride || !theme) return;
    const isDark =
      theme === 'dark'
        ? true
        : theme === 'system'
          ? Appearance.getColorScheme() === 'dark'
          : false;
    Appearance.setColorScheme(isDark ? 'dark' : 'light');
    set({ isDark });
  },
  toggleTheme: () => {
    const isDark = !get().isDark;
    Appearance.setColorScheme(isDark ? 'dark' : 'light');
    set({ isDark, hasUserOverride: true });
    void SecureStore.setItemAsync('educore-theme', isDark ? 'dark' : 'light').catch(() => {});
  },
}));
