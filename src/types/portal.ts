export type PortalUserType = 'STUDENT' | 'PARENT' | 'TEACHER';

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

export interface PortalAttendanceRecord {
  id: string;
  attendanceDate: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  checkInAt: string | null;
  checkOutAt: string | null;
  isLate: boolean;
  isEarlyLeave: boolean;
  isMissingPunch: boolean;
  source: string;
  note: string | null;
}

export interface PortalTimetableSlot {
  id: string;
  dayOfWeek:
    | 'SATURDAY'
    | 'SUNDAY'
    | 'MONDAY'
    | 'TUESDAY'
    | 'WEDNESDAY'
    | 'THURSDAY'
    | 'FRIDAY';
  startTime: string;
  endTime: string;
  schoolSubject: { id: string; name: string; code: string };
  teacher: {
    id: string;
    firstName: string;
    lastName: string | null;
    teacherCode: string;
  } | null;
  schoolRoom: { id: string; name: string; code: string | null } | null;
}

export interface PortalCertificate {
  id: string;
  certificateNumber: string;
  verificationCode: string;
  type: string;
  issuedAt: string;
  payloadSnapshot?: unknown;
  academicSession: { id: string; name: string } | null;
  examination: { id: string; name: string; examType?: string } | null;
}

export interface PortalQuizQuestionItem {
  id: string;
  questionText: string;
  questionType: string;
  optionsJson: unknown;
  marks: number;
}

export interface PortalQuizQuestion {
  id: string;
  questionBankItemId?: string;
  sortOrder: number;
  marksOverride: number | null;
  questionItem: PortalQuizQuestionItem;
}

export interface PortalQuizAttempt {
  id: string;
  scoreObtained: string | number;
  maxScore: string | number;
  submittedAt: string | null;
}

export interface PortalQuiz {
  id: string;
  title: string;
  instructions: string | null;
  durationMinutes: number;
  isPublished: boolean;
  schoolSubject: { id: string; name: string };
  questions: PortalQuizQuestion[];
  attempts: PortalQuizAttempt[];
}

export interface PortalExamResult {
  id: string;
  totalMarksObtained: string | number;
  totalMaxMarks: string | number;
  percentage: string | number;
  gpa: string | number;
  letterGrade: string;
  passed: boolean;
  meritPosition: number | null;
  version: number;
  publishedAt: string;
  examination: { id: string; name: string };
  schoolClass: { id: string; name: string };
}

export interface PortalFeeInvoice {
  id: string;
  invoiceNumber: string;
  status: 'ISSUED' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
  issueDate: string | null;
  issuedAt: string | null;
  academicSession: { id: string; name: string };
  schoolClass: { id: string; name: string };
  lines: Array<{
    id: string;
    feeTypeName: string;
    amount: string | number;
    dueDate: string;
  }>;
  receipts: Array<{
    id: string;
    receiptNumber: string;
    amount: string | number;
    receivedAt: string;
    paymentMethod: string;
  }>;
}

export interface PortalHomeworkItem {
  id: string;
  title: string;
  instructions: string;
  dueDate: string;
  maxMarks: number | null;
  attachmentUrl: string | null;
  schoolSubject: { id: string; name: string; code: string };
  submissions?: Array<{
    id: string;
    submittedAt: string;
    marksAwarded: number | null;
    feedback: string | null;
  }>;
}

export interface FeeGatewayMethod {
  id: string;
  code: string;
  name: string;
  provider: string | null;
}

export interface PublicSchoolNotice {
  id: string;
  title: string;
  content: string;
  type: 'NOTICE' | 'EVENT';
  publishedAt: string | null;
  startsAt: string | null;
  endsAt: string | null;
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
