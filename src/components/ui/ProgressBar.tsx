import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';

interface ProgressBarProps {
  label: string;
  valueText: string;
  percent: number;
  barClassName?: string;
}

export function ProgressBar({
  label,
  valueText,
  percent,
  barClassName = 'bg-primary',
}: ProgressBarProps) {
  const { t } = useTranslation();
  const clamped = Math.max(0, Math.min(100, percent));

  return (
    <View className="gap-1.5">
      <View className="flex-row items-center justify-between">
        <Text className="text-xs font-medium text-navy dark:text-slate-200">{t(label)}</Text>
        <Text className="text-xs font-semibold text-navy-muted dark:text-slate-400">
          {valueText}
        </Text>
      </View>
      <View className="h-2.5 w-full overflow-hidden rounded-full bg-primary/10">
        <View
          className={`h-full rounded-full ${barClassName}`}
          style={{ width: `${clamped}%` }}
        />
      </View>
    </View>
  );
}
