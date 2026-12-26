import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useTranslation } from 'react-i18next';

export default function ToastBanner() {
  const { t } = useTranslation();
  const { toast, clearToast } = useLayoutStore();

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(clearToast, toast.duration ?? 2600);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) return null;

  const toneClass =
    toast.type === 'error'
      ? 'bg-rose-600'
      : toast.type === 'success'
        ? 'bg-emerald-600'
        : toast.type === 'warning'
          ? 'bg-amber-600'
          : 'bg-navy';

  return (
    <View className="pointer-events-box-none absolute left-5 right-5 top-14 z-50">
      <Pressable
        onPress={clearToast}
        className={`rounded-2xl px-4 py-3 shadow-lg ${toneClass}`}
      >
        <Text className="text-center text-xs font-semibold text-white">
          {t(toast.message)}
        </Text>
      </Pressable>
    </View>
  );
}
