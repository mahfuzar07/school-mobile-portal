import { useTranslation } from 'react-i18next';
import React from 'react';
import { Image, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import {
  Award,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  CreditCard,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { MobileTabKey } from '@/components/navigation/BottomTabBar';
import { useAppData } from '@/hooks/use-appdata';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalOverview } from '@/types/portal';
import { getAppLocale } from '@/i18n';

interface HomeScreenProps {
  onNavigate: (tab: MobileTabKey) => void;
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
  } = useAppData<PortalOverview, 'single'>({
    key: ['portal-overview', selectedStudentId],
    api: apiEndpoint.portal.overview,
    queryParams: selectedStudentId ? { studentId: selectedStudentId } : undefined,
    responseType: 'single',
  });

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

  const quickAccessItems = [
    { label: 'Homework', tab: 'academic' as const, Icon: BookOpen, feature: null },
    { label: 'Schedule', tab: 'calendar' as const, Icon: CalendarCheck, feature: 'school_calendar' },
    { label: 'Result', tab: 'academic' as const, Icon: Award, feature: null },
    { label: 'Fees', tab: 'fees' as const, Icon: CreditCard, feature: 'finance' },
  ].filter((item) => isFeatureEnabled(item.feature));

  const totalDays =
    overview?.attendanceSummary.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const presentDays =
    overview?.attendanceSummary
      .filter((item) => item.status === 'PRESENT' || item.status === 'LATE')
      .reduce((sum, item) => sum + item.count, 0) ?? 0;
  const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : 0;

  const linkedChildren = user?.parentProfile?.students ?? [];
  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={t('Hello, {{name}}', { name: studentName })}
        subtitle={headerSubtitle}
        avatarName={studentName}
        avatarUrl={overview?.student?.photoUrl}
        rightSlot={
          user?.type === 'PARENT' && linkedChildren.length > 1 ? (
            <Pressable
              onPress={() => openDrawer({ drawerType: 'child-switcher' })}
              className="flex-row items-center gap-1 rounded-full border border-canvas-border bg-white px-3 py-2 dark:border-white/10 dark:bg-navy-dark"
            >
              <Text className="text-xs font-semibold text-navy dark:text-slate-100">
                {t("Switch")}</Text>
              <ChevronDown size={14} color={PORTAL_COLORS.primary} />
            </Pressable>
          ) : null
        }
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 24, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <View className="-mx-5 overflow-hidden bg-primary-soft px-5 py-4 dark:bg-navy-card">
          <View className="min-h-[148px] flex-row items-center justify-between">
            <View className="z-10 flex-1 pr-1">
              <Text className="text-lg font-bold text-navy dark:text-slate-100">
                {t("Ready to Learn?")}</Text>
              <Text className="mt-1 text-xs leading-5 text-navy-muted dark:text-slate-400">
                {t("Track attendance, homework, exam results, and fee invoices in one place.")}</Text>
              <Pressable
                onPress={() => onNavigate('calendar')}
                className="mt-3 self-start rounded-xl bg-primary px-4 py-2"
              >
                <Text className="text-xs font-semibold text-white">{t("View Schedule")}</Text>
              </Pressable>
            </View>
            <View className="-mr-3 h-[148px] w-[132px] overflow-hidden rounded-2xl">
              <Image
                source={require('../../../../assets/images/school-village-hero-tinted.png')}
                resizeMode="cover"
                className="h-full w-full"
                accessibilityLabel={t('Students walking to school')}
              />
            </View>
          </View>
        </View>

        <View className="gap-2.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold text-navy dark:text-slate-100">{t("Quick Access")}</Text>
            <Pressable onPress={() => onNavigate('academic')}><Text className="text-xs font-semibold text-primary">{t("See all")}</Text></Pressable>
          </View>
          <View className="flex-row gap-2.5">
            {quickAccessItems.map(({ label, tab, Icon }) => (
              <Pressable
                key={label}
                onPress={() => onNavigate(tab)}
                className="flex-1 items-center rounded-2xl border border-canvas-border bg-white py-3.5 dark:border-white/10 dark:bg-navy-card"
              >
                <View className="mb-1.5 h-9 w-9 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
                  <Icon size={18} color={PORTAL_COLORS.primary} />
                </View>
                <Text className="text-[11px] font-semibold text-navy dark:text-slate-200">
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
            onRetry={() => void refetch()}
          />
        ) : (
          <>
            <AppCard className="gap-3.5">
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-bold text-navy dark:text-slate-100">
                  {t("Academic Overview")}</Text>
              </View>
              <ProgressBar
                label="Attendance Rate"
                valueText={`${presentDays}/${totalDays} days (${attendancePct}%)`}
                percent={attendancePct}
                barClassName="bg-primary"
              />
            </AppCard>

            {isFeatureEnabled('notices') ? (
              <View className="gap-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {t("Latest Notices")}</Text>
                  <Pressable onPress={() => onNavigate('notices')}>
                    <Text className="text-xs font-semibold text-primary">{t("See all")}</Text>
                  </Pressable>
                </View>

                {overview?.latestNotices.length ? (
                overview.latestNotices.map((notice) => (
                  <Pressable
                    key={notice.id}
                    onPress={() =>
                      openModal({
                        modalType: 'notice-detail',
                        modalData: { ...notice, content: notice.content ?? notice.title },
                      })
                    }
                  >
                    <AppCard className="gap-1.5">
                      <View className="flex-row items-center justify-between">
                        <StatusBadge
                          label={notice.type}
                          tone={notice.type === 'EVENT' ? 'info' : 'neutral'}
                        />
                        {notice.publishedAt ? (
                          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                            {new Date(notice.publishedAt).toLocaleDateString(getAppLocale())}
                          </Text>
                        ) : null}
                      </View>
                      <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                        {notice.title}
                      </Text>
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
