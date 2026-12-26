import { useTranslation } from 'react-i18next';
import React from 'react';
import {
  Image,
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
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  NotebookPen,
  Timer,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  usePortalHomework,
  usePortalOverview,
  usePortalResults,
} from '@/hooks/use-portal-data';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import { getAppLocale } from '@/i18n';

interface HomeScreenProps {
  onNavigate: (tab: AppRoute) => void;
}

function formatGpa(value: string | number | undefined) {
  if (value === undefined) return '—';
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return '—';
  return new Intl.NumberFormat(getAppLocale(), {
    maximumFractionDigits: 2,
  }).format(parsed);
}

export default function HomeScreen({ onNavigate }: HomeScreenProps) {
  const { t } = useTranslation();
  const { user, selectedStudentId } = useAuthStore();
  const tenant = useTenantStore((s) => s.tenant);
  const { isFeatureEnabled } = useMobileEntitlements();
  const { openDrawer, openModal } = useLayoutStore();

  const {
    data: overview,
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePortalOverview();
  const resultsQuery = usePortalResults();
  const homeworkQuery = usePortalHomework();

  const latestResult = resultsQuery.data?.[0];
  const pendingHomework =
    homeworkQuery.data?.filter((item) => !item.submissions?.[0]).length ?? 0;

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

  const quickAccessItems: Array<{
    label: string;
    route: AppRoute;
    Icon: typeof Award;
    feature?: string | null;
  }> = [
    { label: 'Homework', route: 'homework', Icon: ClipboardList },
    { label: 'Routine', route: 'timetable', Icon: Clock },
    { label: 'Results', route: 'results', Icon: Award },
    { label: 'Attendance', route: 'attendance', Icon: CalendarCheck },
    { label: 'Quizzes', route: 'quizzes', Icon: Timer },
    { label: 'Fees', route: 'fees', Icon: CreditCard, feature: 'finance' },
    { label: 'Materials', route: 'learning', Icon: BookOpen, feature: 'academics_learning' },
    { label: 'Leaves', route: 'leaves', Icon: NotebookPen },
    { label: 'Campus', route: 'campus', Icon: Bus },
  ];
  const visibleQuickAccess = quickAccessItems.filter((item) =>
    isFeatureEnabled(item.feature),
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

  const refetchAll = async () => {
    await Promise.all([
      refetch(),
      resultsQuery.refetch(),
      homeworkQuery.refetch(),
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
                className="flex-row items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 dark:bg-white/10"
              >
                <Text className="text-[11px] font-semibold text-navy dark:text-slate-100">
                  {t('Viewing')}: {selectedChild.student.firstName}{' '}
                  {selectedChild.student.lastName}
                </Text>
                <ChevronDown size={13} color={PORTAL_COLORS.primary} />
              </Pressable>
            ) : (
              <View className="flex-row items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 dark:bg-white/10">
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
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetchAll()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <View className="overflow-hidden rounded-3xl border border-primary/15 bg-primary-soft dark:border-white/10 dark:bg-navy-card">
          <View className="flex-row items-center">
            <View className="flex-1 gap-1.5 px-4 py-4">
              <Text className="text-[9.5px] font-bold uppercase tracking-widest text-primary-text dark:text-primary">
                {user?.type === 'PARENT' ? t('Parent dashboard') : t('Student dashboard')}
              </Text>
              <Text className="text-xl font-extrabold tracking-tight text-navy dark:text-slate-100">
                {user?.type === 'PARENT' ? t('Stay Connected') : t('Ready to Learn?')}
              </Text>
              <Text className="text-[11px] leading-5 text-navy-muted dark:text-slate-400">
                {user?.type === 'PARENT'
                  ? t("Monitor your child's attendance, homework, results, leave requests, and fees in one place.")
                  : t('Track attendance, homework, exam results, and fee invoices in one place.')}
              </Text>
              <View className="mt-1.5 flex-row gap-2">
                <Pressable
                  onPress={() => onNavigate('timetable')}
                  className="rounded-xl bg-primary px-3.5 py-2 active:opacity-85"
                >
                  <Text className="text-[11px] font-bold text-white">
                    {t('View Schedule')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => onNavigate('academic')}
                  className="rounded-xl border border-primary/25 bg-white/70 px-3.5 py-2 active:opacity-80 dark:border-white/10 dark:bg-white/5"
                >
                  <Text className="text-[11px] font-bold text-primary">
                    {t('Academics')}
                  </Text>
                </Pressable>
              </View>
            </View>
            <View className="h-[172px] w-[112px] overflow-hidden rounded-l-3xl">
              <Image
                source={require('../../../../assets/images/school-village-hero-tinted.png')}
                resizeMode="cover"
                className="h-full w-full"
                accessibilityLabel={t('Students walking to school')}
              />
            </View>
          </View>
        </View>

        <View className="flex-row gap-2">
          <MetricTile
            compact
            label="Attendance"
            value={totalDays ? `${attendancePct}%` : '—'}
            hint={`${presentDays}/${totalDays} days`}
            Icon={CalendarCheck}
            tone="success"
          />
          <MetricTile
            compact
            label="Latest GPA"
            value={formatGpa(latestResult?.gpa)}
            hint={latestResult?.letterGrade ?? 'No result yet'}
            Icon={Award}
            tone="info"
          />
          <MetricTile
            compact
            label="Open invoices"
            value={overview ? String(overview.openInvoiceCount) : '—'}
            hint={`${pendingHomework} homework due`}
            Icon={CreditCard}
            tone={overview?.openInvoiceCount ? 'danger' : 'primary'}
          />
        </View>

        <View className="gap-2.5">
          <SectionHeading
            title="Quick Access"
            actionLabel="See all"
            onAction={() => onNavigate('academic')}
          />
          <View className="flex-row flex-wrap justify-between gap-y-2.5">
            {visibleQuickAccess.map(({ label, route, Icon }) => (
              <Pressable
                key={route}
                onPress={() => onNavigate(route)}
                accessibilityRole="button"
                accessibilityLabel={t(label)}
                className="w-[31.5%] items-center gap-1.5 rounded-3xl border border-canvas-border bg-canvas-card py-3 shadow-sm shadow-black/5 active:opacity-80 dark:border-white/10 dark:bg-navy-card"
              >
                <View className="h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                  <Icon size={19} color={PORTAL_COLORS.primary} />
                </View>
                <Text
                  numberOfLines={1}
                  className="text-[10.5px] font-semibold text-navy dark:text-slate-200"
                >
                  {t(label)}
                </Text>
              </Pressable>
            ))}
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
            {latestResult ? (
              <Pressable
                onPress={() => onNavigate('results')}
                accessibilityRole="button"
                accessibilityLabel={t('Open exam results')}
              >
                <AppCard className="flex-row items-center gap-3 py-3.5">
                  <View className="h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/10">
                    <Award size={20} color={PORTAL_COLORS.emerald} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[9.5px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                      {t('Latest result')}
                    </Text>
                    <Text
                      numberOfLines={1}
                      className="mt-0.5 text-sm font-bold text-navy dark:text-slate-100"
                    >
                      {latestResult.examination.name}
                    </Text>
                    <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                      {latestResult.schoolClass.name} · {t('GPA')}{' '}
                      {formatGpa(latestResult.gpa)} · {Number(latestResult.percentage)}%
                    </Text>
                  </View>
                  <StatusBadge
                    label={latestResult.letterGrade}
                    tone={latestResult.passed ? 'success' : 'danger'}
                  />
                  <ChevronRight size={16} color={PORTAL_COLORS.navyMuted} />
                </AppCard>
              </Pressable>
            ) : null}

            {isFeatureEnabled('notices') ? (
              <View className="gap-2.5">
                <SectionHeading
                  title="Latest Notices"
                  actionLabel="See all"
                  onAction={() => onNavigate('notices')}
                />
                {overview?.latestNotices.length ? (
                  overview.latestNotices.slice(0, 3).map((notice) => (
                    <Pressable
                      key={notice.id}
                      onPress={() =>
                        openModal({
                          modalType: 'notice-detail',
                          modalData: {
                            ...notice,
                            content: notice.content ?? notice.title,
                          },
                        })
                      }
                    >
                      <AppCard className="flex-row items-center gap-3 py-3">
                        <View className="h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                          <ClipboardList size={18} color={PORTAL_COLORS.primary} />
                        </View>
                        <View className="flex-1 gap-1">
                          <Text
                            numberOfLines={1}
                            className="text-sm font-semibold text-navy dark:text-slate-100"
                          >
                            {notice.title}
                          </Text>
                          <View className="flex-row items-center gap-2">
                            <StatusBadge
                              label={notice.type}
                              tone={notice.type === 'EVENT' ? 'info' : 'neutral'}
                            />
                            {notice.publishedAt ? (
                              <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                                {new Date(notice.publishedAt).toLocaleDateString(
                                  getAppLocale(),
                                  { day: 'numeric', month: 'short' },
                                )}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                        <ChevronRight size={15} color={PORTAL_COLORS.navyMuted} />
                      </AppCard>
                    </Pressable>
                  ))
                ) : (
                  <EmptyState emptyText="No published notices yet." />
                )}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
