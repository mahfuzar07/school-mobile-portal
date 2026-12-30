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

export interface PortalExamResultSubject {
  id: string;
  subjectRole: string;
  obtainedMarks: string | number;
  maxMarks: string | number;
  percentage: string | number;
  gradePoint: string | number;
  letterGrade: string;
  passed: boolean;
  isAbsent: boolean;
  isExempted: boolean;
  graceMarks: string | number;
  schoolSubject: { id: string; name: string; code: string | null };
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
  subjects?: PortalExamResultSubject[];
}

export interface PortalSyllabusItem {
  id: string;
  title: string;
  description: string | null;
  attachmentUrl: string | null;
  sortOrder: number;
  completedAt: string | null;
  schoolSubject: { id: string; name: string; code: string | null };
}

export interface PortalStudyMaterial {
  id: string;
  title: string;
  description: string | null;
  fileUrl: string;
  materialType: 'PDF' | 'NOTES' | 'VIDEO_LINK' | 'SLIDES' | string;
  createdAt: string;
  schoolSubject: { id: string; name: string; code: string | null };
}

export interface PortalLearningResponse {
  syllabus: PortalSyllabusItem[];
  materials: PortalStudyMaterial[];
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

export interface PortalExamSchedule {
  id: string;
  examDate: string;
  startTime: string | null;
  endTime: string | null;
  writtenMax: string | number;
  mcqMax: string | number;
  practicalMax: string | number;
  passMarks: string | number;
  schoolSubject: { id: string; name: string; code: string | null };
  schoolRoom: { id: string; name: string; code: string | null } | null;
}

export interface PortalExamination {
  id: string;
  name: string;
  examType: string;
  startsOn: string;
  endsOn: string;
  isFinalExam: boolean;
  isPublished: boolean;
  publishedAt: string | null;
  academicSession?: { id: string; name: string } | null;
  academicTerm?: { id: string; name: string } | null;
  schedules: PortalExamSchedule[];
  results: Array<{
    id: string;
    gpa: string | number;
    letterGrade: string;
    percentage: string | number;
    passed: boolean;
    publishedAt: string;
  }>;
}

export interface PortalCalendarEvent {
  id: string;
  title: string;
  description: string | null;
  startsOn: string;
  endsOn: string | null;
  eventType: string;
  isHoliday: boolean;
  affectsAttendance: boolean;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  academicSession?: { id: string; name: string } | null;
}

export interface PortalPeriodAttendanceRecord {
  id: string;
  attendanceDate: string;
  status: 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED';
  note: string | null;
  schoolSubject: { id: string; name: string; code: string | null };
  classPeriod: {
    id: string;
    name: string;
    periodNumber: number;
    startTime: string;
    endTime: string;
  };
}

export interface PortalResultRecheck {
  id: string;
  publishedExamResultId: string;
  reason: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';
  requestedAt: string;
  reviewedAt: string | null;
  reviewNote: string | null;
  schoolSubject: { id: string; name: string } | null;
  examination: { id: string; name: string };
}

export interface AiTutorResponse {
  configured: boolean;
  answer: string;
}

export interface AiProgressInsightResponse {
  configured: boolean;
  aiEnhanced: boolean;
  summary: string;
  metrics: {
    attendancePct: number | null;
    latestGpa: number | null;
    latestGrade: string | null;
    strongSubjects: Array<{ name: string; avgPct: number }>;
    needsFocusSubjects: Array<{ name: string; avgPct: number }>;
  };
}

export interface TeacherAiAssistantResponse {
  configured: boolean;
  content: string;
}

export interface PortalTextbook {
  id: string;
  academicYear: number;
  curriculumType: string;
  classGrade: number;
  classLabel: string;
  version: 'BANGLA' | 'ENGLISH' | string;
  stream: string;
  subjectName: string;
  subjectNameBn: string | null;
  title: string;
  titleBn: string | null;
  coverUrl: string | null;
  autoCoverUrl?: string | null;
  resolvedCoverUrl?: string | null;
  pdfUrl: string;
  sourceUrl: string | null;
  embedUrl: string;
  downloadUrl: string;
  isGoogleDrive: boolean;
  pageCount: number | null;
  fileSizeMb: number | null;
  sortOrder: number;
}

export interface TextbookGradeCount {
  classGrade: number;
  classLabel: string;
  count: number;
}

export interface PortalTextbooksResponse {
  curriculumType: string;
  studentClassName: string | null;
  recommendedClassGrade: number | null;
  gradeCounts: TextbookGradeCount[];
  books: PortalTextbook[];
}
