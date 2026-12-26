import { useTranslation } from 'react-i18next';
import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ChevronDown, ChevronUp, RotateCcw, Trophy } from 'lucide-react-native';
import { TextInput } from '@/components/ui/AppTextInput';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  usePortalExaminations,
  usePortalRechecks,
  usePortalResults,
} from '@/hooks/use-portal-data';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatGpa, formatShortDate } from '@/lib/formatters';
import { Tabs } from '@/components/ui/tabs';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { ExamsScheduleList } from './ExamsScheduleList';
import { ResultAnalyticsCard } from './ResultAnalyticsCard';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalExamResult } from '@/types/portal';
import { formatAppNumber, getAppLocale } from '@/i18n';

function toNumber(value: string | number | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

export default function ResultsScreen() {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const userType = useAuthStore((s) => s.user?.type);
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const showToast = useLayoutStore((s) => s.showToast);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const { data: results = [], isLoading, isFetching, error, refetch } =
    usePortalResults();
  const examsQuery = usePortalExaminations();
  const rechecksQuery = usePortalRechecks();
  const rechecks = useMemo(() => rechecksQuery.data ?? [], [rechecksQuery.data]);
  const recheckByResult = useMemo(() => {
    const map = new Map<string, (typeof rechecks)[number]>();
    for (const rc of rechecks) {
      if (!map.has(rc.publishedExamResultId)) {
        map.set(rc.publishedExamResultId, rc);
      }
    }
    return map;
  }, [rechecks]);
  const exams = useMemo(() => examsQuery.data ?? [], [examsQuery.data]);
  const [selectedTab, setSelectedTab] = useState<'exams' | 'results' | null>(null);
  const activeTab: 'exams' | 'results' =
    selectedTab ?? (exams.length > 0 || results.length === 0 ? 'exams' : 'results');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [recheckTargetId, setRecheckTargetId] = useState<string | null>(null);
  const [recheckReason, setRecheckReason] = useState('');
  const [submittingRecheck, setSubmittingRecheck] = useState(false);
  const activeExpandedId = expandedId ?? results[0]?.id ?? null;

  const submitRecheck = useCallback(
    async (resultId: string) => {
      if (recheckReason.trim().length < 5) {
        showToast({ message: t('Enter a brief reason (min 5 characters).'), type: 'error' });
        return;
      }
      setSubmittingRecheck(true);
      try {
        const qs = selectedStudentId
          ? `?studentId=${encodeURIComponent(selectedStudentId)}`
          : '';
        await apiRequest(`${apiEndpoint.portal.requestRecheck(resultId)}${qs}`, {
          method: 'POST',
          body: JSON.stringify({ reason: recheckReason.trim() }),
        });
        showToast({ message: t('Recheck request submitted.'), type: 'success' });
        setRecheckTargetId(null);
        setRecheckReason('');
        await rechecksQuery.refetch();
      } catch (err) {
        showToast({
          message: err instanceof Error ? err.message : t('Could not submit recheck request.'),
          type: 'error',
        });
      } finally {
        setSubmittingRecheck(false);
      }
    },
    [recheckReason, rechecksQuery, selectedStudentId, showToast, t],
  );

  const summary = useMemo(() => {
    if (!results.length) {
      return { latestGpa: '—', bestGpa: '—', averagePercent: 0, passed: 0 };
    }
    const gpas = results.map((item) => toNumber(item.gpa));
    const latest = results[0];
    const averagePercent = Math.round(
      results.reduce((sum, item) => sum + toNumber(item.percentage), 0) /
        results.length,
    );
    return {
      latestGpa: formatGpa(latest.gpa, locale),
      bestGpa: formatGpa(Math.max(...gpas), locale),
      averagePercent,
      passed: results.filter((item) => item.passed).length,
    };
  }, [locale, results]);

  const renderResultCard = useCallback(
    ({ item }: { item: PortalExamResult }) => {
      const percentage = Math.max(
        0,
        Math.min(100, Math.round(toNumber(item.percentage))),
      );
      const isExpanded = activeExpandedId === item.id;
      return (
        <AppCard className="gap-3">
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-sm font-bold text-navy dark:text-slate-100">
                {item.examination.name}
              </Text>
              <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                {item.schoolClass.name} · {formatShortDate(item.publishedAt, locale) ?? ''}
              </Text>
            </View>
            <StatusBadge
              label={`${item.letterGrade} · ${t('GPA')} ${formatGpa(item.gpa, locale)}`}
              tone={item.passed ? 'success' : 'danger'}
            />
          </View>

          <View className="gap-1.5">
            <View className="flex-row items-center justify-between">
              <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                {t('Marks')} {formatGpa(item.totalMarksObtained, locale)}/
                {formatGpa(item.totalMaxMarks, locale)}
              </Text>
              <Text className="text-[11px] font-bold text-navy dark:text-slate-200">
                {percentage}%
              </Text>
            </View>
            <View className="h-2 w-full overflow-hidden rounded-full bg-primary/10">
              <View
                className={`h-full rounded-full ${
                  item.passed ? 'bg-primary' : 'bg-rose-500'
                }`}
                style={{ width: `${percentage}%` }}
              />
            </View>
          </View>

          <View className="flex-row flex-wrap items-center gap-x-4 gap-y-1 border-t border-canvas-border pt-2.5 dark:border-white/10">
            <StatusBadge
              label={item.passed ? 'Passed' : 'Failed'}
              tone={item.passed ? 'success' : 'danger'}
            />
            {item.meritPosition ? (
              <View className="flex-row items-center gap-1">
                <Trophy size={12} color={PORTAL_COLORS.amber} />
                <Text className="text-[11px] font-medium text-navy-muted dark:text-slate-400">
                  {t('Merit position')} {formatAppNumber(item.meritPosition)}
                </Text>
              </View>
            ) : null}
            <Text className="ml-auto text-[10px] text-navy-muted dark:text-slate-500">
              {t('Version')} {item.version}
            </Text>
          </View>

          {item.subjects && item.subjects.length > 0 ? (
            <View className="border-t border-canvas-border pt-2.5 dark:border-white/10">
              <Pressable
                onPress={() =>
                  setExpandedId(isExpanded ? '__none__' : item.id)
                }
                accessibilityRole="button"
                className="min-h-10 flex-row items-center justify-between py-1"
              >
                <Text className="text-xs font-bold text-primary">
                  {isExpanded
                    ? t('Hide subject breakdown')
                    : t('View subject breakdown ({{count}})', {
                        count: item.subjects.length,
                      })}
                </Text>
                {isExpanded ? (
                  <ChevronUp size={15} color={PORTAL_COLORS.primary} />
                ) : (
                  <ChevronDown size={15} color={PORTAL_COLORS.primary} />
                )}
              </Pressable>

              {isExpanded ? (
                <View className="mt-2 gap-1.5 rounded-2xl bg-canvas p-3 dark:bg-white/5">
                  {item.subjects.map((sub) => (
                    <View
                      key={sub.id}
                      className="flex-row items-center justify-between gap-2 border-b border-canvas-border/70 pb-2 last:border-b-0 last:pb-0 dark:border-white/10"
                    >
                      <View className="flex-1">
                        <Text
                          numberOfLines={1}
                          className="text-xs font-semibold text-navy dark:text-slate-100"
                        >
                          {sub.schoolSubject.name}
                        </Text>
                        <Text className="mt-0.5 text-[10.5px] text-navy-muted dark:text-slate-400">
                          {sub.isAbsent
                            ? t('Absent')
                            : sub.isExempted
                              ? t('Exempted')
                              : `${formatGpa(sub.obtainedMarks, locale)}/${formatGpa(sub.maxMarks, locale)} · ${t('GPA')} ${formatGpa(sub.gradePoint, locale)}`}
                        </Text>
                      </View>
                      <StatusBadge
                        label={
                          sub.isAbsent
                            ? 'AB'
                            : sub.isExempted
                              ? 'EX'
                              : sub.letterGrade
                        }
                        tone={
                          sub.isExempted
                            ? 'neutral'
                            : sub.passed && !sub.isAbsent
                              ? 'success'
                              : 'danger'
                        }
                      />
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ) : null}

          <View className="border-t border-canvas-border pt-2.5 dark:border-white/10">
            {(() => {
              const existing = recheckByResult.get(item.id);
              if (existing) {
                return (
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[11px] font-semibold text-navy-muted dark:text-slate-300">
                      {t('Recheck request')}
                    </Text>
                    <StatusBadge
                      label={existing.status}
                      tone={
                        existing.status === 'APPROVED' || existing.status === 'COMPLETED'
                          ? 'success'
                          : existing.status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    />
                  </View>
                );
              }
              if (recheckTargetId === item.id) {
                return (
                  <View className="gap-2">
                    <TextInput
                      value={recheckReason}
                      onChangeText={setRecheckReason}
                      placeholder={t('Reason for result recheck...')}
                      multiline
                      className="min-h-14 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                    />
                    <View className="flex-row gap-2">
                      <Pressable
                        onPress={() => {
                          setRecheckTargetId(null);
                          setRecheckReason('');
                        }}
                        className="flex-1 items-center rounded-xl border border-canvas-border py-2"
                      >
                        <Text className="text-xs font-semibold text-navy-muted">{t('Cancel')}</Text>
                      </Pressable>
                      <Pressable
                        disabled={submittingRecheck}
                        onPress={() => void submitRecheck(item.id)}
                        className="flex-1 items-center rounded-xl bg-primary py-2"
                      >
                        <Text className="text-xs font-bold text-white">
                          {submittingRecheck ? t('Sending...') : t('Submit Recheck')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                );
              }
              return (
                <Pressable
                  onPress={() => {
                    setRecheckTargetId(item.id);
                    setRecheckReason('');
                  }}
                  className="flex-row items-center gap-1.5 py-0.5"
                >
                  <RotateCcw size={13} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-semibold text-primary">
                    {t('Request Recheck')}
                  </Text>
                </Pressable>
              );
            })()}
          </View>
        </AppCard>
      );
    },
    [activeExpandedId, locale, recheckByResult, recheckReason, recheckTargetId, submitRecheck, t],
  );

  const listHeader = (
    <View className="gap-3.5 pb-1">
      <AppCard className="flex-row items-center gap-4">
        <ProgressRing
          percent={summary.averagePercent}
          size={86}
          strokeWidth={8}
          fillColor={summary.averagePercent >= 60 ? PORTAL_COLORS.primary : PORTAL_COLORS.amber}
          trackColor="rgba(148,163,184,0.22)"
          label={`${summary.averagePercent}%`}
          sublabel={t('Avg score')}
          labelClassName="text-base font-bold text-navy dark:text-slate-100"
          sublabelClassName="text-[8.5px] font-bold uppercase tracking-wider text-navy-muted dark:text-slate-400"
        />
        <View className="flex-1 gap-1.5">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t('Latest GPA')}
          </Text>
          <Text className="text-3xl font-bold tracking-tight text-navy dark:text-slate-100">
            {summary.latestGpa}
          </Text>
          <Text className="text-xs text-navy-muted dark:text-slate-400">
            {summary.passed}/{results.length} {t('passed')} · {t('Best GPA')} {summary.bestGpa}
          </Text>
        </View>
      </AppCard>
      <ResultAnalyticsCard results={results} />
      <Text className="px-1 text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
        {t('Published results')}
      </Text>
    </View>
  );

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Exams & Results"
        subtitle="Exam schedules & published results"
        onBackPress={() => goBack(userType)}
      />

      <View className="px-5 pt-3">
        <Tabs
          items={[
            { value: 'exams', label: 'Examinations' },
            { value: 'results', label: 'Results' },
          ]}
          value={activeTab}
          onChange={setSelectedTab}
          accessibilityLabel="Exams and results sections"
        />
      </View>

      {activeTab === 'exams' ? (
        <ExamsScheduleList
          exams={exams}
          isLoading={examsQuery.isLoading}
          isFetching={examsQuery.isFetching}
          error={examsQuery.error ?? null}
          onRefresh={() => void examsQuery.refetch()}
          onOpenResults={() => setSelectedTab('results')}
        />
      ) : isLoading || error ? (
        <View className="flex-1 px-5 pt-4">
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={renderResultCard}
          ListHeaderComponent={results.length ? listHeader : undefined}
          ListEmptyComponent={
            <EmptyState emptyText="No published exam results yet." />
          }
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 12 }}
          refreshControl={
            <RefreshControl
              refreshing={isFetching && !isLoading}
              onRefresh={() => void refetch()}
              tintColor={PORTAL_COLORS.primary}
            />
          }
        />
      )}
    </View>
  );
}
