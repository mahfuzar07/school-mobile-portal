import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import { useThemeStore } from '@/stores/useThemeStore';
import { PORTAL_COLORS } from '@/theme/tokens';

interface SectionHeadingProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function SectionHeading({
  title,
  subtitle,
  actionLabel,
  onAction,
}: SectionHeadingProps) {
  const { t } = useTranslation();
  const isDark = useThemeStore((s) => s.isDark);
  const actionColor = isDark ? PORTAL_COLORS.primary : '#c2410c';
  return (
    <View className="flex-row items-end justify-between gap-3">
      <View className="flex-1">
        <Text className="text-[15px] font-bold text-navy dark:text-slate-100">
          {t(title)}
        </Text>
        {subtitle ? (
          <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
            {t(subtitle)}
          </Text>
        ) : null}
      </View>
      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={t(actionLabel)}
          className="flex-row items-center gap-0.5 py-1 active:opacity-70"
        >
          <Text className="text-xs font-bold text-[#c2410c] dark:text-primary">
            {t(actionLabel)}
          </Text>
          <ChevronRight size={14} color={actionColor} />
        </Pressable>
      ) : null}
    </View>
  );
}
