import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Trophy } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { formatAppNumber } from '@/i18n';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import type { ExamMeritEntry } from '@/types/portal';

interface TeacherExamMeritPanelProps {
  examId: string | null;
}

export function TeacherExamMeritPanel({ examId }: TeacherExamMeritPanelProps) {
  const { t } = useTranslation();

  const meritQuery = useAppData<ExamMeritEntry, 'array'>({
    key: ['teacher-exam-merit', examId],
    api: examId ? apiEndpoint.staffOps.examMerit(examId) : apiEndpoint.staffOps.examinations,
    responseType: 'array',
    enabled: Boolean(examId),
  });

  if (!examId) {
    return <EmptyState emptyText="Select an examination to view its merit list." />;
  }
  if (meritQuery.isLoading) {
    return <EmptyState loading />;
  }
  if (meritQuery.isError) {
    return (
      <EmptyState
        error={meritQuery.error?.message ?? t('Could not load merit list.')}
        onRetry={() => void meritQuery.refetch()}
      />
    );
  }

  const rows = meritQuery.data ?? [];
  if (!rows.length) {
    return <EmptyState emptyText="No published merit rankings for this examination yet." />;
  }

  return (
    <View className="gap-2.5">
      {rows.map((entry, idx) => {
        const rank = entry.meritPosition ?? idx + 1;
        const pct = Number(entry.percentage);
        const gpa = Number(entry.gpa);
        const topThree = rank <= 3;
        return (
          <AppCard
            key={entry.id}
            className={`flex-row items-center gap-3 py-3 ${
              topThree ? 'border-amber-500/35' : ''
            }`}
          >
            <View
              className={`h-10 w-10 items-center justify-center rounded-2xl ${
                topThree ? 'bg-amber-500/15' : 'bg-primary-soft dark:bg-primary/15'
              }`}
            >
              {rank === 1 ? (
                <Trophy size={16} color="#d97706" />
              ) : (
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className={`text-sm font-bold ${
                    topThree ? 'text-amber-600 dark:text-amber-300' : 'text-primary'
                  }`}
                >
                  #{formatAppNumber(rank)}
                </Text>
              )}
            </View>
            <View className="flex-1 gap-0.5">
              <Text
                numberOfLines={1}
                className="text-sm font-bold text-navy dark:text-slate-100"
              >
                {entry.student.firstName} {entry.student.lastName}
              </Text>
              <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                {entry.schoolClass?.name ? `${entry.schoolClass.name} · ` : ''}
                ID: {entry.student.admissionNumber}
              </Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="text-[11px] font-semibold text-navy-muted dark:text-slate-300"
              >
                {formatAppNumber(Number(entry.totalMarksObtained))}/
                {formatAppNumber(Number(entry.totalMaxMarks))} ·{' '}
                {Number.isFinite(pct) ? `${pct.toFixed(1)}%` : '—'} · GPA{' '}
                {Number.isFinite(gpa) ? gpa.toFixed(2) : '—'}
              </Text>
            </View>
            <StatusBadge
              label={entry.letterGrade}
              tone={entry.passed ? 'success' : 'danger'}
            />
          </AppCard>
        );
      })}
    </View>
  );
}
