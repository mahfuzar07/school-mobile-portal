import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';

type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

const TONE_CLASSES: Record<Tone, { container: string; text: string }> = {
  success: {
    container: 'bg-emerald-500/10 border-emerald-500/20',
    text: 'text-emerald-600 dark:text-emerald-400',
  },
  warning: {
    container: 'bg-amber-500/10 border-amber-500/20',
    text: 'text-amber-600 dark:text-amber-400',
  },
  danger: {
    container: 'bg-rose-500/10 border-rose-500/20',
    text: 'text-rose-600 dark:text-rose-400',
  },
  info: {
    container: 'bg-sky-500/10 border-sky-500/20',
    text: 'text-sky-600 dark:text-sky-400',
  },
  neutral: {
    container: 'bg-slate-500/10 border-slate-500/20',
    text: 'text-slate-600 dark:text-slate-400',
  },
};

export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: Tone }) {
  const { t } = useTranslation();
  const styles = TONE_CLASSES[tone];
  return (
      <View className={`rounded-full px-2.5 py-0.5 ${styles.container}`}>
      <Text className={`text-[11px] font-semibold uppercase tracking-wider ${styles.text}`}>
        {t(label)}
      </Text>
    </View>
  );
}
