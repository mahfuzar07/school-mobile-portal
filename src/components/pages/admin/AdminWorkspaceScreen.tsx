import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import {
  Check,
  CreditCard,
  Fingerprint,
  GraduationCap,
  Megaphone,
  Send,
  Users,
  X,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { GradientCard } from '@/components/ui/GradientCard';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { formatAppNumber } from '@/i18n';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatMoneyBdt, formatShortDate } from '@/lib/formatters';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useTenantStore } from '@/stores/useTenantStore';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import type {
  BiometricHealthSummary,
  ExecutiveReportResponse,
  TeacherLeaveItem,
} from '@/types/portal';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';

const AUDIENCES = ['ALL', 'STUDENTS', 'PARENTS', 'TEACHERS'] as const;

export default function AdminWorkspaceScreen({
  onNavigate,
}: {
  onNavigate?: (route: AppRoute) => void;
}) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const tenant = useTenantStore((s) => s.tenant);
  const showToast = useLayoutStore((s) => s.showToast);
  const money = (v: number) => formatMoneyBdt(v, formatAppNumber);
  const locale = getAppLocale();

  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeContent, setNoticeContent] = useState('');
  const [audience, setAudience] = useState<(typeof AUDIENCES)[number]>('ALL');
  const [publishing, setPublishing] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const execQuery = useAppData<ExecutiveReportResponse, 'single'>({
    key: ['admin-executive-report'],
    api: apiEndpoint.staffOps.executiveReport,
    responseType: 'single',
  });

  const biometricQuery = useAppData<BiometricHealthSummary, 'single'>({
    key: ['admin-biometric-health'],
    api: apiEndpoint.staffOps.biometricHealth,
    responseType: 'single',
  });

  const leavesQuery = useAppData<TeacherLeaveItem, 'array'>({
    key: ['admin-pending-leaves'],
    api: apiEndpoint.staffOps.leaves,
    queryParams: { status: 'PENDING' },
    responseType: 'array',
  });

  const adminName =
    `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() ||
    t('Principal / Admin');

  const exec = execQuery.data;
  const bio = biometricQuery.data;
  const pendingLeaves = leavesQuery.data ?? [];

  async function refetchAll() {
    await Promise.all([
      execQuery.refetch(),
      biometricQuery.refetch(),
      leavesQuery.refetch(),
    ]);
  }

  async function reviewLeave(id: string, status: 'APPROVED' | 'REJECTED') {
    setReviewingId(id);
    try {
      await apiRequest(apiEndpoint.staffOps.reviewLeave(id), {
        method: 'POST',
        body: JSON.stringify({
          status,
          ...(status === 'REJECTED' ? { reviewNote: 'Reviewed by admin via mobile.' } : {}),
        }),
      });
      showToast({
        message: status === 'APPROVED' ? t('Leave approved.') : t('Leave rejected.'),
        type: 'success',
      });
      await leavesQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Unable to review leave.'),
        type: 'error',
      });
    } finally {
      setReviewingId(null);
    }
  }

  async function broadcastNotice() {
    if (noticeTitle.trim().length < 3 || noticeContent.trim().length < 5) {
      showToast({ message: t('Enter a title and message first.'), type: 'error' });
      return;
    }
    setPublishing(true);
    try {
      const created = await apiRequest<{ id: string }>(
        apiEndpoint.staffOps.notices,
        {
          method: 'POST',
          body: JSON.stringify({
            title: noticeTitle.trim(),
            content: noticeContent.trim(),
            type: 'NOTICE',
            targetAudience: audience,
          }),
        },
      );
      if (created?.id) {
        await apiRequest(apiEndpoint.staffOps.publishNotice(created.id), {
          method: 'POST',
        });
      }
      showToast({ message: t('Notice published & push sent.'), type: 'success' });
      setNoticeTitle('');
      setNoticeContent('');
      setBroadcastOpen(false);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not publish notice.'),
        type: 'error',
      });
    } finally {
      setPublishing(false);
    }
  }

  const isRefreshing =
    (execQuery.isFetching && !execQuery.isLoading) ||
    (leavesQuery.isFetching && !leavesQuery.isLoading);

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={t('Hello, {{name}}', { name: adminName })}
        subtitle={tenant?.name ? `${tenant.name} · ${t('Executive')}` : t('Executive Command Center')}
        avatarName={adminName}
      />

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 15 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refetchAll()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <GradientCard variant="heroNavy" className="p-5">
          <View className="gap-1">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-orange-300">
              {t('School Command Center')}
            </Text>
            <Text className="text-xl font-bold text-white">
              {tenant?.name ?? t('Projuktik School')}
            </Text>
          </View>
          <View className="mt-4 flex-row gap-2.5">
            <View className="flex-1 rounded-2xl border border-white/12 bg-white/10 px-3 py-2.5">
              <Text className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-300">
                {t('Month collected')}
              </Text>
              <Text className="mt-0.5 text-base font-bold text-white">
                {exec ? money(exec.fees.monthCollected) : '—'}
              </Text>
            </View>
            <View className="flex-1 rounded-2xl border border-white/12 bg-white/10 px-3 py-2.5">
              <Text className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-300">
                {t('Outstanding dues')}
              </Text>
              <Text className="mt-0.5 text-base font-bold text-orange-300">
                {exec ? money(exec.fees.outstandingBalance) : '—'}
              </Text>
            </View>
          </View>
          <Pressable
            onPress={() => setBroadcastOpen((o) => !o)}
            accessibilityRole="button"
            className="mt-3.5 flex-row items-center justify-center gap-2 rounded-2xl bg-[#ea580c] py-3 active:opacity-85"
          >
            <Megaphone size={15} color="#ffffff" />
            <Text className="text-xs font-bold text-white">
              {t(broadcastOpen ? 'Close Broadcast' : 'Broadcast Instant Notice')}
            </Text>
          </Pressable>
        </GradientCard>

        {broadcastOpen ? (
          <AppCard className="gap-3">
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {t('Broadcast Notice & Push')}
            </Text>
            <TextInput
              value={noticeTitle}
              onChangeText={setNoticeTitle}
              placeholder={t('Notice headline')}
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <TextInput
              value={noticeContent}
              onChangeText={setNoticeContent}
              placeholder={t('Notice message...')}
              multiline
              className="min-h-20 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <View className="flex-row flex-wrap gap-1.5">
              {AUDIENCES.map((aud) => {
                const active = audience === aud;
                return (
                  <Pressable
                    key={aud}
                    onPress={() => setAudience(aud)}
                    className={`rounded-full border px-3 py-1.5 ${
                      active
                        ? 'border-primary bg-primary'
                        : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                    }`}
                  >
                    <Text
                      className={`text-[11px] font-semibold ${
                        active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                      }`}
                    >
                      {aud}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Pressable
              disabled={publishing}
              onPress={() => void broadcastNotice()}
              className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
            >
              {publishing ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Send size={14} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">{t('Publish & Send Push')}</Text>
                </>
              )}
            </Pressable>
          </AppCard>
        ) : null}

        {execQuery.isLoading ? (
          <EmptyState loading />
        ) : exec ? (
          <View className="flex-row flex-wrap justify-between gap-y-2.5">
            <View className="w-[48.5%]">
              <MetricTile compact label="Students" value={String(exec.activeStudents)} Icon={GraduationCap} tone="primary" />
            </View>
            <View className="w-[48.5%]">
              <MetricTile compact label="Teachers" value={String(exec.activeTeachers)} Icon={Users} tone="info" />
            </View>
            <View className="w-[48.5%]">
              <MetricTile compact label="Open Invoices" value={String(exec.fees.openInvoiceCount)} Icon={CreditCard} tone="warning" />
            </View>
            <View className="w-[48.5%]">
              <MetricTile compact label="Pending Admissions" value={String(exec.admissions.pending)} Icon={GraduationCap} tone="success" />
            </View>
          </View>
        ) : null}

        {bio ? (
          <AppCard className="flex-row items-center justify-between gap-3 py-3.5">
            <View className="flex-row items-center gap-3">
              <View className="h-10 w-10 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
                <Fingerprint size={19} color={PORTAL_COLORS.primary} />
              </View>
              <View>
                <Text className="text-xs font-bold text-navy dark:text-slate-100">
                  {t('Biometric Devices')}
                </Text>
                <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                  {t('Online')}: {bio.online ?? 0} · {t('Offline')}: {bio.offline ?? 0} · {t('Total')}: {bio.total ?? 0}
                </Text>
              </View>
            </View>
            <StatusBadge
              label={(bio.offline ?? 0) > 0 ? 'Attention' : 'Healthy'}
              tone={(bio.offline ?? 0) > 0 ? 'warning' : 'success'}
            />
          </AppCard>
        ) : null}

        <View className="gap-2.5">
          <SectionHeading
            title="Pending Leave Approvals"
            actionLabel={onNavigate ? 'View all' : undefined}
            onAction={onNavigate ? () => onNavigate('teacher-leaves') : undefined}
          />
          {pendingLeaves.length ? (
            pendingLeaves.slice(0, 5).map((leave) => {
              const name = leave.student
                ? `${leave.student.firstName} ${leave.student.lastName}`.trim()
                : leave.employee
                  ? `${leave.employee.firstName} ${leave.employee.lastName ?? ''}`.trim()
                  : leave.subjectType;
              const busy = reviewingId === leave.id;
              return (
                <AppCard key={leave.id} className="gap-2.5 py-3">
                  <View className="flex-row items-start justify-between gap-2">
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-navy dark:text-slate-100">
                        {name}
                      </Text>
                      <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                        {leave.category} · {formatShortDate(leave.startsOn, locale)} – {formatShortDate(leave.endsOn, locale)}
                      </Text>
                      <Text numberOfLines={2} className="mt-1 text-xs text-navy-muted dark:text-slate-300">
                        {leave.reason}
                      </Text>
                    </View>
                    <StatusBadge label={leave.subjectType} tone="info" />
                  </View>
                  <View className="flex-row gap-2">
                    <Pressable
                      disabled={busy}
                      onPress={() => void reviewLeave(leave.id, 'APPROVED')}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2"
                    >
                      <Check size={14} color="#ffffff" />
                      <Text className="text-xs font-bold text-white">{t('Approve')}</Text>
                    </Pressable>
                    <Pressable
                      disabled={busy}
                      onPress={() => void reviewLeave(leave.id, 'REJECTED')}
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2"
                    >
                      <X size={14} color="#ffffff" />
                      <Text className="text-xs font-bold text-white">{t('Reject')}</Text>
                    </Pressable>
                  </View>
                </AppCard>
              );
            })
          ) : (
            <EmptyState emptyText="No pending leave requests." />
          )}
        </View>
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
