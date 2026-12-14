export type AuthRole = 'STUDENT' | 'PARENT' | 'TEACHER';

export const AUTH_ROLE_LABELS: Record<AuthRole, string> = {
  STUDENT: 'Student',
  PARENT: 'Parent',
  TEACHER: 'Teacher',
};
