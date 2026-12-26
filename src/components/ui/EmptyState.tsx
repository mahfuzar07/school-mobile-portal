import { useTranslation } from 'react-i18next';
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react-native';
import { PORTAL_COLORS } from '@/theme/tokens';

interface EmptyStateProps {
  loading?: boolean;
  error?: string | null;
  emptyText?: string;
  onRetry?: () => void;
}

function ShimmerSkeleton() {
  const pulse = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.95,
          duration: 680,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.45,
          duration: 680,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View style={{ opacity: pulse }} className="gap-3 py-1">
      {[0, 1, 2].map((row) => (
        <View
          key={row}
          className="gap-3 rounded-[24px] border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-navy-card"
        >
          <View className="flex-row items-center gap-3">
            <View className="h-10 w-10 rounded-2xl bg-slate-200 dark:bg-white/10" />
            <View className="flex-1 gap-2">
              <View className="h-3 w-2/5 rounded-full bg-slate-200 dark:bg-white/10" />
              <View className="h-2.5 w-3/4 rounded-full bg-slate-200 dark:bg-white/10" />
            </View>
          </View>
          <View className="h-2.5 w-3/5 rounded-full bg-slate-200 dark:bg-white/10" />
        </View>
      ))}
    </Animated.View>
  );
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
      <View accessibilityLabel={t('Loading records')}>
        <ShimmerSkeleton />
      </View>
    );
  }

  if (error) {
    return (
      <View className="items-center gap-3 rounded-[24px] border border-rose-500/20 bg-rose-500/6 p-6">
        <View className="h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/12">
          <AlertCircle size={22} color={PORTAL_COLORS.rose} />
        </View>
        <Text className="text-center text-sm font-semibold leading-5 text-rose-600 dark:text-rose-400">
          {t(error)}
        </Text>
        {onRetry ? (
          <Pressable
            onPress={onRetry}
            accessibilityRole="button"
            className="mt-0.5 flex-row items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 active:opacity-85"
          >
            <RefreshCw size={14} color="#ffffff" />
            <Text className="text-xs font-bold text-white">{t('Retry')}</Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  return (
    <View className="items-center gap-2.5 rounded-[24px] border border-canvas-border bg-canvas-card p-6 dark:border-white/10 dark:bg-navy-card">
      <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
        <Inbox size={22} color={PORTAL_COLORS.primary} />
      </View>
      <Text className="max-w-[260px] text-center text-sm font-medium leading-5 text-navy-muted dark:text-slate-400">
        {t(emptyText)}
      </Text>
    </View>
  );
}
