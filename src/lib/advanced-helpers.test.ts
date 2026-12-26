import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildQrMatrix,
  canAccessAdminMobile,
  computeResultAnalytics,
  formatCertificateShareText,
  formatFeeReceiptShareText,
} from './advanced-helpers.ts';
import type {
  PortalCertificate,
  PortalExamResult,
  PortalFeeInvoice,
} from '../types/portal.ts';

test('computeResultAnalytics returns empty summary for empty input', () => {
  const empty = computeResultAnalytics([]);
  assert.deepEqual(empty, {
    trend: [],
    avgGpa: null,
    avgPercentage: null,
    strongSubjects: [],
    needsFocusSubjects: [],
  });
});

test('computeResultAnalytics computes GPA trend and subject strengths/focus areas', () => {
  const results = [
    {
      id: 'res-2',
      gpa: 4.5,
      percentage: 82,
      examination: { name: 'Final Exam 2026' },
      subjects: [
        { schoolSubject: { name: 'Math' }, percentage: 90, isAbsent: false, isExempted: false },
        { schoolSubject: { name: 'History' }, percentage: 50, isAbsent: false, isExempted: false },
        { schoolSubject: { name: 'Art' }, percentage: 0, isAbsent: true, isExempted: false },
      ],
    },
    {
      id: 'res-1',
      gpa: 3.5,
      percentage: 70,
      examination: { name: 'Midterm Exam 2026' },
      subjects: [
        { schoolSubject: { name: 'Math' }, percentage: 80, isAbsent: false, isExempted: false },
        { schoolSubject: { name: 'History' }, percentage: 54, isAbsent: false, isExempted: false },
      ],
    },
  ] as unknown as PortalExamResult[];

  const summary = computeResultAnalytics(results);
  assert.equal(summary.avgGpa, 4);
  assert.equal(summary.avgPercentage, 76);
  assert.equal(summary.trend.length, 2);
  assert.equal(summary.trend[0].label, 'Midterm');
  assert.equal(summary.trend[1].label, 'Final');
  assert.deepEqual(summary.strongSubjects, [{ name: 'Math', avgPct: 85 }]);
  assert.deepEqual(summary.needsFocusSubjects, [{ name: 'History', avgPct: 52 }]);
});

test('buildQrMatrix generates deterministic square matrix with finder corners', () => {
  const a = buildQrMatrix('VERIFY-123', 15);
  const b = buildQrMatrix('VERIFY-123', 15);
  const c = buildQrMatrix('VERIFY-456', 15);
  assert.equal(a.length, 15);
  assert.equal(a[0].length, 15);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  assert.equal(a[0][0], true);
  assert.equal(a[2][2], true);
  assert.equal(a[0][14], true);
  assert.equal(a[14][0], true);
});

test('formatFeeReceiptShareText and formatCertificateShareText include verification details', () => {
  const invoice = {
    id: 'inv-1',
    invoiceNumber: 'INV-2026-001',
    status: 'PARTIALLY_PAID',
    lines: [{ id: 'l1', feeTypeName: 'Tuition', amount: 1000, dueDate: '2026-01-10' }],
    receipts: [{ id: 'r1', receiptNumber: 'RCP-001', amount: 400, receivedAt: '2026-01-05', paymentMethod: 'CASH' }],
  } as unknown as PortalFeeInvoice;
  const feeText = formatFeeReceiptShareText(invoice, 'Rafiq Ahmed', 'Demo School');
  assert.match(feeText, /INV-2026-001/);
  assert.match(feeText, /Balance Due: BDT 600\.00/);
  assert.match(feeText, /#RCP-001/);

  const cert = {
    id: 'c1',
    type: 'TRANSFER_CERTIFICATE',
    certificateNumber: 'TC-99',
    verificationCode: 'VRF-888',
    issuedAt: '2026-12-20T00:00:00.000Z',
    examination: { name: 'Annual 2026' },
  } as unknown as PortalCertificate;
  const certText = formatCertificateShareText(cert, 'Rafiq Ahmed', 'Demo School');
  assert.match(certText, /TRANSFER CERTIFICATE/);
  assert.match(certText, /TC-99/);
  assert.match(certText, /VRF-888/);
});

test('canAccessAdminMobile enforces owner or privileged permissions', () => {
  assert.equal(canAccessAdminMobile([], true), true);
  assert.equal(canAccessAdminMobile(['*'], false), true);
  assert.equal(canAccessAdminMobile(['report:read'], false), true);
  assert.equal(canAccessAdminMobile(['school-notice:publish'], false), true);
  assert.equal(canAccessAdminMobile(['attendance:approve'], false), true);
  assert.equal(canAccessAdminMobile(['homework:manage'], false), false);
  assert.equal(canAccessAdminMobile(null, false), false);
});
