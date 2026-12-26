import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, Pressable, RefreshControl, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { CalendarDays, ChevronDown, ChevronUp, Clock, MapPin } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatShortDate } from '@/lib/formatters';
import { resolveExaminationStatus } from '@/lib/notification-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalExamination } from '@/types/portal';
import { getAppLocale } from '@/i18n';

interface ExamsScheduleListProps {
  exams: PortalExamination[];
  isLoading: boolean;
  isFetching: boolean;
  error: Error | null;
  onRefresh: () => void;
  onOpenResults?: () => void;
}

export function ExamsScheduleList({
  exams,
  isLoading,
  isFetching,
  error,
  onRefresh,
  onOpenResults,
}: ExamsScheduleListProps) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const activeExpandedId = expandedId ?? exams[0]?.id ?? null;

  if (isLoading || error) {
    return (
      <View className="flex-1 px-5 pt-4">
        <EmptyState
          loading={isLoading}
          error={error?.message ?? null}
          onRetry={onRefresh}
        />
      </View>
    );
  }

  return (
    <FlatList
      data={exams}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 14, paddingBottom: 28, gap: 12 }}
      refreshControl={
        <RefreshControl
          refreshing={isFetching && !isLoading}
          onRefresh={onRefresh}
          tintColor={PORTAL_COLORS.primary}
        />
      }
      ListEmptyComponent={
        <EmptyState emptyText="No examinations scheduled yet." />
      }
      renderItem={({ item: exam }) => {
        const status = resolveExaminationStatus(exam);
        const statusBadge =
          status === 'PUBLISHED'
            ? { label: 'Result Published', tone: 'success' as const }
            : status === 'ONGOING'
              ? { label: 'Ongoing', tone: 'warning' as const }
              : status === 'UPCOMING'
                ? { label: 'Upcoming', tone: 'info' as const }
                : { label: 'Completed', tone: 'neutral' as const };
        const isExpanded = activeExpandedId === exam.id;
        const startLabel = formatShortDate(exam.startsOn, locale) ?? exam.startsOn.slice(0, 10);
        const endLabel = formatShortDate(exam.endsOn, locale) ?? exam.endsOn.slice(0, 10);
        const hasResult = exam.results?.length > 0;

        return (
          <AppCard className="gap-3">
            <View className="flex-row items-start justify-between gap-2">
              <View className="flex-1 gap-1">
                <View className="flex-row flex-wrap items-center gap-1.5">
                  <StatusBadge label={exam.examType} tone="neutral" />
                  {exam.isFinalExam ? <StatusBadge label="Final" tone="warning" /> : null}
                </View>
                <Text className="text-sm font-bold text-navy dark:text-slate-100">
                  {exam.name}
                </Text>
                <View className="flex-row items-center gap-1.5">
                  <CalendarDays size={12} color={PORTAL_COLORS.navyMuted} />
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {startLabel} – {endLabel}
                    {exam.academicTerm?.name ? ` · ${exam.academicTerm.name}` : ''}
                  </Text>
                </View>
              </View>
              <StatusBadge label={statusBadge.label} tone={statusBadge.tone} />
            </View>

            {hasResult && onOpenResults ? (
              <Pressable
                onPress={onOpenResults}
                accessibilityRole="button"
                className="flex-row items-center justify-between rounded-xl bg-emerald-500/10 px-3 py-2"
              >
                <Text className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  {t('Result published')}: {exam.results[0].letterGrade}
                </Text>
                <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  {t('View result')}
                </Text>
              </Pressable>
            ) : null}

            <View className="border-t border-canvas-border pt-2.5 dark:border-white/10">
              <Pressable
                onPress={() => setExpandedId(isExpanded ? '__none__' : exam.id)}
                accessibilityRole="button"
                className="min-h-9 flex-row items-center justify-between py-0.5"
              >
                <Text className="text-xs font-bold text-primary">
                  {exam.schedules.length > 0
                    ? isExpanded
                      ? t('Hide exam routine')
                      : t('View exam routine ({{count}})', { count: exam.schedules.length })
                    : t('Exam routine')}
                </Text>
                {isExpanded ? (
                  <ChevronUp size={15} color={PORTAL_COLORS.primary} />
                ) : (
                  <ChevronDown size={15} color={PORTAL_COLORS.primary} />
                )}
              </Pressable>

              {isExpanded ? (
                exam.schedules.length > 0 ? (
                  <View className="mt-2 gap-2 rounded-2xl bg-canvas p-3 dark:bg-white/5">
                    {exam.schedules.map((sch, idx) => {
                      const totalMax =
                        Number(sch.writtenMax ?? 0) +
                        Number(sch.mcqMax ?? 0) +
                        Number(sch.practicalMax ?? 0);
                      const isLast = idx === exam.schedules.length - 1;
                      return (
                        <View
                          key={sch.id}
                          className={`gap-1 ${
                            isLast
                              ? ''
                              : 'border-b border-canvas-border/70 pb-2 dark:border-white/10'
                          }`}
                        >
                          <View className="flex-row items-center justify-between gap-2">
                            <Text
                              numberOfLines={1}
                              className="flex-1 text-xs font-semibold text-navy dark:text-slate-100"
                            >
                              {sch.schoolSubject.name}
                            </Text>
                            <Text className="text-[11px] font-semibold text-navy-muted dark:text-slate-300">
                              {formatShortDate(sch.examDate, locale) ?? sch.examDate.slice(0, 10)}
                            </Text>
                          </View>
                          <View className="flex-row flex-wrap items-center gap-x-3 gap-y-0.5">
                            {sch.startTime || sch.endTime ? (
                              <View className="flex-row items-center gap-1">
                                <Clock size={11} color={PORTAL_COLORS.navyMuted} />
                                <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                                  {[sch.startTime, sch.endTime].filter(Boolean).join(' – ')}
                                </Text>
                              </View>
                            ) : null}
                            {sch.schoolRoom?.name ? (
                              <View className="flex-row items-center gap-1">
                                <MapPin size={11} color={PORTAL_COLORS.navyMuted} />
                                <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                                  {sch.schoolRoom.name}
                                </Text>
                              </View>
                            ) : null}
                            <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                              {t('Max')} {totalMax} · {t('Pass')} {Number(sch.passMarks ?? 0)}
                            </Text>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                ) : (
                  <Text className="mt-2 rounded-xl bg-canvas px-3 py-2.5 text-xs text-navy-muted dark:bg-white/5 dark:text-slate-400">
                    {t('Exam routine will be announced soon.')}
                  </Text>
                )
              ) : null}
            </View>
          </AppCard>
        );
      }}
    />
  );
}
