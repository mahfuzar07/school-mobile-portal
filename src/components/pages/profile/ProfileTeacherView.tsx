import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  GraduationCap,
  Settings2,
  UserRound,
} from 'lucide-react-native';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { MobileUser, TeacherTimetableSlot } from '@/types/portal';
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
