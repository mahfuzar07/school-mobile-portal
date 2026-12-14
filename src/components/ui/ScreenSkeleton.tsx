import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

function SkeletonBlock({ className }: { className: string }) {
  return <View className={`rounded-xl bg-slate-200/80 dark:bg-white/10 ${className}`} />;
}

export function ScreenSkeleton() {
  const { t } = useTranslation();
  return (
    <View
      accessibilityLabel={t('Loading screen')}
      className="flex-1 gap-5 bg-canvas px-5 pt-6 dark:bg-navy-dark"
    >
      <View className="flex-row items-center gap-3">
        <SkeletonBlock className="h-12 w-12 rounded-full" />
        <View className="flex-1 gap-2">
          <SkeletonBlock className="h-4 w-36" />
          <SkeletonBlock className="h-3 w-24" />
        </View>
      </View>
      <SkeletonBlock className="h-32 w-full rounded-3xl" />
      <View className="flex-row gap-3">
        <SkeletonBlock className="h-24 flex-1" />
        <SkeletonBlock className="h-24 flex-1" />
        <SkeletonBlock className="h-24 flex-1" />
      </View>
      <SkeletonBlock className="h-28 w-full rounded-2xl" />
      <SkeletonBlock className="h-28 w-full rounded-2xl" />
    </View>
  );
}
