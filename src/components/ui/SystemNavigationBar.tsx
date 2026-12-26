import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { useThemeStore } from '@/stores/useThemeStore';

/**
 * Keeps Android's edge-to-edge system navigation bar transparent with
 * high-contrast buttons: dark buttons on the light theme, light buttons on
 * the dark theme. Also aligns the root window background so the transparent
 * system bar area never falls back to black.
 */
export function SystemNavigationBar() {
  const isDark = useThemeStore((s) => s.isDark);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(isDark ? '#0f1524' : '#ffffff').catch(
      () => undefined,
    );
  }, [isDark]);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    try {
      // Loaded dynamically so older native binaries without expo-navigation-bar
      // keep working instead of crashing at import time.
      const navigationBar = require('expo-navigation-bar') as typeof import('expo-navigation-bar');
      // In expo-navigation-bar, 'dark' means dark buttons on a light background.
      navigationBar.NavigationBar.setStyle(isDark ? 'light' : 'dark');
      navigationBar.NavigationBar.setHidden(false);
    } catch {
      // Native module not present in this binary; new builds include it.
    }
  }, [isDark]);

  return null;
}
