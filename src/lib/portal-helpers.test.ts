import assert from 'node:assert/strict';
import test from 'node:test';
import {
  attendanceBreakdown,
  getInvoiceTotals,
  getQuizMaxScore,
  groupFeeInvoicesBySession,
  groupTimetableByDay,
  isInvoicePayable,
  parseQuizOptions,
  summarizeFeeHeads,
  summarizeInvoices,
} from './portal-helpers.ts';
import type {
  PortalAttendanceRecord,
  PortalFeeInvoice,
  PortalQuiz,
  PortalTimetableSlot,
} from '../types/portal.ts';

function invoice(partial: Partial<PortalFeeInvoice> & { id: string }): PortalFeeInvoice {
  return {
    invoiceNumber: `INV-${partial.id}`,
    status: 'ISSUED',
    issueDate: null,
    issuedAt: null,
    academicSession: { id: 'session-1', name: '2026' },
    schoolClass: { id: 'class-1', name: 'Class 5' },
    lines: [],
    receipts: [],
    ...partial,
  } as PortalFeeInvoice;
}

test('getInvoiceTotals sums invoice lines and excludes reversed receipts already filtered by API', () => {
  const totals = getInvoiceTotals(
    invoice({
      id: '1',
      lines: [
        { id: 'l1', feeTypeName: 'Tuition Fee', amount: '1500', dueDate: '2026-01-05' },
        { id: 'l2', feeTypeName: 'Exam Fee', amount: 250.505, dueDate: '2026-01-05' },
      ],
      receipts: [
        { id: 'r1', receiptNumber: 'R1', amount: 500, receivedAt: '2026-01-02', paymentMethod: 'CASH' },
      ],
    }),
  );
  assert.deepEqual(totals, { billed: 1750.51, paid: 500, balance: 1250.51 });
  assert.equal(isInvoicePayable(invoice({ id: '1' })), false);
  assert.equal(
    isInvoicePayable(
      invoice({
        id: '2',
        lines: [{ id: 'l1', feeTypeName: 'Tuition Fee', amount: 1000, dueDate: '2026-01-05' }],
      }),
    ),
    true,
  );
});

test('groups fee invoices by academic session and keeps tuition separate in fee heads', () => {
  const invoices = [
    invoice({
      id: '1',
      academicSession: { id: 's2', name: '2026' },
      lines: [
        { id: 'l1', feeTypeName: 'Tuition Fee', amount: 1000, dueDate: '2026-01-05' },
        { id: 'l2', feeTypeName: 'Exam Fee', amount: 300, dueDate: '2026-01-10' },
      ],
      receipts: [{ id: 'r1', receiptNumber: 'R1', amount: 400, receivedAt: '2026-01-01', paymentMethod: 'CASH' }],
    }),
    invoice({
      id: '2',
      academicSession: { id: 's1', name: '2025' },
      status: 'CANCELLED',
      lines: [{ id: 'l1', feeTypeName: 'Tuition Fee', amount: 700, dueDate: '2025-01-05' }],
    }),
    invoice({
      id: '3',
      academicSession: { id: 's2', name: '2026' },
      status: 'PAID',
      lines: [{ id: 'l1', feeTypeName: 'Tuition Fee', amount: 900, dueDate: '2026-02-05' }],
      receipts: [{ id: 'r2', receiptNumber: 'R2', amount: 900, receivedAt: '2026-02-01', paymentMethod: 'BKASH' }],
    }),
  ];

  const groups = groupFeeInvoicesBySession(invoices);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].sessionId, 's2');
  assert.equal(groups[0].invoices.length, 2);
  assert.deepEqual(groups[0].totals, { billed: 2200, paid: 1300, balance: 900 });
  assert.deepEqual(groups[0].feeHeads, [
    { name: 'Tuition Fee', amount: 1900 },
    { name: 'Exam Fee', amount: 300 },
  ]);
  assert.deepEqual(groups[1].totals, { billed: 0, paid: 0, balance: 0 });
  assert.deepEqual(summarizeFeeHeads(invoices), [
    { name: 'Tuition Fee', amount: 1900 },
    { name: 'Exam Fee', amount: 300 },
  ]);
  assert.deepEqual(summarizeInvoices(invoices), { billed: 2200, paid: 1300, balance: 900 });
  assert.deepEqual(summarizeInvoices([invoices[1]]), { billed: 0, paid: 0, balance: 0 });
});

