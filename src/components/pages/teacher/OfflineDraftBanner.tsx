import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { CloudOff, RefreshCw } from 'lucide-react-native';

interface OfflineDraftBannerProps {
  count: number;
  syncing: boolean;
  onSync: () => void;
}

export function OfflineDraftBanner({
  count,
  syncing,
  onSync,
}: OfflineDraftBannerProps) {
  const { t } = useTranslation();
  if (count <= 0) return null;

  return (
    <View className="flex-row items-center justify-between gap-2.5 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2.5">
      <View className="flex-1 flex-row items-center gap-2">
        <CloudOff size={15} color="#d97706" />
        <Text className="flex-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
          {t('{{count}} pending offline draft(s)', { count })}
        </Text>
      </View>
      <Pressable
        disabled={syncing}
        onPress={onSync}
        accessibilityRole="button"
        className="flex-row items-center gap-1 rounded-full bg-amber-600 px-3 py-1.5 active:opacity-80"
      >
        {syncing ? (
          <ActivityIndicator size="small" color="#ffffff" />
        ) : (
          <RefreshCw size={12} color="#ffffff" />
        )}
        <Text className="text-[11px] font-bold text-white">{t('Sync Now')}</Text>
      </Pressable>
    </View>
  );
}
