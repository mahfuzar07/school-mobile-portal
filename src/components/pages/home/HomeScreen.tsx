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
import { ParentChildrenStrip } from '@/components/pages/home/ParentChildrenStrip';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeading } from '@/components/ui/SectionHeading';
import {
  HOME_QUICK_ROUTES,
  PARENT_HOME_QUICK_ROUTES,
  STUDENT_MODULES,
} from '@/config/modules.config';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import {
  useParentChildrenSummary,
  usePortalAttendance,
  usePortalCampusServices,
  usePortalFees,
  usePortalHomework,
  usePortalOverview,
  usePortalQuizzes,
  usePortalResults,
  usePortalTimetable,
} from '@/hooks/use-portal-data';
import { getAppLocale } from '@/i18n';
import { formatCompactBdt, formatGpa, getNextTodaySlot } from '@/lib/formatters';
import { summarizeInvoices } from '@/lib/portal-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  type AppRoute,
  useMobileNavigationStore,
} from '@/stores/useMobileNavigationStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { CARD_SHADOW, MODULE_ACCENTS } from '@/theme/designSystem';
import { PORTAL_COLORS } from '@/theme/tokens';

interface HomeScreenProps {
  onNavigate: (tab: AppRoute) => void;
}

function getTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function HomeScreen({ onNavigate }: HomeScreenProps) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const { user, selectedStudentId, selectStudent } = useAuthStore();
  const tenant = useTenantStore((s) => s.tenant);
  const { isFeatureEnabled } = useMobileEntitlements();
  const { openDrawer, openModal } = useLayoutStore();
  const openCampusTab = useMobileNavigationStore((s) => s.openCampusTab);

  const isParent = user?.type === 'PARENT';
  const linkedChildren = useMemo(
    () => user?.parentProfile?.students ?? [],
    [user?.parentProfile?.students],
  );
  const activeStudentId = selectedStudentId ?? linkedChildren[0]?.student.id ?? null;
  const selectedChild =
    linkedChildren.find((child) => child.student.id === activeStudentId) ??
    linkedChildren[0];

  const { data: overview, isLoading, isFetching, error, refetch } = usePortalOverview();
  const resultsQuery = usePortalResults();
  const homeworkQuery = usePortalHomework();
  const quizzesQuery = usePortalQuizzes();
  const timetableQuery = usePortalTimetable();
  const campusServicesQuery = usePortalCampusServices();
  const feesQuery = usePortalFees();
  const attendanceQuery = usePortalAttendance();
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
  const transport = isFeatureEnabled('transport')
    ? (campusServicesQuery.data?.transport ?? null)
    : null;
  const totalDueFees = useMemo(
    () => summarizeInvoices(feesQuery.data ?? []).balance,
    [feesQuery.data],
  );

  const todayCheckInText = useMemo(() => {
    if (!isParent) return null;
    const todayYmd = getTodayYmd();
    const todayRec = (attendanceQuery.data ?? []).find(
      (rec) => String(rec.attendanceDate).slice(0, 10) === todayYmd,
    );
    if (!todayRec) return null;
    if (todayRec.checkInAt) {
      const checkInDate = new Date(todayRec.checkInAt);
      const timeText = Number.isNaN(checkInDate.getTime())
        ? ''
        : checkInDate.toLocaleTimeString(locale, {
            hour: '2-digit',
            minute: '2-digit',
          });
      const sourceLabel = todayRec.source ? ` · ${todayRec.source}` : '';
      return timeText
        ? `${t('Today')} ${timeText}${sourceLabel}`
        : `${t('Today')} · ${t(todayRec.status)}`;
    }
    return `${t('Today')} · ${t(todayRec.status)}`;
  }, [attendanceQuery.data, isParent, locale, t]);

  const studentName = overview?.student
    ? `${overview.student.firstName} ${overview.student.lastName}`
    : selectedChild
      ? `${selectedChild.student.firstName} ${selectedChild.student.lastName}`
      : user?.parentProfile?.fullName ?? 'Student';

  const headerName = isParent
    ? (user?.parentProfile?.fullName ?? studentName)
    : studentName;

  const classLabel = overview?.activeEnrollment
    ? `${overview.activeEnrollment.schoolClass.name} · ${overview.activeEnrollment.classSection.name}`
    : overview?.student?.admissionNumber
      ? `ID-${overview.student.admissionNumber}`
      : (tenant?.name ?? 'Projuktik School');

  const headerSubtitle = isParent
    ? [
        tenant?.name ?? 'Projuktik School',
        linkedChildren.length === 1
          ? t('1 Child Linked')
          : t('{{count}} Children Linked', { count: linkedChildren.length }),
      ]
        .filter(Boolean)
        .join(' · ')
    : tenant?.name && classLabel !== tenant.name
      ? `${tenant.name} · ${classLabel}`
      : classLabel;

  const quickRouteOrder = isParent ? PARENT_HOME_QUICK_ROUTES : HOME_QUICK_ROUTES;
  const visibleQuickAccess = useMemo(
    () =>
      quickRouteOrder
        .map((route) => STUDENT_MODULES.find((mod) => mod.route === route))
        .filter((mod): mod is NonNullable<typeof mod> => Boolean(mod))
        .filter((mod) => isFeatureEnabled(mod.feature)),
    [isFeatureEnabled, quickRouteOrder],
  );

  const totalDays =
    overview?.attendanceSummary.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const presentDays =
    overview?.attendanceSummary
      .filter((item) => item.status === 'PRESENT' || item.status === 'LATE')
      .reduce((sum, item) => sum + item.count, 0) ?? 0;
  const attendancePct =
    totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  const enrollmentBadge = overview?.activeEnrollment
    ? `${overview.activeEnrollment.schoolClass.name} · ${overview.activeEnrollment.classSection.name}`
    : null;
  const heroClassPill =
    isParent && selectedChild && overview?.activeEnrollment
      ? `${selectedChild.student.firstName} · ${overview.activeEnrollment.schoolClass.name}`
      : enrollmentBadge;

  const refetchAll = async () => {
    await Promise.all([
      refetch(),
      resultsQuery.refetch(),
      homeworkQuery.refetch(),
      quizzesQuery.refetch(),
      timetableQuery.refetch(),
      campusServicesQuery.refetch(),
      feesQuery.refetch(),
      attendanceQuery.refetch(),
      ...(isParent ? [childrenSummaryQuery.refetch()] : []),
    ]);
  };

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={t('Hello, {{name}}', { name: headerName })}
        subtitle={headerSubtitle}
        avatarName={headerName}
        avatarUrl={isParent ? undefined : overview?.student?.photoUrl}
        headerMeta={
          isParent && selectedChild ? (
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
          classLabel={heroClassPill}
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
          isParent={isParent}
          dueFeesLabel={isFeatureEnabled('school_fees') ? formatCompactBdt(totalDueFees, locale) : null}
          onOpenFees={() => onNavigate('fees')}
          attendanceSubtext={todayCheckInText}
          transport={transport}
          onOpenTransport={() => openCampusTab('transport')}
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
          {isFeatureEnabled('school_fees') ? (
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

        {isParent ? (
          <ParentChildrenStrip
            linkedChildren={linkedChildren}
            summaries={childrenSummaryQuery.data}
            activeStudentId={activeStudentId}
            onSelectChild={selectStudent}
          />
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
              {isParent && linkedChildren.length > 1
                ? t('View progress insights for all children')
                : t('Ask questions or view personalized academic insights')}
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
            {visibleQuickAccess.slice(0, isParent ? 4 : 8).map((mod) => {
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
