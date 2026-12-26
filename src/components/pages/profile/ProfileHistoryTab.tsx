import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CalendarDays, ShieldAlert } from 'lucide-react-native';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatShortDate } from '@/lib/formatters';
import { getAppLocale } from '@/i18n';
import type { StudentPortalProfile } from '@/types/portal';
import {
  ProfileEmptyHint,
  ProfileSectionCard,
  ProfileSoftCard,
} from './ProfileSectionCard';

function formatDate(value?: string | null) {
  return formatShortDate(value, getAppLocale());
}

export default function ProfileHistoryTab({
  student,
}: {
  student: StudentPortalProfile;
}) {
  const { t } = useTranslation();

  return (
    <ProfileSectionCard
      title="Disciplinary history"
      subtitle="School records shared for transparency"
      icon={ShieldAlert}
      tone="rose"
    >
      {student.disciplinaryRecords.length ? (
        <View className="gap-2.5">
          {student.disciplinaryRecords.map((record) => (
            <ProfileSoftCard key={record.id}>
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-row items-center gap-2">
                  <CalendarDays size={14} color="#64748b" />
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {formatDate(record.incidentDate)}
                  </Text>
                </View>
                <StatusBadge
                  label={record.severity}
                  tone={
                    record.severity === 'MINOR'
                      ? 'neutral'
                      : record.severity === 'MAJOR'
                        ? 'danger'
                        : 'warning'
                  }
                />
              </View>

              <Text className="mt-2.5 text-xs leading-5 text-navy dark:text-slate-200">
                {record.summary}
              </Text>

              {record.actionTaken ? (
                <View className="mt-3 flex-row items-start gap-2 rounded-xl bg-white px-3 py-2.5 dark:bg-white/[0.06]">
                  <AlertCircle size={14} color="#ea580c" />
                  <View className="min-w-0 flex-1">
                    <Text className="text-[10px] font-bold uppercase tracking-wider text-navy-muted dark:text-slate-400">
                      {t('Action taken')}
                    </Text>
                    <Text className="mt-0.5 text-xs font-medium leading-5 text-navy dark:text-slate-100">
                      {record.actionTaken}
                    </Text>
                  </View>
                </View>
              ) : null}
            </ProfileSoftCard>
          ))}
        </View>
      ) : (
        <ProfileEmptyHint text="No disciplinary records are available." />
      )}
    </ProfileSectionCard>
  );
}
