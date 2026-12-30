import type { PortalTimetableSlot } from './portal-academics';
import type {
  LeaveCategoryType,
  LeaveStatusType,
  PtmBookingStatus,
  PtmTeacherSummary,
  VehicleLiveLocation,
} from './portal-campus';

export interface TeacherTimetableSlot {
  id: string;
  dayOfWeek: PortalTimetableSlot['dayOfWeek'];
  startTime: string;
  endTime: string;
  academicSessionId?: string;
  schoolClass?: { id: string; name: string };
  classSection?: { id: string; name: string };
  schoolSubject?: { id: string; name: string; code?: string | null };
  schoolRoom?: { id: string; name: string; code?: string | null } | null;
}

export interface TeacherHomeworkItem {
  id: string;
  title: string;
  instructions: string;
  dueDate: string;
  maxMarks: number | null;
  attachmentUrl: string | null;
  academicSessionId?: string;
  schoolClassId?: string;
  classSectionId?: string | null;
  schoolSubjectId?: string;
  schoolClass?: { id: string; name: string };
  classSection?: { id: string; name: string } | null;
  schoolSubject?: { id: string; name: string; code?: string | null };
  _count?: { submissions: number };
}

export interface TeacherHomeworkSubmission {
  id: string;
  assignmentId: string;
  studentId: string;
  submissionText: string | null;
  attachmentUrl: string | null;
  submittedAt: string;
  marksAwarded: number | null;
  feedback: string | null;
  gradedAt: string | null;
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  };
}

export interface TeacherLeaveItem {
  id: string;
  subjectType: 'STUDENT' | 'EMPLOYEE' | string;
  studentId: string | null;
  employeeId: string | null;
  category: LeaveCategoryType;
  startsOn: string;
  endsOn: string;
  totalDays: number;
  reason: string;
  status: LeaveStatusType;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
  student?: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  } | null;
  employee?: {
    id: string;
    employeeIDCard: string;
    firstName: string;
    lastName: string | null;
  } | null;
}

export interface TeacherExamination {
  id: string;
  name: string;
  examType?: string | null;
  startsOn?: string;
  endsOn?: string;
  isPublished?: boolean;
  academicSessionId?: string;
  academicSession?: { id: string; name: string };
}

export interface TeacherExamSchedule {
  id: string;
  examinationId: string;
  schoolClassId: string;
  schoolSubjectId: string;
  examDate: string;
  startTime?: string | null;
  endTime?: string | null;
  writtenMax: number;
  mcqMax: number;
  practicalMax: number;
  passMarks: number;
  schoolClass?: { id: string; name: string };
  schoolSubject?: { id: string; name: string; code?: string | null };
  schoolRoom?: { id: string; name: string } | null;
  _count?: { marks: number };
}

export interface TeacherMarkSheetEntry {
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  };
  mark: {
    id: string;
    writtenMarks: number;
    mcqMarks: number;
    practicalMarks: number;
    isAbsent: boolean;
    isExempted: boolean;
    graceMarks: number;
    remarks: string | null;
  } | null;
  recheckStatus?: string | null;
}

export interface TeacherMarkSheetResponse {
  schedule: {
    id: string;
    schoolClassId: string;
    writtenMax: number;
    mcqMax: number;
    practicalMax: number;
    passMarks: number;
    isPublished: boolean;
  };
  entries: TeacherMarkSheetEntry[];
}

export interface TeacherAttendanceSummaryResponse {
  from: string;
  to: string;
  totals: Record<string, number>;
  totalMarked: number;
  classAttendancePct: number | null;
  students: Array<{
    student: {
      id: string;
      admissionNumber: string;
      firstName: string;
      lastName: string;
    };
    PRESENT: number;
    ABSENT: number;
    LATE: number;
    EXCUSED: number;
    markedDays: number;
    attendancePct: number | null;
  }>;
}

export interface TeacherSyllabusItem {
  id: string;
  title: string;
  description: string | null;
  attachmentUrl: string | null;
  sortOrder: number;
  completedAt: string | null;
  schoolClass?: { id: string; name: string } | null;
  schoolSubject?: { id: string; name: string; code: string | null } | null;
}

export interface TeacherStudyMaterial {
  id: string;
  title: string;
  description: string | null;
  fileUrl: string;
  materialType: 'PDF' | 'NOTES' | 'VIDEO_LINK' | 'SLIDES';
  createdAt: string;
  schoolClass?: { id: string; name: string } | null;
  schoolSubject?: { id: string; name: string; code: string | null } | null;
}

export interface TeacherQuizItem {
  id: string;
  title: string;
  instructions: string | null;
  durationMinutes: number;
  isPublished: boolean;
  createdAt: string;
  schoolClass?: { id: string; name: string } | null;
  schoolSubject?: { id: string; name: string } | null;
  _count?: { questions: number; attempts: number };
}

export interface TeacherQuestionBankItem {
  id: string;
  questionText: string;
  questionType: string;
  optionsJson: unknown;
  correctAnswer: string;
  marks: number;
}

export interface TeacherLessonPlan {
  id: string;
  title: string;
  objectives: string | null;
  activities: string | null;
  homeworkNote: string | null;
  lessonDate: string | null;
  status: 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | string;
  schoolClass?: { id: string; name: string } | null;
  schoolSubject?: { id: string; name: string } | null;
  teacher?: { id: string; firstName: string; lastName: string | null } | null;
}

export interface TeacherSubstitution {
  id: string;
  substitutionDate: string;
  reason: string | null;
  substituteTeacherId: string;
  timetableSlot?: {
    id: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    schoolClass?: { id: string; name: string } | null;
    classSection?: { id: string; name: string } | null;
    schoolSubject?: { id: string; name: string } | null;
    schoolRoom?: { id: string; name: string } | null;
  } | null;
  substituteTeacher?: {
    id: string;
    firstName: string;
    lastName: string | null;
    teacherCode: string;
  } | null;
}

export interface StaffAttendanceItem {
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

export interface ExamMeritEntry {
  id: string;
  meritPosition: number | null;
  gpa: string | number;
  letterGrade: string;
  percentage: string | number;
  totalMarksObtained: string | number;
  totalMaxMarks: string | number;
  passed: boolean;
  student: {
    id: string;
    admissionNumber: string;
    firstName: string;
    lastName: string;
  };
  schoolClass: { id: string; name: string };
}

export interface ExecutiveReportResponse {
  activeStudents: number;
  activeTeachers: number;
  totalClasses: number;
  totalCampuses: number;
  admissions: { pending: number; accepted: number };
  fees: {
    monthCollected: number;
    monthReceiptCount: number;
    openInvoiceCount: number;
    outstandingBalance: number;
  };
}

export interface BiometricHealthSummary {
  total?: number;
  online?: number;
  offline?: number;
  stale?: number;
  attention?: number;
}

export interface DriverVehicleItem {
  id: string;
  vehicleNumber: string;
  registrationNumber: string;
  vehicleType: string;
  assignedDriverEmployeeId: string | null;
  routes: Array<{ id: string; code: string; name: string }>;
  location: VehicleLiveLocation | null;
}

export interface PtmStaffSlot {
  id: string;
  teacherId: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  location: string | null;
  notes: string | null;
  isActive: boolean;
  teacher: PtmTeacherSummary;
  bookings: Array<{
    id: string;
    studentId: string;
    parentUserId: string;
    topic: string | null;
    status: PtmBookingStatus;
    teacherNotes: string | null;
    cancelledAt: string | null;
    createdAt: string;
    student: {
      id: string;
      admissionNumber: string;
      firstName: string;
      lastName: string;
    };
  }>;
}
