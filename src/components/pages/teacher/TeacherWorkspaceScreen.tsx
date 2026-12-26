import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import {
  Award,
  BookOpen,
  Bus,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock,
  MapPin,
  NotebookPen,
  Repeat,
  Sparkles,
  Timer,
} from 'lucide-react-native';
import { HomeLatestNoticesSection } from '@/components/pages/home/HomeLatestNoticesSection';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { GradientCard } from '@/components/ui/GradientCard';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatYmd, getDayEnumFromDate, TEACHER_DAY_ORDER } from '@/lib/teacher-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useTenantStore } from '@/stores/useTenantStore';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import type {
  PublicSchoolNotice,
  TeacherSubstitution,
  TeacherTimetableSlot,
} from '@/types/portal';
import { PORTAL_COLORS } from '@/theme/tokens';

interface TeacherWorkspaceScreenProps {
  onNavigate?: (tab: AppRoute) => void;
}

export default function TeacherWorkspaceScreen({
  onNavigate,
}: TeacherWorkspaceScreenProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const tenant = useTenantStore((s) => s.tenant);
  const openModal = useLayoutStore((s) => s.openModal);
  const { isFeatureEnabled } = useMobileEntitlements();
  const [selectedDay, setSelectedDay] = useState<'ALL' | TeacherTimetableSlot['dayOfWeek']>('ALL');

  const teacherProfileId = user?.teacherProfile?.id;
  const todayDay = getDayEnumFromDate(new Date());
  const todayYmd = formatYmd(new Date());

  const slotsQuery = useAppData<TeacherTimetableSlot, 'array'>({
    key: ['teacher-mobile-timetable', user?.id, teacherProfileId ?? 'all'],
    api: apiEndpoint.staffOps.timetable,
    queryParams: teacherProfileId ? { teacherId: teacherProfileId } : undefined,
    responseType: 'array',
  });

  const substitutionsQuery = useAppData<TeacherSubstitution, 'array'>({
    key: ['teacher-substitutions', todayYmd],
    api: apiEndpoint.staffOps.substitutions,
    queryParams: { substitutionDate: todayYmd },
    responseType: 'array',
  });

  const noticesQuery = useAppData<PublicSchoolNotice, 'array'>({
    key: 'portal-published-notices',
    api: apiEndpoint.portal.notices,
    responseType: 'array',
  });

  const teacherName =
    `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || t('Teacher');
  const slots = useMemo(() => slotsQuery.data ?? [], [slotsQuery.data]);
  const todaySlotsCount = useMemo(
    () => slots.filter((slot) => slot.dayOfWeek === todayDay).length,
    [slots, todayDay],
  );
  const filteredSlots = useMemo(
    () =>
      selectedDay === 'ALL'
        ? slots
        : slots.filter((s) => s.dayOfWeek === selectedDay),
    [slots, selectedDay],
  );

  const todaySubstitutions = useMemo(() => {
    const all = substitutionsQuery.data ?? [];
    if (!teacherProfileId) return all;
    return all.filter((sub) => sub.substituteTeacherId === teacherProfileId);
  }, [substitutionsQuery.data, teacherProfileId]);

  const quickActions: Array<{
    label: string;
    route: AppRoute;
    Icon: typeof Award;
    feature?: string | null;
  }> = [
    { label: 'Attendance', route: 'teacher-attendance', Icon: CalendarCheck },
    { label: 'Homework', route: 'teacher-homework', Icon: ClipboardList, feature: 'academics_learning' },
    { label: 'Exam Marks', route: 'teacher-exams', Icon: Award, feature: 'academics_exams' },
    { label: 'Leaves', route: 'teacher-leaves', Icon: NotebookPen },
    { label: 'Materials', route: 'teacher-learning', Icon: BookOpen, feature: 'academics_learning' },
    { label: 'Quizzes', route: 'teacher-quizzes', Icon: Timer, feature: 'academics_learning' },
    { label: 'Lesson Plans', route: 'teacher-lesson-plans', Icon: ClipboardList, feature: 'academics_learning' },
    { label: 'PTM Meetings', route: 'teacher-ptm', Icon: CalendarDays },
    { label: 'Bus GPS', route: 'driver-gps', Icon: Bus, feature: 'transport' },
    { label: 'AI Assistant', route: 'ai-assistant', Icon: Sparkles },
  ];
  const visibleActions = quickActions.filter((action) =>
    isFeatureEnabled(action.feature),
  );

  const headerSubtitle = [
    tenant?.name,
    user?.teacherProfile?.department || (user?.employeeIDCard ? `ID-${user.employeeIDCard}` : null),
  ]
    .filter(Boolean)
    .join(' · ') || t('Faculty workspace');

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={t('Hello, {{name}}', { name: teacherName })}
        subtitle={headerSubtitle}
        avatarName={teacherName}
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 15 }}
        refreshControl={
          <RefreshControl
            refreshing={(slotsQuery.isFetching && !slotsQuery.isLoading) || (noticesQuery.isFetching && !noticesQuery.isLoading)}
            onRefresh={() => {
              void slotsQuery.refetch();
              void noticesQuery.refetch();
            }}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <GradientCard variant="heroNavy" className="p-5">
          <View className="flex-row items-center justify-between gap-3">
            <View className="flex-1">
              <Text className="text-[9.5px] font-bold uppercase tracking-widest text-orange-300">
                {t('Teacher dashboard')}
              </Text>
              <Text className="mt-1 text-xl font-bold tracking-tight text-white">
                {t('Faculty Schedule')}
              </Text>
              <Text className="mt-1 text-xs leading-5 text-slate-200">
                {t('Manage attendance, homework grading, exam marks, and leave requests.')}
              </Text>
            </View>
            <View className="h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/12">
              <CalendarDays size={24} color={PORTAL_COLORS.primaryLight} />
            </View>
          </View>

          <View className="mt-4 flex-row gap-2.5">
            <View className="flex-1 rounded-2xl border border-white/12 bg-white/10 px-3 py-2.5">
              <Text className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-300">
                {t("Today's classes")}
              </Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="mt-0.5 text-lg font-bold text-white"
              >
                {todaySlotsCount}
              </Text>
            </View>
            <View className="flex-1 rounded-2xl border border-white/12 bg-white/10 px-3 py-2.5">
              <Text className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-300">
                {t('Weekly classes')}
              </Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="mt-0.5 text-lg font-bold text-orange-300"
              >
                {slots.length}
              </Text>
            </View>
          </View>

          {onNavigate ? (
            <AnimatedPressable
              onPress={() => onNavigate('teacher-attendance')}
              accessibilityRole="button"
              scaleTo={0.98}
              className="mt-3.5 flex-row items-center justify-center gap-2 rounded-2xl bg-[#ea580c] py-3"
            >
              <CalendarCheck size={15} color="#ffffff" />
              <Text className="text-xs font-bold text-white">
                {t('Take Attendance')}
              </Text>
            </AnimatedPressable>
          ) : null}
        </GradientCard>

        <View className="flex-row gap-2.5">
          <MetricTile
            compact
            label="Today's classes"
            value={String(todaySlotsCount)}
            hint={t(todayDay)}
            Icon={Clock}
            tone="info"
          />
          <MetricTile
            compact
            label="Weekly classes"
            value={String(slots.length)}
            hint={user?.teacherProfile?.teacherCode ?? 'Assigned slots'}
            Icon={CalendarDays}
            tone="success"
          />
        </View>

        {todaySubstitutions.length ? (
          <AppCard className="gap-2.5 border-amber-500/40 bg-amber-500/10 py-3.5">
            <View className="flex-row items-center gap-2">
              <Repeat size={15} color="#d97706" />
              <Text className="text-xs font-bold text-amber-800 dark:text-amber-300">
                {t('Proxy / Substitution Classes')} ({todaySubstitutions.length})
              </Text>
            </View>
            {todaySubstitutions.map((sub) => (
              <View
                key={sub.id}
                className="flex-row items-center justify-between gap-2 rounded-xl bg-white/80 px-3 py-2 dark:bg-navy-card/70"
              >
                <View className="flex-1">
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {sub.timetableSlot?.schoolSubject?.name ?? t('Substitution class')}
                  </Text>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {[
                      sub.timetableSlot?.schoolClass?.name,
                      sub.timetableSlot?.classSection?.name,
                      sub.timetableSlot?.schoolRoom?.name,
                    ]
                      .filter(Boolean)
                      .join(' · ') || sub.reason || t('Assigned proxy period')}
                  </Text>
                </View>
                {sub.timetableSlot?.startTime ? (
                  <StatusBadge
                    label={`${sub.timetableSlot.startTime.slice(0, 5)}`}
                    tone="warning"
                  />
                ) : null}
              </View>
            ))}
          </AppCard>
        ) : null}

        {onNavigate && visibleActions.length ? (
          <View className="gap-2.5">
            <SectionHeading title="Quick Actions" />
            <View className="flex-row flex-wrap justify-between gap-y-2.5">
              {visibleActions.map(({ label, route, Icon }) => (
                <AnimatedPressable
                  key={route}
                  onPress={() => onNavigate(route)}
                  accessibilityRole="button"
                  accessibilityLabel={t(label)}
                  scaleTo={0.96}
                  className="w-[48.5%] flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-canvas-card p-3.5 shadow-sm shadow-black/5 dark:border-white/12 dark:bg-[#182034]"
                >
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-primary/15">
                    <Icon size={18} color={PORTAL_COLORS.primary} />
                  </View>
                  <Text
                    numberOfLines={1}
                    className="flex-1 text-xs font-bold text-navy dark:text-slate-100"
                  >
                    {t(label)}
                  </Text>
                  <ChevronRight size={14} color={PORTAL_COLORS.navyMuted} />
                </AnimatedPressable>
              ))}
            </View>
          </View>
        ) : null}

        <View className="gap-2.5">
          <SectionHeading
            title="Weekly Routine"
            subtitle={t('Filter by day')}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
            <View className="flex-row gap-2">
              {(['ALL', ...TEACHER_DAY_ORDER] as const).map((day) => {
                const active = selectedDay === day;
                const isTodayChip = day === todayDay;
                return (
                  <Pressable
                    key={day}
                    onPress={() => setSelectedDay(day)}
                    className={`rounded-full border px-3.5 py-1.5 ${
                      active
                        ? 'border-primary bg-primary'
                        : isTodayChip
                          ? 'border-primary/40 bg-primary-soft dark:bg-primary/15'
                          : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        active
                          ? 'text-white'
                          : isTodayChip
                            ? 'text-primary'
                            : 'text-navy-muted dark:text-slate-300'
                      }`}
                    >
                      {day === 'ALL' ? t('All days') : t(day)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          {slotsQuery.isLoading ? (
            <EmptyState loading />
          ) : slotsQuery.isError ? (
            <EmptyState
              error={slotsQuery.error?.message ?? t('Could not load timetable.')}
              onRetry={() => void slotsQuery.refetch()}
            />
          ) : filteredSlots.length ? (
            filteredSlots.map((slot) => {
              const isTodaySlot = slot.dayOfWeek === todayDay;
              return (
                <AppCard
                  key={slot.id}
                  className={`flex-row gap-3 py-3 ${isTodaySlot ? 'border-primary/40' : ''}`}
                >
                  <View className="w-[62px] items-center rounded-2xl bg-primary-soft px-2 py-2.5 dark:bg-primary/10">
                    <Text className="text-sm font-bold text-primary-text dark:text-primary">
                      {slot.startTime.slice(0, 5)}
                    </Text>
                    <Text className="mt-0.5 text-[10px] font-medium text-navy-muted dark:text-slate-400">
                      {slot.endTime.slice(0, 5)}
                    </Text>
                  </View>
                  <View className="flex-1 gap-1.5">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        numberOfLines={1}
                        className="flex-1 text-sm font-bold text-navy dark:text-slate-100"
                      >
                        {slot.schoolSubject?.name ?? t('Subject')}
                      </Text>
                      <StatusBadge
                        label={slot.dayOfWeek}
                        tone={isTodaySlot ? 'warning' : 'info'}
                      />
                    </View>
                    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                      <Text className="text-[11px] font-medium text-navy-muted dark:text-slate-400">
                        {[slot.schoolClass?.name, slot.classSection?.name]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                      {slot.schoolRoom ? (
                        <View className="flex-row items-center gap-1">
                          <MapPin size={11} color={PORTAL_COLORS.navyMuted} />
                          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                            {slot.schoolRoom.name}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </AppCard>
              );
            })
          ) : (
            <EmptyState emptyText="No timetable periods found for this day." />
          )}
        </View>

        {isFeatureEnabled('notices') ? (
          <View className="pt-1">
            <HomeLatestNoticesSection
              title="Latest School Notices"
              notices={noticesQuery.data ?? []}
              onSeeAll={onNavigate ? () => onNavigate('notices') : undefined}
              onSelectNotice={(notice) =>
                openModal({
                  modalType: 'notice-detail',
                  modalData: {
                    ...notice,
                    content: notice.content ?? notice.title,
                  },
                })
              }
            />
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
