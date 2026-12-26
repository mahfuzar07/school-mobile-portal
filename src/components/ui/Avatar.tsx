import React from 'react';
import { Image, View } from 'react-native';
import { Text } from '@/components/ui/AppText';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl' | 'header';

const SIZE_CLASSES: Record<AvatarSize, { box: string; text: string; dot: string }> = {
  sm: { box: 'h-9 w-9', text: 'text-xs', dot: 'h-2.5 w-2.5' },
  md: { box: 'h-11 w-11', text: 'text-sm', dot: 'h-3 w-3' },
  lg: { box: 'h-14 w-14', text: 'text-base', dot: 'h-3.5 w-3.5' },
  xl: { box: 'h-20 w-20', text: 'text-xl', dot: 'h-4 w-4' },
  header: { box: 'h-16 w-16', text: 'text-lg', dot: 'h-4 w-4' },
};

function initialsFor(name?: string | null) {
  const parts = (name ?? 'E').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'E';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Avatar({
  name,
  imageUrl,
  size = 'md',
  online = false,
  accent = 'orange',
  bordered = true,
}: {
  name?: string | null;
  imageUrl?: string | null;
  size?: AvatarSize;
  online?: boolean;
  accent?: 'orange' | 'navy';
  bordered?: boolean;
}) {
  const styles = SIZE_CLASSES[size];
  const bgClass =
    accent === 'navy'
      ? 'bg-navy dark:bg-primary'
      : 'bg-[#fdebd8] border border-[#f7d4b2] dark:bg-[#2c211a] dark:border-primary/40';
  const textClass =
    accent === 'navy' ? 'text-white' : 'text-[#c2410c] dark:text-primary-light';

  return (
    <View className="relative">
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          className={`${styles.box} rounded-full ${bordered ? 'border-[1.5px] border-[#f7d4b2] dark:border-primary/60' : 'border-0'}`}
        />
      ) : (
        <View
          className={`${styles.box} items-center justify-center rounded-full ${bgClass} ${bordered ? '' : 'border-0'}`}
        >
          <Text className={`font-bold ${styles.text} ${textClass}`}>
            {initialsFor(name)}
          </Text>
        </View>
      )}
      {online ? (
        <View
          className={`absolute bottom-0 right-0 ${styles.dot} rounded-full border-2 border-white bg-emerald-500 dark:border-navy-card`}
        />
      ) : null}
    </View>
  );
}
