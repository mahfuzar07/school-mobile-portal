import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  deriveTeacherClassOptions,
  formatYmd,
  shiftYmd,
} from '@/lib/teacher-helpers';
import type {
  TeacherAttendanceSummaryResponse,
  TeacherTimetableSlot,
} from '@/types/portal';

interface AcademicSessionOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

export function TeacherAttendanceSummaryPanel({
  slots,
}: {
  slots: TeacherTimetableSlot[];
}) {
  const { t } = useTranslation();
  const classOptions = useMemo(() => deriveTeacherClassOptions(slots), [slots]);
  const [selectedKey, setSelectedKey] = useState<string>(
    () => classOptions[0]?.key ?? '',
  );
  const selectedClass =
    classOptions.find((opt) => opt.key === selectedKey) ?? classOptions[0] ?? null;

  const sessionsQuery = useAppData<AcademicSessionOption, 'array'>({
    key: ['teacher-attendance-sessions'],
    api: apiEndpoint.staffOps.sessions,
    responseType: 'array',
  });
  const activeSession = useMemo(() => {
    const list = sessionsQuery.data ?? [];
    return list.find((s) => s.isCurrent) ?? list[0] ?? null;
  }, [sessionsQuery.data]);

  const toDate = useMemo(() => formatYmd(new Date()), []);
  const fromDate = useMemo(() => shiftYmd(toDate, -30), [toDate]);

  const summaryQuery = useAppData<TeacherAttendanceSummaryResponse, 'single'>({
    key: [
      'teacher-attendance-summary',
      activeSession?.id,
      selectedClass?.schoolClassId,
      selectedClass?.classSectionId,
      fromDate,
      toDate,
    ],
    api: apiEndpoint.staffOps.attendanceSummary,
    queryParams:
      activeSession && selectedClass
        ? {
            academicSessionId: activeSession.id,
            schoolClassId: selectedClass.schoolClassId,
            classSectionId: selectedClass.classSectionId,
            from: fromDate,
            to: toDate,
          }
        : undefined,
    responseType: 'single',
    enabled: Boolean(activeSession && selectedClass),
  });

  if (!classOptions.length) {
    return <EmptyState emptyText="No assigned classes found for summary." />;
  }

  const summary = summaryQuery.data;

  return (
    <View className="gap-3.5">
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2">
          {classOptions.map((opt) => {
            const active = opt.key === selectedClass?.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setSelectedKey(opt.key)}
                className={`rounded-full border px-3.5 py-1.5 ${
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
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {summaryQuery.isLoading ? (
        <EmptyState loading />
      ) : summaryQuery.isError ? (
        <EmptyState
          error={summaryQuery.error?.message ?? t('Could not load attendance summary.')}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : summary ? (
        <>
          <View className="flex-row gap-2">
            <MetricTile
              compact
              label="Attendance %"
              value={
                summary.classAttendancePct !== null
                  ? `${summary.classAttendancePct}%`
                  : '—'
              }
              tone="primary"
            />
            <MetricTile
              compact
              label="Present"
              value={String(summary.totals?.PRESENT ?? 0)}
              tone="success"
            />
            <MetricTile
              compact
              label="Absent"
              value={String(summary.totals?.ABSENT ?? 0)}
              tone="danger"
            />
          </View>
          <Text className="px-1 text-[10.5px] font-semibold uppercase tracking-wider text-navy-muted dark:text-slate-400">
            {t('Last 30 days')} ({summary.from} – {summary.to})
          </Text>
          {summary.students.length ? (
            summary.students.map((row) => (
              <AppCard key={row.student.id} className="flex-row items-center justify-between gap-3 py-3">
                <View className="flex-1 gap-0.5">
                  <Text
                    numberOfLines={1}
                    className="text-sm font-bold text-navy dark:text-slate-100"
                  >
                    {row.student.firstName} {row.student.lastName}
                  </Text>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    P: {row.PRESENT} · A: {row.ABSENT} · L: {row.LATE} · E: {row.EXCUSED}
                  </Text>
                </View>
                <StatusBadge
                  label={row.attendancePct !== null ? `${row.attendancePct}%` : '—'}
                  tone={
                    row.attendancePct === null
                      ? 'neutral'
                      : row.attendancePct >= 75
                        ? 'success'
                        : 'danger'
                  }
                />
              </AppCard>
            ))
          ) : (
            <EmptyState emptyText="No attendance records found in this period." />
          )}
        </>
      ) : null}
    </View>
  );
}
