export type PortalUserType = 'STUDENT' | 'PARENT' | 'TEACHER' | 'ADMIN';

export interface LinkedStudent {
  relation: string;
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  };
}

export interface MobileUser {
  id: string;
  tenantId?: string;
  phone: string | null;
  email: string | null;
  firstName?: string;
  lastName?: string | null;
  employeeIDCard?: string;
  type: PortalUserType;
  isVerified: boolean;
  isSchoolOwner?: boolean;
  teacherProfile?: {
    id: string;
    teacherCode?: string;
    department?: string | null;
    status: string;
  } | null;
  permissions?: string[];
  studentProfile?: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  } | null;
  parentProfile?: {
    id: string;
    fullName: string;
    phone: string | null;
    students: LinkedStudent[];
  } | null;
}

export interface PortalOverview {
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    photoUrl: string | null;
    dateOfBirth: string | null;
    admittedAt: string;
  } | null;
  activeEnrollment: {
    id: string;
    startsOn: string;
    academicSession: { id: string; name: string };
    schoolClass: { id: string; name: string };
    classSection: { id: string; name: string };
  } | null;
  attendanceSummary: Array<{ status: string; count: number }>;
  openInvoiceCount: number;
  latestNotices: Array<{
    id: string;
    title: string;
    content?: string;
    type: 'NOTICE' | 'EVENT';
    publishedAt: string | null;
    startsAt: string | null;
    attachmentUrl?: string | null;
    attachmentName?: string | null;
    attachmentMimeType?: string | null;
    attachmentSizeBytes?: number | null;
  }>;
}

export interface StudentPortalProfile {
  id: string;
  admissionNumber: string;
  firstName: string;
  lastName: string;
  photoUrl: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  bloodGroup: string | null;
  religion: string | null;
  nationality: string | null;
  birthRegNumber: string | null;
  presentAddress: string | null;
  permanentAddress: string | null;
  admittedAt: string;
  status: string;
  medicalProfile?: {
    bloodGroup: string | null;
    allergies: string | null;
    chronicConditions: string | null;
    medications: string | null;
    emergencyNotes: string | null;
    physicianName: string | null;
    physicianPhone: string | null;
  } | null;
  parents: Array<{
    relation: string;
    parent: { fullName: string; phone: string | null; email: string | null };
  }>;
  emergencyContacts: Array<{
    id: string;
    fullName: string;
    relation: string;
    phone: string;
    priority: number;
    canPickup: boolean;
  }>;
  documents: Array<{
    id: string;
    documentType: string;
    title: string;
    mimeType: string | null;
    uploadedAt: string;
    isVerified: boolean;
  }>;
  certificates: Array<{
    id: string;
    certificateNumber: string;
    issuedAt: string;
    studentEnrollment: {
      schoolClass: { name: string };
      academicSession: { name: string };
    };
  }>;
  disciplinaryRecords: Array<{
    id: string;
    incidentDate: string;
    severity: string;
    summary: string;
    actionTaken: string | null;
  }>;
  enrollments: Array<{
    id: string;
    status: string;
    startsOn: string;
    endsOn: string | null;
    rollNumber: number | null;
    academicSession: { name: string };
    schoolClass: { name: string };
    classSection: { name: string };
    academicGroup: { name: string } | null;
  }>;
}

export interface PublicSchoolNotice {
  id: string;
  title: string;
  content: string;
  type: 'NOTICE' | 'EVENT';
  publishedAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
}

export interface ChatTeacher {
  id: string;
  teacherCode: string;
  firstName: string;
  lastName: string | null;
  department: string | null;
  qualification: string | null;
}

export interface SchoolConversation {
  id: string;
  teacherId: string;
  studentId: string;
  participantUserId: string;
  lastMessageText: string | null;
  lastMessageAt: string | null;
  teacher: {
    id: string;
    firstName: string;
    lastName: string | null;
    department: string | null;
    teacherCode: string;
  };
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  };
}

export interface SchoolMessage {
  id: string;
  conversationId: string;
  senderType: 'TEACHER' | 'STUDENT' | 'PARENT';
  senderId: string;
  body: string;
  createdAt: string;
}

export interface ParentChildSummary {
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
    photoUrl: string | null;
  };
  classLabel: string | null;
  todayStatus: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | null;
  attendancePct: number | null;
  openInvoiceCount: number;
  pendingHomeworkCount: number;
}

export interface ClassPeriodOption {
  id: string;
  campusId: string;
  name: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  isBreak: boolean;
}
