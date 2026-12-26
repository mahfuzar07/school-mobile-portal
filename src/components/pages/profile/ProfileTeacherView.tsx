import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  Clock,
  GraduationCap,
  Settings2,
  UserRound,
} from 'lucide-react-native';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatShortDate } from '@/lib/formatters';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  MobileUser,
  StaffAttendanceItem,
  TeacherTimetableSlot,
} from '@/types/portal';
import {
  ProfileFieldList,
  ProfileSectionCard,
} from './ProfileSectionCard';

export default function ProfileTeacherView({
  user,
  slots,
  onOpenSettings,
}: {
  user: MobileUser;
  slots: TeacherTimetableSlot[];
  onOpenSettings: () => void;
}) {
  const { t } = useTranslation();
  const attendanceQuery = useAppData<StaffAttendanceItem, 'array'>({
    key: ['my-staff-attendance', user.id],
    api: apiEndpoint.staffOps.myStaffAttendance,
    responseType: 'array',
  });
  const attendanceRows = attendanceQuery.data ?? [];
  const presentCount = attendanceRows.filter((r) => r.status === 'PRESENT').length;
  const lateCount = attendanceRows.filter((r) => r.status === 'LATE' || r.isLate).length;
  const absentCount = attendanceRows.filter((r) => r.status === 'ABSENT').length;

  const subjects = [
    ...new Set(
      slots
        .map((slot) => slot.schoolSubject?.name)
        .filter((name): name is string => Boolean(name)),
    ),
  ];

  return (
    <>
      <ProfileSectionCard
        title="Faculty profile"
        subtitle="Official teacher identity and contact"
        icon={UserRound}
        tone="orange"
      >
        <ProfileFieldList
          fields={[
            { label: 'Employee ID', value: user.employeeIDCard },
            { label: 'Teacher code', value: user.teacherProfile?.teacherCode },
            { label: 'Department', value: user.teacherProfile?.department },
            { label: 'Email', value: user.email },
            { label: 'Phone', value: user.phone },
          ]}
        />
      </ProfileSectionCard>

      <ProfileSectionCard
        title="Teaching load"
        subtitle="Weekly periods and subjects from the routine"
        icon={GraduationCap}
        tone="violet"
        rightSlot={
          <View className="rounded-full bg-violet-500/12 px-2.5 py-1">
            <Text className="text-[10.5px] font-bold text-violet-700 dark:text-violet-300">
              {slots.length} {t('periods')}
            </Text>
          </View>
        }
      >
        <View className="rounded-2xl bg-canvas/70 px-3.5 py-3 dark:bg-white/[0.04]">
          <Text className="text-xs text-navy-muted dark:text-slate-400">
            {t('Weekly periods')}
          </Text>
          <Text className="mt-1 text-2xl font-bold text-navy dark:text-slate-100">
            {slots.length}
          </Text>
        </View>

        {subjects.length ? (
          <View className="gap-2">
            <View className="flex-row items-center gap-2">
              <BookOpen size={14} color={PORTAL_COLORS.primary} />
              <Text className="text-[11px] font-bold uppercase tracking-wider text-navy-muted dark:text-slate-400">
                {t('Subjects')}
              </Text>
            </View>
            <View className="flex-row flex-wrap gap-1.5">
              {subjects.map((subject) => (
                <StatusBadge key={subject} label={subject} tone="info" />
              ))}
            </View>
          </View>
        ) : null}
      </ProfileSectionCard>

      <ProfileSectionCard
        title="My Attendance"
        subtitle="Recent biometric and register punches"
        icon={Clock}
        tone="emerald"
      >
        <View className="flex-row gap-2">
          <View className="flex-1 items-center rounded-xl bg-emerald-500/10 py-2">
            <Text className="text-base font-bold text-emerald-700 dark:text-emerald-300">
              {presentCount}
            </Text>
            <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">
              {t('Present')}
            </Text>
          </View>
          <View className="flex-1 items-center rounded-xl bg-amber-500/10 py-2">
            <Text className="text-base font-bold text-amber-700 dark:text-amber-300">
              {lateCount}
            </Text>
            <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">
              {t('Late')}
            </Text>
          </View>
          <View className="flex-1 items-center rounded-xl bg-rose-500/10 py-2">
            <Text className="text-base font-bold text-rose-700 dark:text-rose-300">
              {absentCount}
            </Text>
            <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">
              {t('Absent')}
            </Text>
          </View>
        </View>
        {attendanceRows.slice(0, 5).map((row) => (
          <View
            key={row.id}
            className="flex-row items-center justify-between gap-2 border-t border-canvas-border pt-2 dark:border-white/10"
          >
            <View className="flex-1">
              <Text className="text-xs font-semibold text-navy dark:text-slate-100">
                {formatShortDate(row.attendanceDate)}
              </Text>
              <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                {row.checkInAt ? row.checkInAt.slice(11, 16) : '—'} →{' '}
                {row.checkOutAt ? row.checkOutAt.slice(11, 16) : '—'}
              </Text>
            </View>
            <StatusBadge
              label={row.status}
              tone={
                row.status === 'PRESENT'
                  ? 'success'
                  : row.status === 'LATE'
                    ? 'warning'
                    : row.status === 'ABSENT'
                      ? 'danger'
                      : 'info'
              }
            />
          </View>
        ))}
        {!attendanceRows.length && !attendanceQuery.isLoading ? (
          <Text className="text-xs text-navy-muted dark:text-slate-400">
            {t('No staff attendance records found yet.')}
          </Text>
        ) : null}
      </ProfileSectionCard>

      <Pressable
        onPress={onOpenSettings}
        accessibilityRole="button"
        accessibilityLabel={t('Open App Settings')}
        className="flex-row items-center justify-center gap-2 rounded-2xl border border-primary/25 bg-primary-soft py-3.5 active:opacity-80 dark:border-primary/25 dark:bg-primary/15"
      >
        <Settings2 size={16} color={PORTAL_COLORS.primary} />
        <Text className="text-xs font-bold text-primary">
          {t('Open App Settings')}
        </Text>
      </Pressable>
    </>
  );
}
