import { useTranslation } from 'react-i18next';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, View } from 'react-native';
import { ClipboardCheck } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { PORTAL_COLORS } from '@/theme/tokens';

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

type AttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE';

const DAY_NAMES = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];

function todayYmd(): string {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * Today's attendance taking for the signed-in teacher. Class/section
 * choices are derived from the teacher's own timetable slots, and the
 * register endpoints re-check teacher section scope on the server.
 */
export default function TeacherAttendancePanel({ slots }: { slots: TeacherSlotLike[] }) {
  const { t } = useTranslation();
  const attendanceDate = todayYmd();
  const todayDay = DAY_NAMES[new Date().getDay()];
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [marks, setMarks] = useState<Record<string, AttendanceStatus>>({});
  const [saving, setSaving] = useState(false);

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

  const classOptions = useMemo(() => {
    const seen = new Map<string, { key: string; schoolClassId: string; classSectionId: string; label: string }>();
    for (const slot of slots) {
      if (slot.dayOfWeek !== todayDay) continue;
      const classId = slot.schoolClass?.id;
      const sectionId = slot.classSection?.id;
      if (!classId || !sectionId) continue;
      const key = `${classId}|${sectionId}`;
      if (!seen.has(key)) {
        seen.set(key, {
          key,
          schoolClassId: classId,
          classSectionId: sectionId,
          label: `${slot.schoolClass?.name ?? ''} · ${slot.classSection?.name ?? ''}`,
        });
      }
    }
    return [...seen.values()];
  }, [slots, todayDay]);

  useEffect(() => {
    if (!selectedKey && classOptions.length) {
      setSelectedKey(classOptions[0].key);
    }
    if (selectedKey && !classOptions.some((o) => o.key === selectedKey)) {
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

  useEffect(() => {
    if (!roster.length) return;
    setMarks((prev) => {
      const next: Record<string, AttendanceStatus> = { ...prev };
      for (const student of roster) {
        if (!next[student.id]) {
          const existing = student.attendance?.status;
          next[student.id] =
            existing === 'ABSENT' || existing === 'LATE' || existing === 'EXCUSED'
              ? existing === 'EXCUSED'
                ? 'ABSENT'
                : existing
              : 'PRESENT';
        }
      }
      return next;
    });
  }, [roster]);

  const handleSave = async () => {
    if (!activeSession || !selected || !roster.length) return;
    setSaving(true);
    try {
      await apiRequest(
        apiEndpoint.staffOps.attendanceRegister,
        {
          method: 'POST',
          body: JSON.stringify({
            academicSessionId: activeSession.id,
            schoolClassId: selected.schoolClassId,
            classSectionId: selected.classSectionId,
            attendanceDate,
            records: roster.map((student) => ({
              studentId: student.id,
              status: marks[student.id] ?? 'PRESENT',
            })),
          }),
        },
        false,
      );
      await registerQuery.refetch();
      Alert.alert(t('Attendance Saved'), t('Today attendance has been recorded.'));
    } catch (error) {
      Alert.alert(
        t('Attendance Failed'),
        error instanceof Error ? error.message : t('Could not save attendance. Please try again.'),
      );
    } finally {
      setSaving(false);
    }
  };

  if (!classOptions.length && !registerQuery.isLoading) {
    return (
      <View className="gap-2 pt-2">
        <View className="flex-row items-center gap-1.5">
          <ClipboardCheck size={15} color={PORTAL_COLORS.primary} />
          <Text className="text-sm font-bold text-navy dark:text-slate-100">{t('Take Attendance')}</Text>
        </View>
        <EmptyState emptyText={t('No classes scheduled for today.')} />
      </View>
    );
  }

  const statusButton = (studentId: string, status: AttendanceStatus, label: string, activeClass: string) => {
    const active = (marks[studentId] ?? 'PRESENT') === status;
    return (
      <Pressable
        key={status}
        onPress={() => setMarks((prev) => ({ ...prev, [studentId]: status }))}
        className={`rounded-full border px-2.5 py-1 ${active ? activeClass : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'}`}
      >
        <Text className={`text-[11px] font-semibold ${active ? 'text-white' : 'text-navy-muted dark:text-slate-300'}`}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View className="gap-2 pt-2">
      <View className="flex-row items-center gap-1.5">
        <ClipboardCheck size={15} color={PORTAL_COLORS.primary} />
        <Text className="text-sm font-bold text-navy dark:text-slate-100">{t('Take Attendance')}</Text>
        <Text className="text-[11px] text-navy-muted dark:text-slate-400">{attendanceDate}</Text>
      </View>

      <View className="flex-row flex-wrap gap-2">
        {classOptions.map((option) => {
          const active = option.key === selectedKey;
          return (
            <Pressable
              key={option.key}
              onPress={() => setSelectedKey(option.key)}
              className={`rounded-full border px-3 py-1.5 ${active ? 'border-primary bg-primary' : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'}`}
            >
              <Text className={`text-xs font-semibold ${active ? 'text-white' : 'text-navy dark:text-slate-200'}`}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {registerQuery.isLoading ? (
        <EmptyState loading />
      ) : roster.length ? (
        roster.map((student) => (
          <AppCard key={student.id} className="gap-2">
            <View className="flex-row items-center justify-between">
              <View>
                <Text className="text-sm font-bold text-navy dark:text-slate-100">
                  {student.firstName} {student.lastName}
                </Text>
                <Text className="text-[11px] text-navy-muted dark:text-slate-400">{student.admissionNumber}</Text>
              </View>
            </View>
            <View className="flex-row gap-2">
              {statusButton(student.id, 'PRESENT', t('Present'), 'border-emerald-600 bg-emerald-600')}
              {statusButton(student.id, 'ABSENT', t('Absent'), 'border-rose-600 bg-rose-600')}
              {statusButton(student.id, 'LATE', t('Late'), 'border-amber-600 bg-amber-600')}
            </View>
          </AppCard>
        ))
      ) : (
        <EmptyState emptyText={t('No students found for this class today.')} />
      )}

      <Pressable
        onPress={() => void handleSave()}
        disabled={saving || !roster.length || !activeSession}
        className={`items-center rounded-xl py-3 ${saving || !roster.length ? 'bg-primary/50' : 'bg-primary'}`}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text className="text-sm font-bold text-white">{t('Save Attendance')}</Text>
        )}
      </Pressable>
    </View>
  );
}
