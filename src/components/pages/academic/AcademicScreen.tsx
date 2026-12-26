import { useTranslation } from 'react-i18next';
import React, { useMemo } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  Award,
  BookOpen,
  Bus,
  CalendarCheck,
  ChevronRight,
  ClipboardList,
  Clock,
  FileText,
  NotebookPen,
  Timer,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  usePortalAttendance,
  usePortalHomework,
  usePortalQuizzes,
  usePortalResults,
} from '@/hooks/use-portal-data';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { attendanceBreakdown } from '@/lib/portal-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import { getAppLocale } from '@/i18n';

const MODULES: Array<{
  route: AppRoute;
  label: string;
  subtitle: string;
  Icon: typeof Award;
  feature?: string | null;
}> = [
  { route: 'attendance', label: 'Attendance', subtitle: 'Daily record & punctuality', Icon: CalendarCheck },
  { route: 'timetable', label: 'Class Routine', subtitle: 'Weekly class timetable', Icon: Clock },
  { route: 'results', label: 'Exam Results', subtitle: 'Published grades & GPA', Icon: Award },
  { route: 'homework', label: 'Homework', subtitle: 'Assignments & feedback', Icon: ClipboardList },
  { route: 'quizzes', label: 'Quizzes', subtitle: 'Practice & instant scores', Icon: Timer },
  { route: 'learning', label: 'Study Materials', subtitle: 'Syllabus & class notes', Icon: BookOpen, feature: 'academics_learning' },
  { route: 'leaves', label: 'Leave Requests', subtitle: 'Apply & track leave status', Icon: NotebookPen },
  { route: 'campus', label: 'Campus Services', subtitle: 'Library, bus & hostel info', Icon: Bus },
  { route: 'certificates', label: 'Certificates', subtitle: 'Admit cards & certificates', Icon: FileText },
];

function formatGpa(value: string | number | undefined) {
  if (value === undefined) return '—';
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return '—';
  return new Intl.NumberFormat(getAppLocale(), {
    maximumFractionDigits: 2,
  }).format(parsed);
}

