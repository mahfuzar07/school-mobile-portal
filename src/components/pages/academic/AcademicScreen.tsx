import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Award, CalendarDays } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  usePortalExaminations,
  usePortalHomework,
  usePortalQuizzes,
  usePortalResults,
  usePortalTimetable,
} from '@/hooks/use-portal-data';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { getAppLocale } from '@/i18n';
import { formatGpa, getNextTodaySlot } from '@/lib/formatters';
import { resolveExaminationStatus } from '@/lib/notification-helpers';
import { getDayEnumFromDate } from '@/lib/teacher-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { HomeSpotlightCard } from '@/components/pages/home/HomeSpotlightCard';
import { AcademicBentoGrid } from './AcademicBentoGrid';

export default function AcademicScreen({
  onNavigate,
}: {
  onNavigate: (route: AppRoute) => void;
}) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const { isFeatureEnabled } = useMobileEntitlements();

  const userType = useAuthStore((s) => s.user?.type);
  const resultsQuery = usePortalResults();
  const examinationsQuery = usePortalExaminations();
  const homeworkQuery = usePortalHomework();
  const quizzesQuery = usePortalQuizzes();
  const timetableQuery = usePortalTimetable();

  const results = useMemo(() => resultsQuery.data ?? [], [resultsQuery.data]);
  const examinations = useMemo(
    () => examinationsQuery.data ?? [],
    [examinationsQuery.data],
  );
  const upcomingExamsCount = useMemo(
    () =>
      examinations.filter((exam) => {
        const s = resolveExaminationStatus(exam);
        return s === 'UPCOMING' || s === 'ONGOING';
      }).length,
    [examinations],
  );
  const homework = useMemo(() => homeworkQuery.data ?? [], [homeworkQuery.data]);
  const quizzes = useMemo(() => quizzesQuery.data ?? [], [quizzesQuery.data]);
  const timetable = useMemo(() => timetableQuery.data ?? [], [timetableQuery.data]);

  const todayDay = getDayEnumFromDate(new Date());
  const todayClassesCount = useMemo(
    () => timetable.filter((slot) => slot.dayOfWeek === todayDay).length,
    [timetable, todayDay],
  );
  const nextClass = useMemo(() => getNextTodaySlot(timetable), [timetable]);
  const pendingHomeworkList = useMemo(
    () => homework.filter((item) => !item.submissions?.[0]),
    [homework],
  );
  const homeworkPending = pendingHomeworkList.length;
  const homeworkDonePct = homework.length
    ? Math.round(((homework.length - homeworkPending) / homework.length) * 100)
    : 0;
  const quizzesOpen = useMemo(
    () => quizzes.filter((quiz) => !quiz.attempts?.[0]?.submittedAt).length,
    [quizzes],
  );
  const latestResult = results[0];

  const isLoading =
    resultsQuery.isLoading ||
    homeworkQuery.isLoading ||
    quizzesQuery.isLoading;
  const isFetching =
    resultsQuery.isFetching ||
    homeworkQuery.isFetching ||
    quizzesQuery.isFetching ||
    timetableQuery.isFetching;
  const error =
    resultsQuery.error ??
    homeworkQuery.error ??
    quizzesQuery.error;

  const refetchAll = async () => {
    await Promise.all([
      resultsQuery.refetch(),
      examinationsQuery.refetch(),
      homeworkQuery.refetch(),
      quizzesQuery.refetch(),
      timetableQuery.refetch(),
    ]);
  };

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Academic"
        subtitle="Progress, results & routine"
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 18 }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetchAll()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {isLoading || (error && !results.length && !homework.length) ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetchAll()}
          />
        ) : (
          <>
            <HomeSpotlightCard
              isParent={userType === 'PARENT'}
              nextClass={nextClass}
              nextHomework={pendingHomeworkList[0] ?? null}
              secondaryLabel="Attendance"
              onViewSchedule={() => onNavigate('timetable')}
              onOpenAcademic={() => onNavigate('attendance')}
              onOpenHomework={() => onNavigate('homework')}
            />

            <AcademicBentoGrid
              homeworkTotal={homework.length}
              homeworkPending={homeworkPending}
              homeworkDonePct={homeworkDonePct}
              latestGpa={formatGpa(latestResult?.gpa, locale)}
              latestGrade={latestResult?.letterGrade ?? null}
              upcomingExamsCount={upcomingExamsCount}
              quizzesOpen={quizzesOpen}
              todayClassesCount={todayClassesCount}
              materialsEnabled={isFeatureEnabled('academics_learning')}
              onNavigate={onNavigate}
            />

            <Pressable
              onPress={() => onNavigate('ptm')}
              accessibilityRole="button"
              className="active:opacity-85"
            >
              <AppCard className="flex-row items-center gap-3.5">
                <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                  <CalendarDays size={20} color={PORTAL_COLORS.primary} />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {t('PTM Meetings')}
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                    {t('Book parent-teacher meeting slots')}
                  </Text>
                </View>
              </AppCard>
            </Pressable>

            {latestResult ? (
              <View className="gap-2.5">
                <SectionHeading
                  title="Latest Result"
                  actionLabel="See all"
                  onAction={() => onNavigate('results')}
                />
                <Pressable
                  onPress={() => onNavigate('results')}
                  accessibilityRole="button"
                  accessibilityLabel={t('Open exam results')}
                  className="active:opacity-85"
                >
                  <AppCard className="flex-row items-center gap-3.5">
                    <View className="h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12">
                      <Award size={22} color={PORTAL_COLORS.emerald} />
                    </View>
                    <View className="flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-bold text-navy dark:text-slate-100"
                      >
                        {latestResult.examination.name}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                        {latestResult.schoolClass.name} ·{' '}
                        {Number(latestResult.totalMarksObtained)}/
                        {Number(latestResult.totalMaxMarks)} ({Number(latestResult.percentage)}%)
                      </Text>
                    </View>
                    <StatusBadge
                      label={`${latestResult.letterGrade} · ${formatGpa(latestResult.gpa, locale)}`}
                      tone={latestResult.passed ? 'success' : 'danger'}
                    />
                  </AppCard>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
