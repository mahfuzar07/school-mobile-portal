import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import {
  ChevronDown,
  ClipboardList,
  CreditCard,
  Sparkles,
  Timer,
} from 'lucide-react-native';
import { AcademicHeroCard } from '@/components/pages/academic/AcademicHeroCard';
import { HomeLatestNoticesSection } from '@/components/pages/home/HomeLatestNoticesSection';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { HOME_QUICK_ROUTES, STUDENT_MODULES } from '@/config/modules.config';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import {
  useParentChildrenSummary,
  usePortalHomework,
  usePortalOverview,
  usePortalQuizzes,
  usePortalResults,
  usePortalTimetable,
} from '@/hooks/use-portal-data';
import { getAppLocale } from '@/i18n';
import { formatGpa, getNextTodaySlot } from '@/lib/formatters';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { CARD_SHADOW, MODULE_ACCENTS } from '@/theme/designSystem';
import { PORTAL_COLORS } from '@/theme/tokens';

interface HomeScreenProps {
  onNavigate: (tab: AppRoute) => void;
}

export default function HomeScreen({ onNavigate }: HomeScreenProps) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const { user, selectedStudentId, selectStudent } = useAuthStore();
  const tenant = useTenantStore((s) => s.tenant);
  const { isFeatureEnabled } = useMobileEntitlements();
  const { openDrawer, openModal } = useLayoutStore();

  const { data: overview, isLoading, isFetching, error, refetch } = usePortalOverview();
  const resultsQuery = usePortalResults();
  const homeworkQuery = usePortalHomework();
  const quizzesQuery = usePortalQuizzes();
  const timetableQuery = usePortalTimetable();
  const childrenSummaryQuery = useParentChildrenSummary();

  const latestResult = resultsQuery.data?.[0];
  const pendingHomeworkList = useMemo(
    () => (homeworkQuery.data ?? []).filter((item) => !item.submissions?.[0]),
    [homeworkQuery.data],
  );
  const quizzesOpenCount = useMemo(
    () =>
      (quizzesQuery.data ?? []).filter((quiz) => !quiz.attempts?.[0]?.submittedAt)
        .length,
    [quizzesQuery.data],
  );
  const nextClass = useMemo(
    () => getNextTodaySlot(timetableQuery.data ?? []),
    [timetableQuery.data],
  );

  const studentName = overview?.student
    ? `${overview.student.firstName} ${overview.student.lastName}`
    : user?.parentProfile?.fullName ?? 'Student';

  const classLabel = overview?.activeEnrollment
    ? `${overview.activeEnrollment.schoolClass.name} · ${overview.activeEnrollment.classSection.name}`
    : overview?.student?.admissionNumber
      ? `ID-${overview.student.admissionNumber}`
      : tenant?.name ?? 'Projuktik School';

  const headerSubtitle =
    tenant?.name && classLabel !== tenant.name
      ? `${tenant.name} · ${classLabel}`
      : classLabel;

  const visibleQuickAccess = useMemo(
    () =>
      HOME_QUICK_ROUTES.map((route) =>
        STUDENT_MODULES.find((mod) => mod.route === route),
      )
        .filter((mod): mod is NonNullable<typeof mod> => Boolean(mod))
        .filter((mod) => isFeatureEnabled(mod.feature)),
    [isFeatureEnabled],
  );

  const totalDays =
    overview?.attendanceSummary.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const presentDays =
    overview?.attendanceSummary
      .filter((item) => item.status === 'PRESENT' || item.status === 'LATE')
      .reduce((sum, item) => sum + item.count, 0) ?? 0;
  const attendancePct =
    totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  const linkedChildren = user?.parentProfile?.students ?? [];
  const selectedChild =
    linkedChildren.find((child) => child.student.id === selectedStudentId) ??
    linkedChildren[0];

  const enrollmentBadge = overview?.activeEnrollment
    ? `${overview.activeEnrollment.schoolClass.name} · ${overview.activeEnrollment.classSection.name}`
    : null;

  const refetchAll = async () => {
    await Promise.all([
      refetch(),
      resultsQuery.refetch(),
      homeworkQuery.refetch(),
      quizzesQuery.refetch(),
      timetableQuery.refetch(),
    ]);
  };

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={t('Hello, {{name}}', { name: studentName })}
        subtitle={headerSubtitle}
        avatarName={studentName}
        avatarUrl={overview?.student?.photoUrl}
        headerMeta={
          user?.type === 'PARENT' && selectedChild ? (
            linkedChildren.length > 1 ? (
              <Pressable
                onPress={() => openDrawer({ drawerType: 'child-switcher' })}
                accessibilityRole="button"
                accessibilityLabel={t('Switch child')}
                className="flex-row items-center gap-1.5 rounded-full border border-canvas-border bg-canvas px-3 py-1.5 dark:border-white/10 dark:bg-white/10"
              >
                <Text className="text-[11px] font-semibold text-navy dark:text-slate-100">
                  {t('Viewing')}: {selectedChild.student.firstName}{' '}
                  {selectedChild.student.lastName}
                </Text>
                <ChevronDown size={13} color={PORTAL_COLORS.primary} />
              </Pressable>
            ) : (
              <View className="flex-row items-center gap-1.5 rounded-full border border-canvas-border bg-canvas px-3 py-1.5 dark:border-white/10 dark:bg-white/10">
                <Text className="text-[11px] font-semibold text-navy dark:text-slate-100">
                  {t('Child')}: {selectedChild.student.firstName}{' '}
                  {selectedChild.student.lastName}
                </Text>
              </View>
            )
          ) : null
        }
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 16 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetchAll()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <AcademicHeroCard
          classLabel={enrollmentBadge}
          attendancePercent={attendancePct}
          attendedDays={presentDays}
          totalDays={totalDays}
          latestGpa={formatGpa(latestResult?.gpa, locale)}
          latestGrade={latestResult?.letterGrade ?? null}
          pendingTasks={pendingHomeworkList.length + quizzesOpenCount}
          nextClass={nextClass}
          onOpenTimetable={() => onNavigate('timetable')}
          onOpenAttendance={() => onNavigate('attendance')}
          onOpenResults={() => onNavigate('results')}
          onOpenPending={() => onNavigate('homework')}
        />

        <View className="flex-row gap-2.5">
          <Pressable className="flex-1" onPress={() => onNavigate('homework')}>
            <MetricTile
              compact
              label="Homework"
              value={String(pendingHomeworkList.length)}
              hint={pendingHomeworkList.length > 0 ? 'due' : 'All done'}
              Icon={ClipboardList}
              tone="primary"
            />
          </Pressable>
          <Pressable className="flex-1" onPress={() => onNavigate('quizzes')}>
            <MetricTile
              compact
              label="Quizzes"
              value={String(quizzesOpenCount)}
              hint={quizzesOpenCount > 0 ? 'open' : 'All done'}
              Icon={Timer}
              tone="primary"
            />
          </Pressable>
          {isFeatureEnabled('finance') ? (
            <Pressable className="flex-1" onPress={() => onNavigate('fees')}>
              <MetricTile
                compact
                label="Fees"
                value={overview ? String(overview.openInvoiceCount) : '—'}
                hint={overview?.openInvoiceCount ? 'due' : 'Paid'}
                Icon={CreditCard}
                tone="primary"
              />
            </Pressable>
          ) : null}
        </View>

        {user?.type === 'PARENT' && (childrenSummaryQuery.data ?? []).length > 1 ? (
          <View className="gap-2">
            <SectionHeading title="All Children Today" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
              <View className="flex-row gap-2.5">
                {(childrenSummaryQuery.data ?? []).map((child) => {
                  const active = child.student.id === selectedStudentId;
                  return (
                    <Pressable
                      key={child.student.id}
                      onPress={() => selectStudent(child.student.id)}
                      className={`w-52 rounded-2xl border p-3 ${
                        active
                          ? 'border-primary bg-primary-soft dark:bg-primary/15'
                          : 'border-canvas-border bg-white dark:border-white/10 dark:bg-[#182034]'
                      }`}
                    >
                      <Text numberOfLines={1} className="text-xs font-bold text-navy dark:text-slate-100">
                        {child.student.firstName} {child.student.lastName}
                      </Text>
                      <Text numberOfLines={1} className="mt-0.5 text-[10.5px] text-navy-muted dark:text-slate-400">
                        {child.classLabel ?? child.student.admissionNumber}
                      </Text>
                      <View className="mt-2 flex-row flex-wrap gap-1.5">
                        <Text className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          {child.todayStatus ?? (child.attendancePct !== null ? `${child.attendancePct}%` : '—')}
                        </Text>
                        <Text className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          HW: {child.pendingHomeworkCount}
                        </Text>
                        <Text className="rounded-full bg-sky-500/12 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                          {t('Due')}: {child.openInvoiceCount}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        ) : null}

        <Pressable
          onPress={() => onNavigate('ai-assistant')}
          accessibilityRole="button"
          className="flex-row items-center gap-3 rounded-2xl border border-primary/20 bg-primary-soft px-4 py-3 active:opacity-85 dark:bg-primary/15"
        >
          <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary">
            <Sparkles size={17} color="#ffffff" />
          </View>
          <View className="flex-1">
            <Text className="text-xs font-bold text-navy dark:text-slate-100">
              {t('AI Study Tutor & Progress Insights')}
            </Text>
            <Text className="text-[11px] text-navy-muted dark:text-slate-300">
              {t('Ask questions or view personalized academic insights')}
            </Text>
          </View>
        </Pressable>

        <View className="gap-3">
          <SectionHeading
            title="Quick Access"
            actionLabel="See all"
            onAction={() => onNavigate('academic')}
          />
          <View className="flex-row flex-wrap gap-y-2.5" style={{ columnGap: '2.4%' }}>
            {visibleQuickAccess.slice(0, 8).map((mod) => {
              const accent = MODULE_ACCENTS[mod.accent];
              return (
                <AnimatedPressable
                  key={mod.route}
                  onPress={() => onNavigate(mod.route)}
                  accessibilityRole="button"
                  accessibilityLabel={t(mod.shortLabel)}
                  scaleTo={0.95}
                  className="w-[23.2%] items-center gap-2 rounded-[20px] border border-canvas-border bg-white px-1 py-3.5 dark:border-white/12 dark:bg-[#182034]"
                  style={CARD_SHADOW.subtle}
                >
                  <View className={`h-12 w-12 items-center justify-center rounded-full ${accent.iconBg}`}>
                    <mod.Icon size={21} color={accent.iconColor} strokeWidth={2.1} />
                  </View>
                  <Text
                    numberOfLines={1}
                    className="text-[11px] font-bold text-navy dark:text-slate-200"
                  >
                    {t(mod.shortLabel)}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>
        </View>

        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetchAll()}
          />
        ) : (
          <>
            {isFeatureEnabled('notices') ? (
              <HomeLatestNoticesSection
                title="Latest Notices"
                notices={overview?.latestNotices ?? []}
                onSeeAll={() => onNavigate('notices')}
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
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