export default function AcademicScreen({
  onNavigate,
}: {
  onNavigate: (route: AppRoute) => void;
}) {
  const { t } = useTranslation();
  const { isFeatureEnabled } = useMobileEntitlements();
  const visibleModules = useMemo(
    () => MODULES.filter((item) => isFeatureEnabled(item.feature)),
    [isFeatureEnabled],
  );
  const resultsQuery = usePortalResults();
  const homeworkQuery = usePortalHomework();
  const attendanceQuery = usePortalAttendance();
  const quizzesQuery = usePortalQuizzes();

  const results = resultsQuery.data ?? [];
  const homework = homeworkQuery.data ?? [];
  const attendance = attendanceQuery.data ?? [];
  const quizzes = quizzesQuery.data ?? [];

  const attendanceSummary = useMemo(
    () => attendanceBreakdown(attendance),
    [attendance],
  );
  const pendingHomework = useMemo(
    () => homework.filter((item) => !item.submissions?.[0]),
    [homework],
  );
  const pendingQuizzes = useMemo(
    () => quizzes.filter((quiz) => !quiz.attempts?.[0]?.submittedAt),
    [quizzes],
  );
  const latestResult = results[0];

  const isLoading =
    resultsQuery.isLoading ||
    homeworkQuery.isLoading ||
    attendanceQuery.isLoading ||
    quizzesQuery.isLoading;
  const isFetching =
    resultsQuery.isFetching ||
    homeworkQuery.isFetching ||
    attendanceQuery.isFetching ||
    quizzesQuery.isFetching;
  const error =
    resultsQuery.error ??
    homeworkQuery.error ??
    attendanceQuery.error ??
    quizzesQuery.error;

  const refetchAll = async () => {
    await Promise.all([
      resultsQuery.refetch(),
      homeworkQuery.refetch(),
      attendanceQuery.refetch(),
      quizzesQuery.refetch(),
    ]);
  };

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Academic"
        subtitle="Your learning hub — progress, results & routine"
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 26, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetchAll()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {isLoading || (error && !results.length && !homework.length && !attendance.length) ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetchAll()}
          />
        ) : (
          <>
            <AppCard className="gap-3.5">
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1">
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                    {t('Attendance progress')}
                  </Text>
                  <Text className="mt-1 text-2xl font-extrabold tracking-tight text-navy dark:text-slate-100">
                    {attendanceSummary.percentage}%
                  </Text>
                </View>
                <View className="rounded-2xl bg-primary-soft px-3 py-2 dark:bg-primary/10">
                  <Text className="text-[11px] font-semibold text-primary-text dark:text-primary">
                    {attendanceSummary.attended}/{attendanceSummary.total} {t('days')}
                  </Text>
                </View>
              </View>
              <ProgressBar
                label="Attendance rate"
                valueText={`${attendanceSummary.percentage}%`}
                percent={attendanceSummary.percentage}
              />
            </AppCard>

            <View className="flex-row flex-wrap justify-between gap-y-2.5">
              <View className="w-[48.5%]">
                <MetricTile
                  label="Latest GPA"
                  value={formatGpa(latestResult?.gpa)}
                  hint={latestResult?.examination.name ?? 'No exam yet'}
                  Icon={Award}
                  tone="success"
                />
              </View>
              <View className="w-[48.5%]">
                <MetricTile
                  label="Attendance"
                  value={`${attendanceSummary.percentage}%`}
                  hint={`${attendanceSummary.present} present`}
                  Icon={CalendarCheck}
                  tone="info"
                />
              </View>
              <View className="w-[48.5%]">
                <MetricTile
                  label="Pending homework"
                  value={String(pendingHomework.length)}
                  hint={`of ${homework.length} assigned`}
                  Icon={ClipboardList}
                  tone="warning"
                />
              </View>
              <View className="w-[48.5%]">
                <MetricTile
                  label="Quizzes to try"
                  value={String(pendingQuizzes.length)}
                  hint={`of ${quizzes.length} available`}
                  Icon={Timer}
                  tone="primary"
                />
              </View>
            </View>

            <View className="gap-2.5">
              <SectionHeading
                title="Academics"
                subtitle="Jump straight into your school work"
              />
              <View className="flex-row flex-wrap justify-between gap-y-2.5">
                {visibleModules.map(({ route, label, subtitle, Icon }) => (
                  <Pressable
                    key={route}
                    onPress={() => onNavigate(route)}
                    accessibilityRole="button"
                    accessibilityLabel={t(label)}
                    className="w-[48.5%] active:opacity-80"
                  >
                    <View className="h-full gap-2 rounded-3xl border border-canvas-border bg-canvas-card p-3.5 shadow-sm shadow-black/5 dark:border-white/10 dark:bg-navy-card">
                      <View className="flex-row items-center justify-between">
                        <View className="h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                          <Icon size={19} color={PORTAL_COLORS.primary} />
                        </View>
                        <ChevronRight size={16} color={PORTAL_COLORS.navyMuted} />
                      </View>
                      <Text className="text-[13px] font-bold text-navy dark:text-slate-100">
                        {t(label)}
                      </Text>
                      <Text className="text-[10.5px] leading-4 text-navy-muted dark:text-slate-400">
                        {t(subtitle)}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>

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
                >
                  <AppCard className="gap-2.5">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        numberOfLines={1}
                        className="flex-1 text-sm font-bold text-navy dark:text-slate-100"
                      >
                        {latestResult.examination.name}
                      </Text>
                      <StatusBadge
                        label={`${latestResult.letterGrade} · ${t('GPA')} ${formatGpa(latestResult.gpa)}`}
                        tone={latestResult.passed ? 'success' : 'danger'}
                      />
                    </View>
                    <Text className="text-xs text-navy-muted dark:text-slate-400">
                      {latestResult.schoolClass.name} · {t('Marks')}{' '}
                      {Number(latestResult.totalMarksObtained)}/
                      {Number(latestResult.totalMaxMarks)} ({Number(latestResult.percentage)}%)
                    </Text>
                    <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                      {t('Published')}{' '}
                      {new Date(latestResult.publishedAt).toLocaleDateString(
                        getAppLocale(),
                        { day: 'numeric', month: 'short', year: 'numeric' },
                      )}
                    </Text>
                  </AppCard>
                </Pressable>
              </View>
            ) : null}

            {pendingHomework.length ? (
              <View className="gap-2.5">
                <SectionHeading
                  title="Pending Homework"
                  actionLabel="See all"
                  onAction={() => onNavigate('homework')}
                />
                {pendingHomework.slice(0, 2).map((hw) => (
                  <Pressable
                    key={hw.id}
                    onPress={() => onNavigate('homework')}
                    accessibilityRole="button"
                    accessibilityLabel={`${hw.title} · ${t('Open homework')}`}
                  >
                    <AppCard className="flex-row items-center gap-3 py-3">
                      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/10">
                        <ClipboardList size={18} color={PORTAL_COLORS.amber} />
                      </View>
                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-sm font-semibold text-navy dark:text-slate-100"
                        >
                          {hw.title}
                        </Text>
                        <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                          {hw.schoolSubject.name} · {t('Due')}{' '}
                          {new Date(hw.dueDate).toLocaleDateString(getAppLocale(), {
                            day: 'numeric',
                            month: 'short',
                          })}
                        </Text>
                      </View>
                      <ChevronRight size={16} color={PORTAL_COLORS.navyMuted} />
                    </AppCard>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
