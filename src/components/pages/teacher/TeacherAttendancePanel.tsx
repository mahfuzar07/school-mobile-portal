import { useTranslation } from 'react-i18next';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import {
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  isLikelyNetworkError,
  listOfflineDrafts,
  saveOfflineDraft,
  syncOfflineDrafts,
} from '@/lib/offlineDraftQueue';
import {
  countTeacherAttendanceStatuses,
  deriveTeacherClassOptions,
  formatYmd,
  getDayEnumFromDate,
  normalizeAttendanceStatus,
  shiftYmd,
  type TeacherAttendanceStatus,
} from '@/lib/teacher-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { OfflineDraftBanner } from './OfflineDraftBanner';

export interface TeacherSlotLike {
  id: string;
  dayOfWeek: string;
  schoolClass?: { id: string; name: string };
  classSection?: { id: string; name: string };
}

interface AcademicSessionOption {
  id: string;
  name: string;
  startsOn?: string;
  endsOn?: string;
  isCurrent?: boolean;
}

interface RegisterStudent {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  attendance: { status: string } | null;
}

export default function TeacherAttendancePanel({ slots }: { slots: TeacherSlotLike[] }) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);
  const todayStr = formatYmd(new Date());
  const todayDay = getDayEnumFromDate(new Date());

  const [attendanceDate, setAttendanceDate] = useState(todayStr);
  const [scope, setScope] = useState<'TODAY' | 'ALL'>('TODAY');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, TeacherAttendanceStatus>>({});
  const [saving, setSaving] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncingDrafts, setSyncingDrafts] = useState(false);

  const refreshPendingCount = () => {
    void listOfflineDrafts('attendance-register').then((list) =>
      setPendingCount(list.length),
    );
  };

  useEffect(() => {
    refreshPendingCount();
  }, []);

  const sessionsQuery = useAppData<AcademicSessionOption, 'array'>({
    key: ['teacher-attendance-sessions'],
    api: apiEndpoint.staffOps.sessions,
    responseType: 'array',
  });

  const activeSession = useMemo(() => {
    const list = sessionsQuery.data ?? [];
    if (!list.length) return null;
    return (
      list.find(
        (s) =>
          s.startsOn &&
          s.endsOn &&
          s.startsOn.slice(0, 10) <= attendanceDate &&
          s.endsOn.slice(0, 10) >= attendanceDate,
      ) ??
      list.find((s) => s.isCurrent) ??
      list[0]
    );
  }, [sessionsQuery.data, attendanceDate]);

  const todayOptions = useMemo(
    () => deriveTeacherClassOptions(slots, todayDay),
    [slots, todayDay],
  );
  const allOptions = useMemo(
    () => deriveTeacherClassOptions(slots, null),
    [slots],
  );

  // If teacher has no scheduled slot today (e.g. weekend), default to all assigned classes.
  const effectiveScope = scope === 'TODAY' && todayOptions.length > 0 ? 'TODAY' : 'ALL';
  const classOptions = effectiveScope === 'TODAY' ? todayOptions : allOptions;

  useEffect(() => {
    if (!selectedKey && classOptions.length) {
      setSelectedKey(classOptions[0].key);
    } else if (selectedKey && !classOptions.some((o) => o.key === selectedKey)) {
      setSelectedKey(classOptions[0]?.key ?? null);
    }
  }, [classOptions, selectedKey]);

  const selected = classOptions.find((o) => o.key === selectedKey) ?? null;

  const registerQuery = useAppData<RegisterStudent, 'array'>({
    key: ['teacher-attendance-register', activeSession?.id, selected?.key, attendanceDate],
    api: apiEndpoint.staffOps.attendanceRegister,
    queryParams:
      activeSession && selected
        ? {
            academicSessionId: activeSession.id,
            schoolClassId: selected.schoolClassId,
            classSectionId: selected.classSectionId,
            attendanceDate,
          }
        : undefined,
    responseType: 'array',
    enabled: Boolean(activeSession && selected),
  });

  const roster = useMemo(() => registerQuery.data ?? [], [registerQuery.data]);

  // Reset local marks whenever the class/date or fetched roster changes.
  useEffect(() => {
    const next: Record<string, TeacherAttendanceStatus> = {};
    for (const student of roster) {
      next[student.id] = normalizeAttendanceStatus(student.attendance?.status);
    }
    setMarks(next);
  }, [roster, selected?.key, attendanceDate]);

  const counts = useMemo(
    () =>
      countTeacherAttendanceStatuses(
        roster.map((student) => marks[student.id] ?? 'PRESENT'),
      ),
    [roster, marks],
  );

  function markAllPresent() {
    const next: Record<string, TeacherAttendanceStatus> = {};
    for (const student of roster) {
      next[student.id] = 'PRESENT';
    }
    setMarks(next);
  }

  async function handleSyncDrafts() {
    setSyncingDrafts(true);
    try {
      const result = await syncOfflineDrafts('attendance-register', (item) =>
        apiRequest(item.endpoint, {
          method: item.method,
          body: JSON.stringify(item.payload),
        }),
      );
      refreshPendingCount();
      if (result.synced > 0) {
        await registerQuery.refetch();
        showToast({
          message: t('Synced {{count}} offline draft(s).', { count: result.synced }),
          type: 'success',
        });
      }
      if (result.failed > 0) {
        showToast({
          message: t('{{count}} draft(s) still waiting to sync.', {
            count: result.failed,
          }),
          type: 'error',
        });
      }
    } finally {
      setSyncingDrafts(false);
    }
  }

  async function handleSave() {
    if (!activeSession || !selected || !roster.length) return;
    const payload = {
      academicSessionId: activeSession.id,
      schoolClassId: selected.schoolClassId,
      classSectionId: selected.classSectionId,
      attendanceDate,
      records: roster.map((student) => ({
        studentId: student.id,
        status: marks[student.id] ?? 'PRESENT',
      })),
    };
    setSaving(true);
    try {
      await apiRequest(apiEndpoint.staffOps.attendanceRegister, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await registerQuery.refetch();
      showToast({
        message: t('Attendance saved for {{date}}.', { date: attendanceDate }),
        type: 'success',
      });
    } catch (error) {
      if (isLikelyNetworkError(error)) {
        await saveOfflineDraft({
          id: `att-${selected.key}-${attendanceDate}`,
          kind: 'attendance-register',
          label: `${selected.label} · ${attendanceDate}`,
          endpoint: apiEndpoint.staffOps.attendanceRegister,
          method: 'POST',
          payload,
        });
        refreshPendingCount();
        showToast({
          message: t('Offline — saved locally. Tap Sync Now when back online.'),
          type: 'info',
        });
      } else {
        showToast({
          message:
            error instanceof Error
              ? error.message
              : t('Could not save attendance. Please try again.'),
          type: 'error',
        });
      }
    } finally {
      setSaving(false);
    }
  }

  const statusButton = (
    studentId: string,
    status: TeacherAttendanceStatus,
    label: string,
    activeClass: string,
  ) => {
    const active = (marks[studentId] ?? 'PRESENT') === status;
    return (
      <Pressable
        key={status}
        onPress={() => setMarks((prev) => ({ ...prev, [studentId]: status }))}
        className={`flex-1 items-center rounded-full border py-1.5 ${
          active
            ? activeClass
            : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
        }`}
      >
        <Text
          numberOfLines={1}
          className={`text-[10.5px] font-semibold ${
            active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
          }`}
        >
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View className="gap-3">
      <OfflineDraftBanner
        count={pendingCount}
        syncing={syncingDrafts}
        onSync={() => void handleSyncDrafts()}
      />
      <AppCard className="gap-3">
        <View className="flex-row items-center justify-between gap-2">
          <Pressable
            onPress={() => setAttendanceDate((d) => shiftYmd(d, -1))}
            accessibilityRole="button"
            accessibilityLabel={t('Previous day')}
            className="h-9 w-9 items-center justify-center rounded-full bg-primary-soft dark:bg-white/10"
          >
            <ChevronLeft size={16} color={PORTAL_COLORS.primary} />
          </Pressable>
          <View className="items-center">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
              {t('Attendance date')}
            </Text>
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {attendanceDate}
            </Text>
          </View>
          <Pressable
            disabled={attendanceDate >= todayStr}
            onPress={() =>
              setAttendanceDate((d) => {
                const next = shiftYmd(d, 1);
                return next > todayStr ? todayStr : next;
              })
            }
            accessibilityRole="button"
            accessibilityLabel={t('Next day')}
            className={`h-9 w-9 items-center justify-center rounded-full bg-primary-soft dark:bg-white/10 ${
              attendanceDate >= todayStr ? 'opacity-40' : ''
            }`}
          >
            <ChevronRight size={16} color={PORTAL_COLORS.primary} />
          </Pressable>
        </View>
        {attendanceDate !== todayStr ? (
          <Pressable
            onPress={() => setAttendanceDate(todayStr)}
            className="self-center rounded-full bg-primary-soft px-3 py-1 dark:bg-white/10"
          >
            <Text className="text-[11px] font-semibold text-primary">
              {t('Jump to Today')}
            </Text>
          </Pressable>
        ) : null}

        {todayOptions.length > 0 && allOptions.length > todayOptions.length ? (
          <View className="flex-row gap-2">
            {([
              ['TODAY', t("Today's classes")],
              ['ALL', t('All my classes')],
            ] as const).map(([value, label]) => {
              const active = effectiveScope === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setScope(value)}
                  className={`flex-1 items-center rounded-xl border py-2 ${
                    active
                      ? 'border-primary bg-primary'
                      : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                    }`}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </AppCard>

      {!classOptions.length ? (
        <EmptyState emptyText={t('No assigned classes found in your timetable yet.')} />
      ) : (
        <>
          <View className="flex-row flex-wrap gap-2">
            {classOptions.map((option) => {
              const active = option.key === selectedKey;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setSelectedKey(option.key)}
                  className={`rounded-full border px-3.5 py-1.5 ${
                    active
                      ? 'border-primary bg-primary'
                      : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? 'text-white' : 'text-navy dark:text-slate-200'
                    }`}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {roster.length > 0 ? (
            <AppCard className="gap-2.5 py-3">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-1.5">
                  <ClipboardCheck size={15} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {roster.length} {t('students')}
                  </Text>
                </View>
                <Pressable
                  onPress={markAllPresent}
                  className="flex-row items-center gap-1 rounded-full bg-emerald-500/12 px-3 py-1"
                >
                  <CheckCheck size={13} color={PORTAL_COLORS.emerald} />
                  <Text className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                    {t('Mark All Present')}
                  </Text>
                </Pressable>
              </View>
              <View className="flex-row justify-between rounded-xl bg-canvas px-3 py-2 dark:bg-white/5">
                <Text className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                  P: {counts.PRESENT}
                </Text>
                <Text className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                  A: {counts.ABSENT}
                </Text>
                <Text className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                  L: {counts.LATE}
                </Text>
                <Text className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  E: {counts.EXCUSED}
                </Text>
              </View>
            </AppCard>
          ) : null}

          {registerQuery.isLoading ? (
            <EmptyState loading />
          ) : registerQuery.isError ? (
            <EmptyState
              error={registerQuery.error?.message ?? t('Could not load student register.')}
              onRetry={() => void registerQuery.refetch()}
            />
          ) : roster.length ? (
            roster.map((student) => (
              <AppCard key={student.id} className="gap-2.5 py-3">
                <View>
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {student.firstName} {student.lastName}
                  </Text>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    ID: {student.admissionNumber}
                  </Text>
                </View>
                <View className="flex-row gap-1.5">
                  {statusButton(student.id, 'PRESENT', t('Present'), 'border-emerald-600 bg-emerald-600')}
                  {statusButton(student.id, 'ABSENT', t('Absent'), 'border-rose-600 bg-rose-600')}
                  {statusButton(student.id, 'LATE', t('Late'), 'border-amber-600 bg-amber-600')}
                  {statusButton(student.id, 'EXCUSED', t('Excused'), 'border-sky-600 bg-sky-600')}
                </View>
              </AppCard>
            ))
          ) : (
            <EmptyState emptyText={t('No students found for this class.')} />
          )}

          <Pressable
            onPress={() => void handleSave()}
            disabled={saving || !roster.length || !activeSession}
            className={`items-center rounded-2xl py-3.5 ${
              saving || !roster.length || !activeSession
                ? 'bg-primary/45'
                : 'bg-primary active:opacity-85'
            }`}
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-sm font-bold text-white">
                {t('Save Attendance')}
              </Text>
            )}
          </Pressable>
        </>
      )}
    </View>
  );
}