test('attendanceBreakdown treats late arrivals as attended', () => {
  const records: PortalAttendanceRecord[] = [
    { id: '1', attendanceDate: '2026-01-01', status: 'PRESENT', checkInAt: null, checkOutAt: null, isLate: false, isEarlyLeave: false, isMissingPunch: false, source: 'MANUAL', note: null },
    { id: '2', attendanceDate: '2026-01-02', status: 'LATE', checkInAt: null, checkOutAt: null, isLate: true, isEarlyLeave: false, isMissingPunch: false, source: 'MANUAL', note: null },
    { id: '3', attendanceDate: '2026-01-03', status: 'ABSENT', checkInAt: null, checkOutAt: null, isLate: false, isEarlyLeave: false, isMissingPunch: false, source: 'MANUAL', note: null },
    { id: '4', attendanceDate: '2026-01-04', status: 'EXCUSED', checkInAt: null, checkOutAt: null, isLate: false, isEarlyLeave: false, isMissingPunch: false, source: 'MANUAL', note: null },
  ];
  const breakdown = attendanceBreakdown(records);
  assert.equal(breakdown.present, 1);
  assert.equal(breakdown.late, 1);
  assert.equal(breakdown.absent, 1);
  assert.equal(breakdown.excused, 1);
  assert.equal(breakdown.attended, 2);
  assert.equal(breakdown.percentage, 50);
  assert.equal(attendanceBreakdown([]).percentage, 0);
});

test('parseQuizOptions normalizes arrays, encoded JSON, and object options', () => {
  assert.deepEqual(parseQuizOptions(['a', 'b']), ['a', 'b']);
  assert.deepEqual(parseQuizOptions('["One", "Two"]'), ['One', 'Two']);
  assert.deepEqual(parseQuizOptions([{ text: 'A' }, { label: 'B' }]), ['A', 'B']);
  assert.deepEqual(parseQuizOptions({ a: 'Option A', b: 'Option B' }), ['Option A', 'Option B']);
  assert.deepEqual(parseQuizOptions({ a: { text: 'Option A' } }), ['Option A']);
  assert.deepEqual(parseQuizOptions(null), []);
  assert.deepEqual(parseQuizOptions('not json'), ['not json']);
});

test('getQuizMaxScore prefers marks override and groups timetable by day order', () => {
  const quiz = {
    id: 'q1',
    title: 'Quiz',
    instructions: null,
    durationMinutes: 20,
    isPublished: true,
    schoolSubject: { id: 'sub', name: 'Math' },
    attempts: [],
    questions: [
      { id: 'qq1', sortOrder: 0, marksOverride: 5, questionItem: { id: 'qi1', questionText: 'Q1', questionType: 'MCQ', optionsJson: [], marks: 1 } },
      { id: 'qq2', sortOrder: 1, marksOverride: null, questionItem: { id: 'qi2', questionText: 'Q2', questionType: 'MCQ', optionsJson: [], marks: 2 } },
    ],
  } as PortalQuiz;
  assert.equal(getQuizMaxScore(quiz), 7);

  const slots: PortalTimetableSlot[] = [
    { id: '3', dayOfWeek: 'MONDAY', startTime: '09:00', endTime: '09:45', schoolSubject: { id: 's', name: 'English', code: 'ENG' }, teacher: null, schoolRoom: null },
    { id: '1', dayOfWeek: 'SUNDAY', startTime: '10:00', endTime: '10:45', schoolSubject: { id: 's', name: 'Math', code: 'MATH' }, teacher: null, schoolRoom: null },
    { id: '2', dayOfWeek: 'SUNDAY', startTime: '09:00', endTime: '09:45', schoolSubject: { id: 's', name: 'Bangla', code: 'BAN' }, teacher: null, schoolRoom: null },
  ];
  const grouped = groupTimetableByDay(slots);
  assert.deepEqual(grouped.map((group) => group.day), ['SUNDAY', 'MONDAY']);
  assert.deepEqual(grouped[0].slots.map((slot) => slot.id), ['2', '1']);
});
