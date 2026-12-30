import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import type {
  ParentChildSummary,
  PortalAttendanceRecord,
  PortalCalendarEvent,
  PortalCampusServices,
  PortalCertificate,
  PortalExamination,
  PortalExamResult,
  PortalFeeInvoice,
  PortalHomeworkItem,
  PortalLearningResponse,
  PortalLeaveApplication,
  PortalOverview,
  PortalPeriodAttendanceRecord,
  PortalQuiz,
  PortalResultRecheck,
  PortalTextbooksResponse,
  PortalTimetableSlot,
  PortalTransportLiveResponse,
  PtmPortalBooking,
  PtmPortalSlot,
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

export function usePortalLearning() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalLearningResponse, 'single'>({
    key: ['portal-learning', selectedStudentId],
    api: apiEndpoint.portal.learning,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'single',
    enabled: Boolean(selectedStudentId),
    staleTime: 2 * 60 * 1000,
  });
}

export function usePortalLeaves() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalLeaveApplication, 'array'>({
    key: ['portal-leaves', selectedStudentId],
    api: apiEndpoint.portal.leaves,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalCampusServices() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalCampusServices, 'single'>({
    key: ['portal-campus-services', selectedStudentId],
    api: apiEndpoint.portal.campusServices,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'single',
    enabled: Boolean(selectedStudentId),
    staleTime: 2 * 60 * 1000,
  });
}

export function usePortalExaminations() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalExamination, 'array'>({
    key: ['portal-examinations', selectedStudentId],
    api: apiEndpoint.portal.examinations,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalCalendar() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalCalendarEvent, 'array'>({
    key: ['portal-calendar', selectedStudentId],
    api: apiEndpoint.portal.calendar,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
    staleTime: 2 * 60 * 1000,
  });
}

export function usePortalPeriodAttendance() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalPeriodAttendanceRecord, 'array'>({
    key: ['portal-period-attendance', selectedStudentId],
    api: apiEndpoint.portal.periodAttendance,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalRechecks() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalResultRecheck, 'array'>({
    key: ['portal-rechecks', selectedStudentId],
    api: apiEndpoint.portal.rechecks,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function useParentChildrenSummary() {
  const user = useAuthStore((s) => s.user);
  const isParent = user?.type === 'PARENT';
  return useAppData<ParentChildSummary, 'array'>({
    key: ['portal-children-summary', user?.id],
    api: apiEndpoint.portal.childrenSummary,
    responseType: 'array',
    enabled: isParent,
  });
}

export function usePortalTransportLive(enabled = true) {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PortalTransportLiveResponse | null, 'single'>({
    key: ['portal-transport-live', selectedStudentId],
    api: apiEndpoint.portal.transportLive,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'single',
    enabled: Boolean(selectedStudentId) && enabled,
    staleTime: 10 * 1000,
  });
}

export function usePortalPtmSlots() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PtmPortalSlot, 'array'>({
    key: ['portal-ptm-slots', selectedStudentId],
    api: apiEndpoint.portal.ptmSlots,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalPtmBookings() {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  return useAppData<PtmPortalBooking, 'array'>({
    key: ['portal-ptm-bookings', selectedStudentId],
    api: apiEndpoint.portal.ptmBookings,
    queryParams: studentQuery(selectedStudentId),
    responseType: 'array',
    enabled: Boolean(selectedStudentId),
  });
}

export function usePortalTextbooks(filters: {
  classGrade?: number | null;
  version?: 'ALL' | 'BANGLA' | 'ENGLISH';
  search?: string;
}) {
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const queryParams: Record<string, string> = {};
  if (selectedStudentId) queryParams.studentId = selectedStudentId;
  if (filters.classGrade !== null && filters.classGrade !== undefined) {
    queryParams.classGrade = String(filters.classGrade);
  }
  if (filters.version && filters.version !== 'ALL') {
    queryParams.version = filters.version;
  }
  if (filters.search?.trim()) {
    queryParams.search = filters.search.trim();
  }
  return useAppData<PortalTextbooksResponse, 'single'>({
    key: [
      'portal-textbooks',
      selectedStudentId,
      filters.classGrade ?? 'ALL',
      filters.version ?? 'ALL',
      filters.search?.trim() ?? '',
    ],
    api: apiEndpoint.portal.textbooks,
    queryParams: Object.keys(queryParams).length ? queryParams : undefined,
    responseType: 'single',
    enabled: Boolean(selectedStudentId),
    staleTime: 2 * 60 * 1000,
  });
}
