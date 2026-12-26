import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { Award, ChevronDown, ChevronUp, Percent, Trophy } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePortalResults } from '@/hooks/use-portal-data';
import { PORTAL_COLORS } from '@/theme/tokens';
import { formatAppNumber, getAppLocale } from '@/i18n';

function toNumber(value: string | number | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatDecimal(value: string | number) {
  return new Intl.NumberFormat(getAppLocale(), {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(toNumber(value));
}

export default function ResultsScreen() {
  const { t } = useTranslation();
  const { data: results = [], isLoading, isFetching, error, refetch } =
    usePortalResults();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const activeExpandedId = expandedId ?? results[0]?.id ?? null;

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
      latestGpa: formatDecimal(latest.gpa),
      bestGpa: formatDecimal(Math.max(...gpas)),
      averagePercent,
      passed: results.filter((item) => item.passed).length,
    };
  }, [results]);

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Exam Results"
        subtitle="Published results & academic performance"
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 26, gap: 14 }}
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
        ) : results.length ? (
          <>
            <View className="flex-row gap-2.5">
              <MetricTile
                label="Latest GPA"
                value={summary.latestGpa}
                hint="Most recent exam"
                Icon={Award}
                tone="success"
              />
              <MetricTile
                label="Average score"
                value={`${summary.averagePercent}%`}
                hint="Across all exams"
                Icon={Percent}
                tone="info"
              />
            </View>

            <View className="flex-row items-center justify-between px-1">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                {t('Published results')}
              </Text>
              <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                {summary.passed}/{results.length} {t('passed')} · {t('Best GPA')}{' '}
                {summary.bestGpa}
              </Text>
            </View>

            {results.map((item) => {
              const percentage = Math.max(
                0,
                Math.min(100, Math.round(toNumber(item.percentage))),
              );
              return (
                <AppCard key={item.id} className="gap-3">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-navy dark:text-slate-100">
                        {item.examination.name}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                        {item.schoolClass.name} ·{' '}
                        {new Date(item.publishedAt).toLocaleDateString(
                          getAppLocale(),
                          { day: 'numeric', month: 'short', year: 'numeric' },
                        )}
                      </Text>
                    </View>
                    <StatusBadge
                      label={`${item.letterGrade} · ${t('GPA')} ${formatDecimal(item.gpa)}`}
                      tone={item.passed ? 'success' : 'danger'}
                    />
                  </View>

                  <View className="gap-1.5">
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                        {t('Marks')} {formatDecimal(item.totalMarksObtained)}/
                        {formatDecimal(item.totalMaxMarks)}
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
                          setExpandedId(activeExpandedId === item.id ? '__none__' : item.id)
                        }
                        accessibilityRole="button"
                        className="flex-row items-center justify-between py-1"
                      >
                        <Text className="text-xs font-bold text-primary">
                          {activeExpandedId === item.id
                            ? t('Hide subject breakdown')
                            : t('View subject breakdown ({{count}})', {
                                count: item.subjects.length,
                              })}
                        </Text>
                        {activeExpandedId === item.id ? (
                          <ChevronUp size={15} color={PORTAL_COLORS.primary} />
                        ) : (
                          <ChevronDown size={15} color={PORTAL_COLORS.primary} />
                        )}
                      </Pressable>

                      {activeExpandedId === item.id ? (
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
                                      : `${formatDecimal(sub.obtainedMarks)}/${formatDecimal(sub.maxMarks)} · ${t('GPA')} ${formatDecimal(sub.gradePoint)}`}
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
                </AppCard>
              );
            })}
          </>
        ) : (
          <EmptyState emptyText="No published exam results yet." />
        )}
      </ScrollView>
    </View>
  );
}
