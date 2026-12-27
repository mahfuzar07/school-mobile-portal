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

export type LeaveCategoryType = 'SICK' | 'CASUAL' | 'EMERGENCY' | 'FAMILY' | 'OTHER' | string;
export type LeaveStatusType = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | string;

export interface PortalLeaveApplication {
  id: string;
  category: LeaveCategoryType;
  startsOn: string;
  endsOn: string;
  totalDays: number;
  reason: string;
  status: LeaveStatusType;
  reviewNote: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PortalLibraryLoan {
  id: string;
  status: 'ISSUED' | 'RETURNED' | 'LOST' | 'CANCELLED' | string;
  issuedAt: string;
  dueDate: string;
  returnedAt: string | null;
  copy: {
    barcode: string;
    book: { title: string; author: string | null; isbn: string | null };
  };
  fines: Array<{
    id: string;
    amount: string | number;
    reason: string;
    status: string;
  }>;
}

export interface PortalTransportAssignment {
  id: string;
  assignedAt: string;
  note: string | null;
  route: {
    id: string;
    code: string;
    name: string;
    vehicle: {
      id?: string;
      vehicleNumber: string;
      registrationNumber: string;
      vehicleType: string;
      assignedDriver: {
        firstName: string;
        lastName: string | null;
        officialPhone: string | null;
      } | null;
      location?: VehicleLiveLocation | null;
    } | null;
  };
  stop: { id: string; name: string; sequence: number };
}

export interface PortalHostelInfo {
  bedAssignment: {
    id: string;
    assignedAt: string;
    note: string | null;
    bed: {
      bedLabel: string;
      room: {
        roomNumber: string;
        building: { name: string; code: string };
      };
    };
  } | null;
  mealPlanAssignment: {
    id: string;
    assignedAt: string;
    mealPlan: {
      name: string;
      description: string | null;
      hasBreakfast: boolean;
      hasLunch: boolean;
      hasDinner: boolean;
      hasSnacks: boolean;
      monthlyCharge: string | number | null;
    };
  } | null;
}

export interface PortalCampusServices {
  libraryLoans: PortalLibraryLoan[];
  transport: PortalTransportAssignment | null;
  hostel: PortalHostelInfo;
}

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
  adjustments?: Array<{
    id: string;
    type: string;
    amount: string | number;
    reason?: string | null;
  }>;
  receipts: Array<{
    id: string;
    receiptNumber: string;
    amount: string | number;
    receivedAt: string;
    paymentMethod: string;
    reference?: string | null;
    receivedByIntegration?: string | null;
    paymentMethodRecord?: {
      id: string;
      code: string;
      name: string;
      type: 'MANUAL' | 'GATEWAY' | string;
      provider: string | null;
    } | null;
    gatewayPayment?: {
      id: string;
      provider: string;
      reference: string;
      providerTransactionId: string | null;
      status: string;
      paidAt: string | null;
    } | null;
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
  instructions?: string | null;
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

export interface VehicleLiveLocation {
  latitude: number;
  longitude: number;
  speedKmh: number | null;
  heading: number | null;
  accuracyMeters: number | null;
  recordedAt: string;
}

export interface PortalTransportLiveResponse {
  id: string;
  stop: { id: string; name: string; sequence: number };
  route: {
    id: string;
    code: string;
    name: string;
    vehicle: {
      id: string;
      vehicleNumber: string;
      registrationNumber: string;
      vehicleType: string;
      assignedDriver: {
        firstName: string;
        lastName: string | null;
        officialPhone: string | null;
      } | null;
      location: VehicleLiveLocation | null;
    } | null;
  };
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

export type PtmBookingStatus = 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';

export interface PtmTeacherSummary {
  id: string;
  firstName: string;
  lastName: string | null;
  department: string | null;
  teacherCode: string;
}

export interface PtmPortalSlot {
  id: string;
  teacherId: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  location: string | null;
  notes: string | null;
  teacher: PtmTeacherSummary;
  isBooked: boolean;
  isMine: boolean;
  myBookingId: string | null;
}

export interface PtmPortalBooking {
  id: string;
  slotId: string;
  studentId: string;
  parentUserId: string;
  topic: string | null;
  status: PtmBookingStatus;
  teacherNotes: string | null;
  cancelledAt: string | null;
  createdAt: string;
  slot: {
    id: string;
    meetingDate: string;
    startTime: string;
    endTime: string;
    location: string | null;
    notes: string | null;
    teacher: PtmTeacherSummary;
  };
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
