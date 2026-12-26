import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Save } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  deriveTeacherSubjectOptions,
  formatYmd,
  type TeacherAttendanceStatus,
} from '@/lib/teacher-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import type { ClassPeriodOption, TeacherTimetableSlot } from '@/types/portal';

interface AcademicSessionOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

interface PeriodRegisterRow {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  rollNumber: number | null;
  attendance: { status: TeacherAttendanceStatus; note: string | null } | null;
}

const STATUSES: TeacherAttendanceStatus[] = ['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'];

export function TeacherPeriodAttendancePanel({
  slots,
}: {
  slots: TeacherTimetableSlot[];
}) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);

  const subjectOptions = useMemo(() => deriveTeacherSubjectOptions(slots), [slots]);
  const [pairKey, setPairKey] = useState(() => subjectOptions[0]?.key ?? '');
  const selectedSubject =
    subjectOptions.find((o) => o.key === pairKey) ?? subjectOptions[0] ?? null;

  const sessionsQuery = useAppData<AcademicSessionOption, 'array'>({
    key: ['teacher-attendance-sessions'],
    api: apiEndpoint.staffOps.sessions,
    responseType: 'array',
  });
  const activeSession = useMemo(() => {
    const list = sessionsQuery.data ?? [];
    return list.find((s) => s.isCurrent) ?? list[0] ?? null;
  }, [sessionsQuery.data]);

  const periodsQuery = useAppData<ClassPeriodOption, 'array'>({
    key: ['institution-periods'],
    api: apiEndpoint.staffOps.periods,
    responseType: 'array',
  });
  const periods = useMemo(
    () => (periodsQuery.data ?? []).filter((p) => !p.isBreak),
    [periodsQuery.data],
  );
  const [periodId, setPeriodId] = useState<string>('');
  const activePeriodId =
    periodId && periods.some((p) => p.id === periodId)
      ? periodId
      : periods[0]?.id ?? null;

  const today = useMemo(() => formatYmd(new Date()), []);
  const canQuery = Boolean(
    activeSession?.id &&
      selectedSubject?.schoolClassId &&
      selectedSubject?.classSectionId &&
      selectedSubject?.schoolSubjectId &&
      activePeriodId,
  );

  const registerQuery = useAppData<PeriodRegisterRow, 'array'>({
    key: [
      'teacher-period-register',
      activeSession?.id,
      selectedSubject?.key,
      activePeriodId,
      today,
    ],
    api: apiEndpoint.staffOps.periodRegister,
    queryParams: canQuery
      ? {
          academicSessionId: activeSession!.id,
          schoolClassId: selectedSubject!.schoolClassId,
          classSectionId: selectedSubject!.classSectionId!,
          classPeriodId: activePeriodId!,
          schoolSubjectId: selectedSubject!.schoolSubjectId,
          attendanceDate: today,
        }
      : undefined,
    responseType: 'array',
    enabled: canQuery,
  });

  const rows = useMemo(() => registerQuery.data ?? [], [registerQuery.data]);
  const [marks, setMarks] = useState<Record<string, TeacherAttendanceStatus>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const next: Record<string, TeacherAttendanceStatus> = {};
    for (const r of rows) {
      next[r.id] = r.attendance?.status ?? 'PRESENT';
    }
    setMarks(next);
  }, [rows]);

  async function savePeriodRegister() {
    if (!canQuery || !rows.length) return;
    setSaving(true);
    try {
      await apiRequest(apiEndpoint.staffOps.periodRegister, {
        method: 'POST',
        body: JSON.stringify({
          academicSessionId: activeSession!.id,
          schoolClassId: selectedSubject!.schoolClassId,
          classSectionId: selectedSubject!.classSectionId!,
          classPeriodId: activePeriodId!,
          schoolSubjectId: selectedSubject!.schoolSubjectId,
          attendanceDate: today,
          records: rows.map((r) => ({
            studentId: r.id,
            status: marks[r.id] ?? 'PRESENT',
          })),
        }),
      });
      showToast({ message: t('Period attendance saved.'), type: 'success' });
      await registerQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not save period attendance.'),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  if (!subjectOptions.length) {
    return <EmptyState emptyText="No assigned class/subject found." />;
  }
  if (!periodsQuery.isLoading && !periods.length) {
    return <EmptyState emptyText="No class periods configured yet." />;
  }

  return (
    <View className="gap-3">
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2">
          {subjectOptions.map((opt) => {
            const active = opt.key === selectedSubject?.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setPairKey(opt.key)}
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

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-2">
          {periods.map((p) => {
            const active = p.id === activePeriodId;
            return (
              <Pressable
                key={p.id}
                onPress={() => setPeriodId(p.id)}
                className={`rounded-full border px-3 py-1.5 ${
                  active
                    ? 'border-primary bg-primary-soft dark:bg-primary/20'
                    : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                }`}
              >
                <Text
                  className={`text-[11px] font-semibold ${
                    active ? 'text-primary' : 'text-navy-muted dark:text-slate-300'
                  }`}
                >
                  {p.name} ({p.startTime})
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>

      {registerQuery.isLoading ? (
        <EmptyState loading />
      ) : registerQuery.isError ? (
        <EmptyState
          error={registerQuery.error?.message ?? t('Could not load period register.')}
          onRetry={() => void registerQuery.refetch()}
        />
      ) : rows.length ? (
        <>
          {rows.map((r) => {
            const current = marks[r.id] ?? 'PRESENT';
            return (
              <AppCard key={r.id} className="gap-2 py-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {r.firstName} {r.lastName}
                  </Text>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {r.rollNumber != null ? `${t('Roll')} ${r.rollNumber}` : r.admissionNumber}
                  </Text>
                </View>
                <View className="flex-row gap-1.5">
                  {STATUSES.map((st) => {
                    const active = current === st;
                    return (
                      <Pressable
                        key={st}
                        onPress={() => setMarks((prev) => ({ ...prev, [r.id]: st }))}
                        className={`flex-1 items-center rounded-xl border py-1.5 ${
                          active
                            ? 'border-primary bg-primary'
                            : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                        }`}
                      >
                        <Text
                          className={`text-[10px] font-bold ${
                            active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                          }`}
                        >
                          {t(st)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </AppCard>
            );
          })}
          <Pressable
            disabled={saving}
            onPress={() => void savePeriodRegister()}
            className="flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 active:opacity-85"
          >
            {saving ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <Save size={15} color="#ffffff" />
                <Text className="text-sm font-bold text-white">{t('Save Period Attendance')}</Text>
              </>
            )}
          </Pressable>
        </>
      ) : (
        <EmptyState emptyText="No students enrolled in this class section." />
      )}
    </View>
  );
}
