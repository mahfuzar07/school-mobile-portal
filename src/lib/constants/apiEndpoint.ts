export const apiEndpoint = {
  auth: {
    signIn: '/auth/sign-in',
    refresh: '/auth/refresh',
    logout: '/auth/logout',
    me: '/auth/me',
    changePassword: '/auth/change-password',
    forgotPassword: '/auth/forgot-password',
    resetPassword: '/auth/reset-password',
  },
  employeeAuth: {
    signIn: '/employee-auth/sign-in',
    refresh: '/employee-auth/refresh',
    logout: '/employee-auth/logout',
    me: '/employee-auth/me',
    changePassword: '/employee-auth/change-password',
    forgotPassword: '/employee-auth/forgot-password',
    resetPassword: '/employee-auth/reset-password',
  },
  saas: {
    resolveTenant: '/saas/tenants/resolve',
    searchTenants: '/saas/tenants/search',
    currentTenant: '/saas/tenants/current',
    entitlementsMe: '/entitlements/me',
  },
  portal: {
    overview: '/portal/me/overview',
    notices: '/school-notices/published',
    profile: '/portal/me/profile',
    attendance: '/portal/me/attendance',
    timetable: '/portal/me/timetable',
    results: '/portal/me/results',
    certificates: '/portal/me/certificates',
    fees: '/portal/me/fees',
    feeGateways: '/portal/me/fee-gateways',
    payFee: (invoiceId: string) => `/portal/me/fees/${encodeURIComponent(invoiceId)}/pay`,
    homework: '/portal/me/homework',
    submitHomework: (assignmentId: string) =>
      `/portal/me/homework/${encodeURIComponent(assignmentId)}/submit`,
    quizzes: '/portal/me/quizzes',
    attemptQuiz: (quizId: string) => `/portal/me/quizzes/${encodeURIComponent(quizId)}/attempt`,
    learning: '/portal/me/learning',
    leaves: '/portal/me/leaves',
    campusServices: '/portal/me/campus-services',
  },
  staffOps: {
    classes: '/classes',
    sessions: '/academic-sessions',
    subjects: '/subjects',
    attendanceRegister: '/attendance/register',
    timetable: '/academics/timetable',
    homework: '/academics/homework',
    homeworkSubmissions: (id: string) =>
      `/academics/homework/${encodeURIComponent(id)}/submissions`,
    gradeSubmission: (submissionId: string) =>
      `/academics/homework/submissions/${encodeURIComponent(submissionId)}/grade`,
    leaves: '/attendance/leaves',
    reviewLeave: (id: string) => `/attendance/leaves/${encodeURIComponent(id)}/review`,
    examinations: '/examinations',
    examSchedules: (id: string) => `/examinations/${encodeURIComponent(id)}/schedules`,
    examMarks: (scheduleId: string) =>
      `/examinations/schedules/${encodeURIComponent(scheduleId)}/marks`,
  },
  notifications: {
    devices: '/notifications/devices',
    list: '/notifications',
    unreadCount: '/notifications/unread-count',
    markRead: (id: string) => `/notifications/${encodeURIComponent(id)}/read`,
    markAllRead: '/notifications/read-all',
  },
  employeeNotifications: {
    list: '/employee-notifications',
    unreadCount: '/employee-notifications/unread-count',
    markRead: (id: string) => `/employee-notifications/${encodeURIComponent(id)}/read`,
    markAllRead: '/employee-notifications/read-all',
  },
  public: {
    notices: '/public/school-notices',
  },
  chat: {
    teachers: '/school-chat/teachers',
    conversations: '/school-chat/conversations',
    messages: (id: string) => `/school-chat/conversations/${encodeURIComponent(id)}/messages`,
  },
  communication: {
    me: '/communication/me',
    contacts: '/communication/contacts',
    capabilities: (kind: string, id: string) =>
      `/communication/capabilities/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
    callConfig: '/communication/call-config',
    calls: '/communication/calls',
    call: (id: string) => `/communication/calls/${encodeURIComponent(id)}`,
    conversations: '/communication/conversations',
    messages: (id: string) =>
      `/communication/conversations/${encodeURIComponent(id)}/messages`,
    attachments: (id: string) =>
      `/communication/conversations/${encodeURIComponent(id)}/attachments`,
    read: (id: string) =>
      `/communication/conversations/${encodeURIComponent(id)}/read`,
    attachmentDownload: (id: string) =>
      `/communication/attachments/${encodeURIComponent(id)}/download`,
    consents: '/communication/consents',
    blocks: '/communication/blocks',
    block: (kind: string, id: string) =>
      `/communication/blocks/${encodeURIComponent(kind)}/${encodeURIComponent(id)}`,
    reports: '/communication/reports',
  },
} as const;
