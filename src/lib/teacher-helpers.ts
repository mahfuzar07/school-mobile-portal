import type { TeacherTimetableSlot } from '../types/portal';

export type TeacherAttendanceStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';

export const TEACHER_DAY_ORDER: TeacherTimetableSlot['dayOfWeek'][] = [
  'SATURDAY',
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
];

const JS_DAY_TO_ENUM: TeacherTimetableSlot['dayOfWeek'][] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

export function getDayEnumFromDate(date: Date = new Date()): TeacherTimetableSlot['dayOfWeek'] {
  return JS_DAY_TO_ENUM[date.getDay()] ?? 'SUNDAY';
}

export function formatYmd(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function shiftYmd(ymd: string, deltaDays: number): string {
  const parts = ymd.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return formatYmd(new Date());
  }
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function isValidYmd(ymd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const date = new Date(`${ymd}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === ymd;
}

export function normalizeAttendanceStatus(
  raw: string | null | undefined,
): TeacherAttendanceStatus {
  if (raw === 'ABSENT' || raw === 'LATE' || raw === 'EXCUSED') {
    return raw;
  }
  return 'PRESENT';
}

export function countTeacherAttendanceStatuses(
  statuses: TeacherAttendanceStatus[],
): Record<TeacherAttendanceStatus, number> {
  const counts: Record<TeacherAttendanceStatus, number> = {
    PRESENT: 0,
    ABSENT: 0,
    LATE: 0,
    EXCUSED: 0,
  };
  for (const status of statuses) {
    counts[status] += 1;
  }
  return counts;
}

export interface TeacherClassOption {
  key: string;
  schoolClassId: string;
  classSectionId: string;
  className: string;
  sectionName: string;
  label: string;
}

export function deriveTeacherClassOptions(
  slots: Array<{
    dayOfWeek: string;
    schoolClass?: { id: string; name: string };
    classSection?: { id: string; name: string };
  }>,
  filterDay?: string | null,
): TeacherClassOption[] {
  const seen = new Map<string, TeacherClassOption>();
  for (const slot of slots) {
    if (filterDay && slot.dayOfWeek !== filterDay) continue;
    const schoolClassId = slot.schoolClass?.id;
    const classSectionId = slot.classSection?.id;
    if (!schoolClassId || !classSectionId) continue;
    const key = `${schoolClassId}|${classSectionId}`;
    if (!seen.has(key)) {
      const className = slot.schoolClass?.name ?? '';
      const sectionName = slot.classSection?.name ?? '';
      seen.set(key, {
        key,
        schoolClassId,
        classSectionId,
        className,
        sectionName,
        label: [className, sectionName].filter(Boolean).join(' · '),
      });
    }
  }
  return [...seen.values()];
}

export interface TeacherSubjectAssignmentOption {
  key: string;
  academicSessionId?: string;
  schoolClassId: string;
  classSectionId?: string;
  schoolSubjectId: string;
  className: string;
  sectionName?: string;
  subjectName: string;
  label: string;
}

export function deriveTeacherSubjectOptions(
  slots: Array<{
    academicSessionId?: string;
    schoolClass?: { id: string; name: string };
    classSection?: { id: string; name: string };
    schoolSubject?: { id: string; name: string };
  }>,
): TeacherSubjectAssignmentOption[] {
  const seen = new Map<string, TeacherSubjectAssignmentOption>();
  for (const slot of slots) {
    const schoolClassId = slot.schoolClass?.id;
    const schoolSubjectId = slot.schoolSubject?.id;
    if (!schoolClassId || !schoolSubjectId) continue;
    const classSectionId = slot.classSection?.id;
    const key = `${schoolClassId}|${classSectionId ?? ''}|${schoolSubjectId}`;
    if (!seen.has(key)) {
      const className = slot.schoolClass?.name ?? '';
      const sectionName = slot.classSection?.name;
      const subjectName = slot.schoolSubject?.name ?? '';
      const sectionPart = sectionName ? ` (${sectionName})` : '';
      seen.set(key, {
        key,
        academicSessionId: slot.academicSessionId,
        schoolClassId,
        classSectionId,
        schoolSubjectId,
        className,
        sectionName,
        subjectName,
        label: `${subjectName} · ${className}${sectionPart}`,
      });
    }
  }
  return [...seen.values()];
}
