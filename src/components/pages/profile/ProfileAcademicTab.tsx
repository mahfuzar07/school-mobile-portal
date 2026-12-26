import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import { CalendarRange, GraduationCap } from 'lucide-react-native';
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

export default function ProfileAcademicTab({
  student,
}: {
  student: StudentPortalProfile;
}) {
  const { t } = useTranslation();

  return (
    <ProfileSectionCard
      title="Enrollment history"
      subtitle="Classes, sections and academic sessions"
      icon={GraduationCap}
      tone="violet"
    >
      {student.enrollments.length ? (
        <View className="gap-2.5">
          {student.enrollments.map((entry) => (
            <ProfileSoftCard key={entry.id}>
              <View className="flex-row items-start justify-between gap-3">
                <View className="min-w-0 flex-1">
                  <Text
                    numberOfLines={2}
                    className="text-sm font-bold text-navy dark:text-slate-100"
                  >
                    {entry.schoolClass.name} · {entry.classSection.name}
                  </Text>
                  <Text className="mt-1 text-[11px] font-medium text-navy-muted dark:text-slate-400">
                    {entry.academicSession.name}
                    {entry.academicGroup?.name
                      ? ` · ${entry.academicGroup.name}`
                      : ''}
                  </Text>
                </View>
                <StatusBadge
                  label={entry.status}
                  tone={entry.status === 'ACTIVE' ? 'success' : 'neutral'}
                />
              </View>

              <View className="mt-3 flex-row flex-wrap gap-2">
                {entry.rollNumber ? (
                  <View className="rounded-full bg-white px-2.5 py-1 dark:bg-white/10">
                    <Text className="text-[10.5px] font-semibold text-navy dark:text-slate-200">
                      {t('Roll')} {entry.rollNumber}
                    </Text>
                  </View>
                ) : null}
                <View className="flex-row items-center gap-1.5 rounded-full bg-white px-2.5 py-1 dark:bg-white/10">
                  <CalendarRange
                    size={11}
                    color="#64748b"
                    strokeWidth={2}
                  />
                  <Text className="text-[10.5px] font-medium text-navy-muted dark:text-slate-300">
                    {formatDate(entry.startsOn)}
                    {entry.endsOn ? ` — ${formatDate(entry.endsOn)}` : ''}
                  </Text>
                </View>
              </View>
            </ProfileSoftCard>
          ))}
        </View>
      ) : (
        <ProfileEmptyHint text="No enrollment history available." />
      )}
    </ProfileSectionCard>
  );
}
