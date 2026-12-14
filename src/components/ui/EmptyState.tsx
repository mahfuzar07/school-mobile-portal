import { useTranslation } from 'react-i18next';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

interface EmptyStateProps {
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  onRetry?: () => void;
}

export function EmptyState({
  loading,
  error,
  emptyText = 'No records available.',
  onRetry,
}: EmptyStateProps) {
  const { t } = useTranslation();
  if (loading) {
    return (
      <View accessibilityLabel={t('Loading records')} className="gap-3 py-2">
        {[0, 1, 2].map((row) => (
          <View key={row} className="gap-3 rounded-2xl border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-navy-card">
            <View className="h-3 w-2/5 rounded-full bg-slate-200 dark:bg-white/10" />
            <View className="h-3 w-4/5 rounded-full bg-slate-200 dark:bg-white/10" />
            <View className="h-3 w-3/5 rounded-full bg-slate-200 dark:bg-white/10" />
          </View>
        ))}
      </View>
    );
  }

  if (error) {
    return (
      <View className="items-center rounded-2xl border border-rose-500/20 bg-rose-500/5 p-5">
        <Text className="text-center text-sm font-medium text-rose-600 dark:text-rose-400">
          {t(error)}
        </Text>
        {onRetry ? (
          <Pressable
            onPress={onRetry}
            className="mt-3 rounded-xl bg-primary px-4 py-2"
          >
            <Text className="text-xs font-semibold text-white">{t("Retry")}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View className="items-center rounded-2xl border border-canvas-border bg-canvas-card p-6 dark:border-white/10 dark:bg-navy-card">
      <Text className="text-center text-sm text-navy-muted dark:text-slate-400">
        {t(emptyText)}
      </Text>
    </View>
  );
}
