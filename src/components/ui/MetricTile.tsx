import React from 'react';
import { Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { LucideIcon } from 'lucide-react-native';
import { PORTAL_COLORS } from '@/theme/tokens';

type Tone = 'primary' | 'success' | 'info' | 'warning' | 'danger';

const TONE_MAP: Record<
  Tone,
  { iconBg: string; iconColor: string; value: string }
> = {
  primary: {
    iconBg: 'bg-primary-soft dark:bg-primary/15',
    iconColor: PORTAL_COLORS.primary,
    value: 'text-navy dark:text-slate-100',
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
      className={`flex-1 rounded-2xl border border-canvas-border bg-canvas-card dark:border-white/12 dark:bg-[#182034] ${
        compact ? 'gap-1 p-3' : 'gap-1.5 p-3.5'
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
            className={`items-center justify-center rounded-lg ${styles.iconBg} ${
              compact ? 'h-6 w-6' : 'h-7 w-7'
            }`}
          >
            <Icon
              size={compact ? 12 : 14}
              color={styles.iconColor}
              strokeWidth={2.2}
            />
          </View>
        ) : null}
      </View>
      <Text
        numberOfLines={1}
        style={{ fontVariant: ['tabular-nums'] }}
        className={`font-extrabold tracking-tight ${styles.value} ${
          compact ? 'text-base' : 'text-xl'
        }`}
      >
        {value}
      </Text>
      {hint ? (
        <Text
          numberOfLines={1}
          className="text-[10px] text-navy-muted dark:text-slate-400"
        >
          {t(hint)}
        </Text>
      ) : null}
    </View>
  );
}
