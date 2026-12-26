import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import type { LucideIcon } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';

export type ProfileSectionTone = 'orange' | 'emerald' | 'sky' | 'violet' | 'rose' | 'slate';

const TONE_STYLES: Record<
  ProfileSectionTone,
  { iconBg: string; iconColor: string }
> = {
  orange: {
    iconBg: 'bg-primary-soft dark:bg-primary/15',
    iconColor: '#ea580c',
  },
  emerald: {
    iconBg: 'bg-emerald-500/12 dark:bg-emerald-500/18',
    iconColor: '#059669',
  },
  sky: {
    iconBg: 'bg-sky-500/12 dark:bg-sky-500/18',
    iconColor: '#0284c7',
  },
  violet: {
    iconBg: 'bg-violet-500/12 dark:bg-violet-500/18',
    iconColor: '#7c3aed',
  },
  rose: {
    iconBg: 'bg-rose-500/12 dark:bg-rose-500/18',
    iconColor: '#e11d48',
  },
  slate: {
    iconBg: 'bg-slate-500/12 dark:bg-slate-500/18',
    iconColor: '#475569',
  },
};

interface ProfileSectionCardProps {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  tone?: ProfileSectionTone;
  rightSlot?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function ProfileSectionCard({
  title,
  subtitle,
  icon: Icon,
  tone = 'orange',
  rightSlot,
  className = '',
  children,
}: ProfileSectionCardProps) {
  const { t } = useTranslation();
  const styles = TONE_STYLES[tone];

  return (
    <AppCard className={`gap-3 p-4 ${className}`}>
      <View className="flex-row items-center gap-3">
        <View
          className={`h-10 w-10 items-center justify-center rounded-xl ${styles.iconBg}`}
        >
          <Icon size={19} strokeWidth={2} color={styles.iconColor} />
        </View>
        <View className="min-w-0 flex-1">
          <Text className="text-sm font-bold text-navy dark:text-slate-100">
            {t(title)}
          </Text>
          {subtitle ? (
            <Text className="mt-0.5 text-[11px] leading-4 text-navy-muted dark:text-slate-400">
              {t(subtitle)}
            </Text>
          ) : null}
        </View>
        {rightSlot}
      </View>
      {children}
    </AppCard>
  );
}

export interface ProfileField {
  label: string;
  value?: string | number | null;
}

export function ProfileFieldList({
  fields,
  emptyHint,
}: {
  fields: ProfileField[];
  emptyHint?: string;
}) {
  const { t } = useTranslation();
  const visible = fields.filter(
    (field) =>
      field.value !== null &&
      field.value !== undefined &&
      String(field.value).trim() !== '',
  );

  if (visible.length === 0) {
    return emptyHint ? <ProfileEmptyHint text={emptyHint} /> : null;
  }

  return (
    <View className="overflow-hidden rounded-2xl bg-canvas/70 px-3.5 dark:bg-white/[0.04]">
      {visible.map((field, index) => (
        <View
          key={field.label}
          className={`flex-row items-start justify-between gap-4 py-3 ${
            index < visible.length - 1
              ? 'border-b border-canvas-border/70 dark:border-white/10'
              : ''
          }`}
        >
          <Text className="flex-1 text-xs text-navy-muted dark:text-slate-400">
            {t(field.label)}
          </Text>
          <Text className="flex-1 text-right text-xs font-semibold leading-5 text-navy dark:text-slate-100">
            {field.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

export function ProfileEmptyHint({ text }: { text: string }) {
  const { t } = useTranslation();
  return (
    <View className="rounded-2xl border border-dashed border-canvas-border bg-canvas/50 px-4 py-5 dark:border-white/10 dark:bg-white/[0.03]">
      <Text className="text-center text-xs leading-5 text-navy-muted dark:text-slate-400">
        {t(text)}
      </Text>
    </View>
  );
}

export function ProfileSoftCard({
  children,
  className = '',
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <View
      className={`rounded-2xl bg-canvas/70 p-3.5 dark:bg-white/[0.04] ${className}`}
    >
      {children}
    </View>
  );
}
