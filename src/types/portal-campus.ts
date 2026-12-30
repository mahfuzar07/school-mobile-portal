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

export interface VehicleLiveLocation {
  latitude: number;
  longitude: number;
  speedKmh: number | null;
  heading: number | null;
  accuracyMeters: number | null;
  recordedAt: string;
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

export interface FeeGatewayMethod {
  id: string;
  code: string;
  name: string;
  provider: string | null;
  instructions?: string | null;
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
