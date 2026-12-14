import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';
import { ArrowLeft } from 'lucide-react-native';
import { PORTAL_COLORS } from '@/theme/tokens';
import { useThemeStore } from '@/stores/useThemeStore';

export function AuthBackButton({ onPress }: { onPress: () => void }) {
  const { t } = useTranslation();
  const isDark = useThemeStore((state) => state.isDark);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Go back')}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card"
    >
      <ArrowLeft size={19} color={isDark ? '#e8edf5' : PORTAL_COLORS.navy} />
    </Pressable>
  );
}
