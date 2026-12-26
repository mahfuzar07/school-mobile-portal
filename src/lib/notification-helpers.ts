import type { AppRoute } from '@/stores/useMobileNavigationStore';
import type { PortalUserType } from '@/types/portal';

const VALID_ROUTES = new Set<string>([
  'home',
  'message',
  'calendar',
  'academic',
  'fees',
  'notices',
  'profile',
  'notifications',
  'settings',
  'attendance',
  'timetable',
  'results',
  'homework',
  'quizzes',
  'certificates',
  'learning',
  'leaves',
  'campus',
  'teacher-attendance',
  'teacher-homework',
  'teacher-leaves',
  'teacher-exams',
  'teacher-learning',
  'teacher-quizzes',
  'teacher-lesson-plans',
  'ptm',
  'teacher-ptm',
  'driver-gps',
  'ai-assistant',
  'admin-home',
]);

function asRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

/**
 * Resolves the destination screen route for a push or in-app notification
 * payload across Student, Parent, and Teacher accounts.
 */
export function resolveNotificationTargetRoute(
  input: unknown,
  userType?: PortalUserType | null,
): AppRoute | null {
  const root = asRecord(input);
  if (!root) return null;
  const nested = asRecord(root.metadata) ?? asRecord(root.data);
  const rawRoute =
    (typeof root.route === 'string' && root.route) ||
    (typeof nested?.route === 'string' && nested.route) ||
    null;
  if (rawRoute && VALID_ROUTES.has(rawRoute)) {
    return rawRoute as AppRoute;
  }

  const rawActionUrl =
    (typeof root.actionUrl === 'string' && root.actionUrl) ||
    (typeof nested?.actionUrl === 'string' && nested.actionUrl) ||
    null;
  if (rawActionUrl) {
    const cleaned = rawActionUrl.replace(/^\/+/, '').split('?')[0];
    if (cleaned && VALID_ROUTES.has(cleaned)) {
      return cleaned as AppRoute;
    }
  }

  const kind =
    (typeof root.kind === 'string' && root.kind) ||
    (typeof nested?.kind === 'string' && nested.kind) ||
    (typeof root.type === 'string' && root.type) ||
    (typeof nested?.type === 'string' && nested.type) ||
    '';

  const isTeacher = userType === 'TEACHER';

  switch (kind) {
    case 'EXAM_CREATED':
    case 'EXAM_SCHEDULE_ADDED':
      return isTeacher ? 'teacher-exams' : 'results';
    case 'RESULT_PUBLISHED':
      return 'results';
    case 'HOMEWORK_CREATED':
    case 'HOMEWORK_GRADED':
      return isTeacher ? 'teacher-homework' : 'homework';
    case 'QUIZ_PUBLISHED':
      return isTeacher ? 'teacher-quizzes' : 'quizzes';
    case 'NOTICE_PUBLISHED':
    case 'NOTICE':
      return 'notices';
    case 'LEAVE_CREATED':
    case 'LEAVE_REVIEWED':
      return isTeacher ? 'teacher-leaves' : 'leaves';
    case 'STUDENT_ATTENDANCE_ABSENT':
      return isTeacher ? 'teacher-attendance' : 'attendance';
    case 'PTM_BOOKING_CREATED':
    case 'PTM_BOOKING_CANCELLED':
      return 'teacher-ptm';
    case 'PTM_BOOKING_UPDATED':
      return 'ptm';
    case 'CHAT_MESSAGE':
    case 'INCOMING_CALL':
      return 'message';
    case 'PAYMENT':
      return 'fees';
    default:
      return null;
  }
}

export type ExaminationStatus = 'PUBLISHED' | 'ONGOING' | 'UPCOMING' | 'COMPLETED';

/**
 * Classifies an examination for Student/Parent badge display based on its date
 * window and whether results have been published for the student or exam.
 */
export function resolveExaminationStatus(
  exam: {
    startsOn: string;
    endsOn: string;
    isPublished?: boolean;
    results?: Array<{ id?: string }>;
  },
  now: Date = new Date(),
): ExaminationStatus {
  if (exam.isPublished || (Array.isArray(exam.results) && exam.results.length > 0)) {
    return 'PUBLISHED';
  }
  const todayStr = now.toISOString().slice(0, 10);
  const startStr = String(exam.startsOn).slice(0, 10);
  const endStr = String(exam.endsOn).slice(0, 10);
  if (todayStr < startStr) return 'UPCOMING';
  if (todayStr > endStr) return 'COMPLETED';
  return 'ONGOING';
}
