import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import type { LucideIcon } from 'lucide-react-native';
import { PORTAL_COLORS } from '@/theme/tokens';

type Tone = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const TONE_MAP: Record<
  Tone,
  { iconBg: string; iconColor: string; value: string }
> = {
  primary: {
    iconBg: 'bg-[#fff1e6] dark:bg-primary/15',
    iconColor: '#ea580c',
    value: 'text-[#ea580c] dark:text-primary',
  },
  success: {
    iconBg: 'bg-emerald-500/10',
    iconColor: PORTAL_COLORS.emerald,
    value: 'text-emerald-700 dark:text-emerald-300',
  },
  info: {
    iconBg: 'bg-sky-500/10',
    iconColor: PORTAL_COLORS.sky,
    value: 'text-sky-700 dark:text-sky-300',
  },
  warning: {
    iconBg: 'bg-amber-500/10',
    iconColor: PORTAL_COLORS.amber,
    value: 'text-amber-700 dark:text-amber-300',
  },
  danger: {
    iconBg: 'bg-rose-500/10',
    iconColor: PORTAL_COLORS.rose,
    value: 'text-rose-700 dark:text-rose-300',
  },
};

interface MetricTileProps {
  label: string;
  value: string;
  hint?: string;
  Icon?: LucideIcon;
  tone?: Tone;
  compact?: boolean;
}

export function MetricTile({
  label,
  value,
  hint,
  Icon,
  tone = 'primary',
  compact = false,
}: MetricTileProps) {
  const { t } = useTranslation();
  const styles = TONE_MAP[tone];

  return (
    <View
      className={`flex-1 rounded-[20px] border border-canvas-border bg-canvas-card dark:border-white/12 dark:bg-[#182034] ${
        compact ? 'gap-1 p-3.5' : 'gap-1.5 p-3.5'
      }`}
    >
      <View className="flex-row items-center justify-between gap-1">
        <Text
          numberOfLines={1}
          className="flex-1 text-[10px] font-semibold uppercase tracking-wider text-navy-muted dark:text-slate-400"
        >
          {t(label)}
        </Text>
        {Icon ? (
          <View
            className={`items-center justify-center rounded-xl ${styles.iconBg} ${
              compact ? 'h-7 w-7' : 'h-8 w-8'
            }`}
          >
            <Icon
              size={compact ? 14 : 15}
              color={styles.iconColor}
              strokeWidth={2.1}
            />
          </View>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        style={{ fontVariant: ['tabular-nums'] }}
        className={`font-bold tracking-tight ${styles.value} ${
          compact ? 'text-xl' : 'text-2xl'
        }`}
      >
        {value}
      </Text>
      {hint ? (
        <Text
          numberOfLines={1}
          className="text-[11px] font-medium text-navy-muted dark:text-slate-400"
        >
          {t(hint)}
        </Text>
      ) : null}
    </View>
  );
}
