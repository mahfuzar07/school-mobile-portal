import type { PortalUserType, SchoolConversation } from '../types/portal';

export function isCommunicationServerError(error: unknown): boolean {
  if (!error) return false;
  if (typeof error === 'object') {
    const rec = error as { status?: unknown; message?: unknown };
    if (typeof rec.status === 'number' && (rec.status >= 500 || rec.status === 404)) {
      return true;
    }
    if (typeof rec.message === 'string') {
      return /Request failed \((5\d\d|404)\)|does not exist|Internal server error/i.test(
        rec.message,
      );
    }
  }
  if (typeof error === 'string') {
    return /Request failed \((5\d\d|404)\)|does not exist|Internal server error/i.test(error);
  }
  return false;
}

export function getLegacyConversationPeerInfo(
  conv: SchoolConversation,
  userType?: PortalUserType | null,
): { name: string; subtitle: string } {
  if (userType === 'TEACHER') {
    const name = `${conv.student.firstName} ${conv.student.lastName ?? ''}`.trim() || 'Student';
    const subtitle = conv.student.admissionNumber
      ? `ID: ${conv.student.admissionNumber}`
      : 'Student';
    return { name, subtitle };
  }
  const name = `${conv.teacher.firstName} ${conv.teacher.lastName ?? ''}`.trim() || 'Teacher';
  const subtitle = conv.teacher.department ?? conv.teacher.teacherCode ?? 'Teacher';
  return { name, subtitle };
}
