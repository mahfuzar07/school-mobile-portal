import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  View,
} from 'react-native';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  MessageSquare,
  Send,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePortalHomework } from '@/hooks/use-portal-data';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalHomeworkItem } from '@/types/portal';
import { getAppLocale } from '@/i18n';

const FILTERS = ['ALL', 'PENDING', 'SUBMITTED'] as const;
type HomeworkFilter = (typeof FILTERS)[number];

function isSubmitted(item: PortalHomeworkItem) {
  return Boolean(item.submissions?.[0]);
}

export default function HomeworkScreen() {
  const { t } = useTranslation();
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);
  const { data: homework = [], isLoading, isFetching, error, refetch } =
    usePortalHomework();
  const [filter, setFilter] = useState<HomeworkFilter>('ALL');
  const [answerMap, setAnswerMap] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const submittedCount = useMemo(
    () => homework.filter(isSubmitted).length,
    [homework],
  );
  const pendingCount = homework.length - submittedCount;
  const completionPct = homework.length
    ? Math.round((submittedCount / homework.length) * 100)
    : 0;

  const filtered = useMemo(() => {
    if (filter === 'SUBMITTED') return homework.filter(isSubmitted);
    if (filter === 'PENDING') return homework.filter((item) => !isSubmitted(item));
    return homework;
  }, [homework, filter]);

  async function submitHw(assignmentId: string) {
    const text = (answerMap[assignmentId] ?? '').trim();
    if (!text || submittingId) return;
    setSubmittingId(assignmentId);
    try {
      const qs = selectedStudentId
        ? `?studentId=${encodeURIComponent(selectedStudentId)}`
        : '';
      await apiRequest(
        `${apiEndpoint.portal.submitHomework(assignmentId)}${qs}`,
        {
          method: 'POST',
          body: JSON.stringify({ submissionText: text }),
        },
      );
      showToast({ message: t('Homework submitted.'), type: 'success' });
      setAnswerMap((prev) => ({ ...prev, [assignmentId]: '' }));
      await refetch();
    } catch (err) {
      showToast({
        message:
          err instanceof Error ? err.message : t('Unable to submit homework.'),
        type: 'error',
      });
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Homework"
        subtitle="Assignments, submissions & teacher feedback"
        onBackPress={() => goBack(userType)}
      />

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 26, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        ) : homework.length ? (
          <>
            <AppCard className="gap-3.5">
              <View className="flex-row items-center justify-between">
                <View className="flex-1">
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                    {t('Homework completion')}
                  </Text>
                  <Text className="mt-1 text-2xl font-bold tracking-tight text-navy dark:text-slate-100">
                    {submittedCount}/{homework.length}
                  </Text>
                </View>
                <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                  <ClipboardList size={22} color={PORTAL_COLORS.primary} />
                </View>
              </View>
              <ProgressBar
                label="Submitted assignments"
                valueText={`${completionPct}%`}
                percent={completionPct}
              />
              <View className="flex-row gap-2">
                <MetricTile
                  compact
                  label="Assigned"
                  value={String(homework.length)}
                  tone="info"
                />
                <MetricTile
                  compact
                  label="Submitted"
                  value={String(submittedCount)}
                  tone="success"
                />
                <MetricTile
                  compact
                  label="Pending"
                  value={String(pendingCount)}
                  tone="warning"
                />
              </View>
            </AppCard>

            <View className="flex-row gap-2">
              {FILTERS.map((key) => {
                const active = filter === key;
                const label =
                  key === 'ALL'
                    ? t('All')
                    : key === 'PENDING'
                      ? t('Pending')
                      : t('Submitted');
                const count =
                  key === 'ALL'
                    ? homework.length
                    : key === 'PENDING'
                      ? pendingCount
                      : submittedCount;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setFilter(key)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-full border py-2 ${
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
                      {label}
                    </Text>
                    <Text
                      className={`text-[10px] font-bold ${
                        active ? 'text-white/80' : 'text-primary'
                      }`}
                    >
                      {count}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {filtered.length ? (
              filtered.map((hw) => {
                const submission = hw.submissions?.[0];
                const dueDate = new Date(hw.dueDate);
                const overdue =
                  !submission &&
                  !Number.isNaN(dueDate.getTime()) &&
                  dueDate.getTime() < Date.now();
                const answer = answerMap[hw.id] ?? '';
                const canSubmit = Boolean(answer.trim()) && submittingId !== hw.id;
                return (
                  <AppCard key={hw.id} className="gap-2.5">
                    <View className="flex-row items-center justify-between gap-2">
                      <View className="rounded-full bg-sky-500/10 px-2.5 py-1">
                        <Text className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                          {hw.schoolSubject.name}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <Clock
                          size={12}
                          color={overdue ? PORTAL_COLORS.rose : PORTAL_COLORS.navyMuted}
                        />
                        <Text
                          className={`text-[11px] font-medium ${
                            overdue
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-navy-muted dark:text-slate-400'
                          }`}
                        >
                          {t('Due')}{' '}
                          {Number.isNaN(dueDate.getTime())
                            ? hw.dueDate
                            : dueDate.toLocaleDateString(getAppLocale(), {
                                day: 'numeric',
                                month: 'short',
                              })}
                        </Text>
                      </View>
                    </View>

                    <View className="flex-row items-start justify-between gap-2">
                      <Text className="flex-1 text-sm font-bold leading-5 text-navy dark:text-slate-100">
                        {hw.title}
                      </Text>
                      {submission ? (
                        <StatusBadge label="Submitted" tone="success" />
                      ) : overdue ? (
                        <StatusBadge label="Overdue" tone="danger" />
                      ) : (
                        <StatusBadge label="Pending" tone="warning" />
                      )}
                    </View>

                    {hw.instructions ? (
                      <Text className="text-xs leading-5 text-navy-muted dark:text-slate-400">
                        {hw.instructions}
                      </Text>
                    ) : null}

                    {hw.attachmentUrl ? (
                      <Pressable
                        onPress={() => {
                          if (hw.attachmentUrl) {
                            void Linking.openURL(hw.attachmentUrl);
                          }
                        }}
                        className="flex-row items-center gap-1.5 self-start rounded-xl bg-primary-soft px-2.5 py-1.5 dark:bg-white/5"
                      >
                        <ExternalLink size={12} color={PORTAL_COLORS.primary} />
                        <Text className="text-[11px] font-semibold text-primary">
                          {t('Open attachment')}
                        </Text>
                      </Pressable>
                    ) : null}

                    {submission ? (
                      <View className="gap-1 rounded-2xl bg-emerald-500/10 p-3">
                        <View className="flex-row items-center gap-1.5">
                          <CheckCircle2 size={14} color={PORTAL_COLORS.emerald} />
                          <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            {t('Submitted')}
                            {submission.submittedAt
                              ? ` · ${new Date(submission.submittedAt).toLocaleDateString(
                                  getAppLocale(),
                                  { day: 'numeric', month: 'short' },
                                )}`
                              : ''}
                          </Text>
                          {submission.marksAwarded != null ? (
                            <Text className="ml-auto text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                              {t('Marks')} {submission.marksAwarded}
                              {hw.maxMarks != null ? `/${hw.maxMarks}` : ''}
                            </Text>
                          ) : (
                            <Text className="ml-auto text-[10px] font-medium text-emerald-700/80 dark:text-emerald-300/80">
                              {t('Awaiting review')}
                            </Text>
                          )}
                        </View>
                        {submission.feedback ? (
                          <View className="flex-row items-start gap-1.5 pt-1">
                            <MessageSquare
                              size={12}
                              color={PORTAL_COLORS.emerald}
                              style={{ marginTop: 2 }}
                            />
                            <Text className="flex-1 text-[11px] leading-4 text-navy-muted dark:text-slate-300">
                              {t('Feedback:')} {submission.feedback}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    ) : (
                      <View className="gap-2 pt-0.5">
                        <TextInput
                          value={answer}
                          onChangeText={(txt) =>
                            setAnswerMap((prev) => ({ ...prev, [hw.id]: txt }))
                          }
                          placeholder={t('Write answer or Google Drive / file link...')}
                          placeholderTextColor="#94a3b8"
                          multiline
                          textAlignVertical="top"
                          className="min-h-[70px] rounded-2xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs leading-5 text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                        />
                        <Pressable
                          disabled={!canSubmit}
                          onPress={() => void submitHw(hw.id)}
                          accessibilityRole="button"
                          accessibilityLabel={t('Submit Answer')}
                          className={`flex-row items-center justify-center gap-1.5 rounded-2xl py-2.5 ${
                            canSubmit ? 'bg-primary active:opacity-85' : 'bg-primary/40'
                          }`}
                        >
                          <Send size={13} color="#ffffff" />
                          <Text className="text-xs font-bold text-white">
                            {submittingId === hw.id
                              ? t('Submitting…')
                              : t('Submit Answer')}
                          </Text>
                        </Pressable>
                      </View>
                    )}
                  </AppCard>
                );
              })
            ) : (
              <EmptyState
                emptyText={
                  filter === 'PENDING'
                    ? 'No pending homework. Great work!'
                    : 'No homework assignments in this filter.'
                }
              />
            )}
          </>
        ) : (
          <EmptyState emptyText="No homework assignments posted." />
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
