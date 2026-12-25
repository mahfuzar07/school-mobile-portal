import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import type {
  PortalAttendanceRecord,
  PortalCertificate,
  PortalExamResult,
  PortalFeeInvoice,
  PortalHomeworkItem,
  PortalOverview,
  PortalQuiz,
  PortalTimetableSlot,
} from '@/types/portal';
import { useAppData } from './use-appdata';

function studentQuery(studentId: string | null | undefined) {
  return studentId ? { studentId } : undefined;
}

export function usePortalOverview() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalOverview, 'single'>({
    key: ['portal-overview', selectedStudentId],
    api: apiEndpoint.portal.overview,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'single',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalAttendance() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalAttendanceRecord, 'array'>({
    key: ['portal-attendance', selectedStudentId],
    api: apiEndpoint.portal.attendance,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalResults() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalExamResult, 'array'>({
    key: ['portal-results', selectedStudentId],
    api: apiEndpoint.portal.results,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalFees() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalFeeInvoice, 'array'>({
    key: ['portal-fees', selectedStudentId],
    api: apiEndpoint.portal.fees,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalHomework() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalHomeworkItem, 'array'>({
    key: ['portal-homework', selectedStudentId],
    api: apiEndpoint.portal.homework,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalQuizzes() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalQuiz, 'array'>({
    key: ['portal-quizzes', selectedStudentId],
    api: apiEndpoint.portal.quizzes,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalCertificates() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalCertificate, 'array'>({
    key: ['portal-certificates', selectedStudentId],
    api: apiEndpoint.portal.certificates,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalTimetable() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalTimetableSlot, 'array'>({
    key: ['portal-timetable', selectedStudentId],
    api: apiEndpoint.portal.timetable,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
    staleTime: 5 * 60 * 1000,
  });
}
