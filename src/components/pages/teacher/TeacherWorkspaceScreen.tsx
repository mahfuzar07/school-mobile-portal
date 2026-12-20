import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { CalendarDays, CheckCircle2, ClipboardCheck } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import TeacherAttendancePanel from './TeacherAttendancePanel';

interface TeacherSlot {
  id: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  schoolClass?: { id: string; name: string };
  classSection?: { id: string; name: string };
  schoolSubject?: { id: string; name: string };
}

interface NoticeRow {
  id: string;
  title: string;
  type: 'NOTICE' | 'EVENT';
  publishedAt?: string | null;
}

export default function TeacherWorkspaceScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const [selectedDay, setSelectedDay] = useState('ALL');

  const slotsQuery = useAppData<TeacherSlot, 'array'>({
    key: ['teacher-mobile-timetable', user?.id],
    api: apiEndpoint.staffOps.timetable,
    responseType: 'array',
  });

  const noticesQuery = useAppData<NoticeRow, 'array'>({
    key: 'portal-published-notices',
    api: apiEndpoint.portal.notices,
    responseType: 'array',
  });

  const teacherName =
    `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || 'Teacher';
  const slots = slotsQuery.data ?? [];
  const filteredSlots =
    selectedDay === 'ALL' ? slots : slots.filter((s) => s.dayOfWeek === selectedDay);

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Teacher Workspace"
        subtitle={user?.employeeIDCard ? t('ID-{{id}}', { id: user.employeeIDCard }) : t('Teacher Workspace')}
        avatarName={teacherName}
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 24, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={slotsQuery.isFetching || noticesQuery.isFetching}
            onRefresh={() => {
              void slotsQuery.refetch();
              void noticesQuery.refetch();
            }}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <View className="rounded-2xl border border-primary/20 bg-primary-soft p-4 dark:bg-navy-card">
          <View className="flex-row items-center justify-between">
            <View className="flex-1">
              <Text className="text-base font-bold text-navy dark:text-slate-100">
                {t("Faculty Schedule")}</Text>
              <Text className="mt-1 text-xs text-navy-muted dark:text-slate-400">
                {slots.length} {t("weekly classes assigned across active sections.")}</Text>
            </View>
            <CalendarDays size={24} color={PORTAL_COLORS.primary} />
          </View>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="flex-row">
          {['ALL', 'SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY'].map((day) => {
            const active = selectedDay === day;
            return (
              <Pressable
                key={day}
                onPress={() => setSelectedDay(day)}
                className={`mr-2 rounded-full border px-3.5 py-1.5 ${
                  active
                    ? 'border-primary bg-primary'
                    : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                  }`}
                >
                  {t(day)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {slotsQuery.isLoading ? (
          <EmptyState loading />
        ) : filteredSlots.length ? (
          filteredSlots.map((slot) => (
            <AppCard key={slot.id} className="gap-1.5">
              <View className="flex-row items-center justify-between">
                <StatusBadge label={slot.dayOfWeek} tone="info" />
                <Text className="font-mono text-xs font-semibold text-navy-muted dark:text-slate-300">
                  {slot.startTime} – {slot.endTime}
                </Text>
              </View>
              <Text className="text-sm font-bold text-navy dark:text-slate-100">
                {slot.schoolSubject?.name ?? 'Subject'}
              </Text>
              <View className="flex-row items-center gap-1.5">
                <ClipboardCheck size={13} color={PORTAL_COLORS.primary} />
                <Text className="text-xs text-navy-muted dark:text-slate-400">
                  {slot.schoolClass?.name} {t("· Section")}{' '}{slot.classSection?.name}
                </Text>
              </View>
            </AppCard>
          ))
        ) : (
          <EmptyState emptyText="No timetable periods found for this day." />
        )}

        <TeacherAttendancePanel slots={slots} />

        <View className="gap-2 pt-2">
          <View className="flex-row items-center gap-1.5">
            <CheckCircle2 size={15} color={PORTAL_COLORS.primary} />
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {t("Latest School Notices")}</Text>
          </View>
          {(noticesQuery.data ?? []).slice(0, 3).map((n) => (
            <AppCard key={n.id} className="gap-1">
              <Text className="text-xs font-semibold text-navy dark:text-slate-100">
                {n.title}
              </Text>
            </AppCard>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
