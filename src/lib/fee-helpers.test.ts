import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildOnlineFeePaymentPayload,
  extractFeeTransactions,
  filterFeeInvoices,
  filterFeeTransactions,
  formatPaymentMethodLabel,
  formatTransactionReceiptShareText,
  getNearestInvoiceDueDate,
  validateOnlinePaymentAmount,
} from './fee-helpers.ts';
import { getInvoiceAdjustmentTotal, getInvoiceTotals } from './portal-helpers.ts';
import type { PortalFeeInvoice } from '../types/portal.ts';

function makeInvoice(
  partial: Partial<PortalFeeInvoice> & { id: string },
): PortalFeeInvoice {
  return {
    invoiceNumber: `INV-${partial.id}`,
    status: 'ISSUED',
    issueDate: '2026-01-01',
    issuedAt: '2026-01-01T08:00:00.000Z',
    academicSession: { id: 's-2026', name: '2026' },
    schoolClass: { id: 'c-5', name: 'Class 5' },
    lines: [],
    receipts: [],
    ...partial,
  };
}

test('getInvoiceTotals subtracts applied adjustments from balance due', () => {
  const inv = makeInvoice({
    id: 'adj-1',
    lines: [
      { id: 'l1', feeTypeName: 'Tuition Fee', amount: 2000, dueDate: '2026-02-01' },
      { id: 'l2', feeTypeName: 'Exam Fee', amount: 500, dueDate: '2026-02-01' },
    ],
    adjustments: [
      { id: 'a1', type: 'WAIVER', amount: 300, reason: 'Sibling discount' },
    ],
    receipts: [
      { id: 'r1', receiptNumber: 'RCP-1', amount: 700, receivedAt: '2026-01-10T10:00:00.000Z', paymentMethod: 'CASH' },
    ],
  });
  assert.equal(getInvoiceAdjustmentTotal(inv), 300);
  assert.deepEqual(getInvoiceTotals(inv), { billed: 2500, paid: 700, balance: 1500 });
});

test('formatPaymentMethodLabel prefers method record name and known providers', () => {
  assert.equal(
    formatPaymentMethodLabel('BKASH', { id: 'm1', code: 'GATEWAY_BKASH', name: 'bKash Checkout', type: 'GATEWAY', provider: 'BKASH' }),
    'bKash Checkout',
  );
  assert.equal(formatPaymentMethodLabel('SSLCOMMERZ'), 'SSLCommerz');
  assert.equal(formatPaymentMethodLabel('BANK_TRANSFER'), 'Bank Transfer');
  assert.equal(formatPaymentMethodLabel('NAGAD'), 'Nagad');
});

test('extractFeeTransactions flattens receipts, sorts newest-first, and classifies online vs manual', () => {
  const invoices = [
    makeInvoice({
      id: '101',
      lines: [
        { id: 'l1', feeTypeName: 'Tuition Fee', amount: 1500, dueDate: '2026-01-10' },
        { id: 'l2', feeTypeName: 'Tuition Fee', amount: 500, dueDate: '2026-02-10' },
      ],
      receipts: [
        {
          id: 'r-old',
          receiptNumber: 'RCP-001',
          amount: 500,
          receivedAt: '2026-01-05T09:00:00.000Z',
          paymentMethod: 'CASH',
          reference: 'DESK-12',
        },
        {
          id: 'r-new',
          receiptNumber: 'RCP-002',
          amount: 1500,
          receivedAt: '2026-02-01T14:30:00.000Z',
          paymentMethod: 'BKASH',
          reference: 'LEGACY-REF',
          paymentMethodRecord: {
            id: 'pm-1',
            code: 'GATEWAY_BKASH',
            name: 'bKash Online',
            type: 'GATEWAY',
            provider: 'BKASH',
          },
          gatewayPayment: {
            id: 'gp-1',
            provider: 'BKASH',
            reference: 'FEE-REF-1',
            providerTransactionId: 'TRX999',
            status: 'PAID',
            paidAt: '2026-02-01T14:30:00.000Z',
          },
        },
      ],
    }),
  ];

  const txs = extractFeeTransactions(invoices);
  assert.equal(txs.length, 2);
  assert.equal(txs[0].receiptNumber, 'RCP-002');
  assert.equal(txs[0].isOnline, true);
  assert.equal(txs[0].transactionRef, 'TRX999');
  assert.equal(txs[0].paymentMethodLabel, 'bKash Online');
  assert.deepEqual(txs[0].feeHeads, ['Tuition Fee']);

  assert.equal(txs[1].receiptNumber, 'RCP-001');
  assert.equal(txs[1].isOnline, false);
  assert.equal(txs[1].transactionRef, 'DESK-12');
  assert.equal(txs[1].paymentMethodLabel, 'Cash');
});

test('getNearestInvoiceDueDate detects overdue only for payable invoices', () => {
  const now = new Date('2026-03-10T12:00:00.000Z');
  const overdue = makeInvoice({
    id: 'o1',
    status: 'ISSUED',
    lines: [
      { id: 'l1', feeTypeName: 'Exam Fee', amount: 500, dueDate: '2026-03-20' },
      { id: 'l2', feeTypeName: 'Tuition', amount: 1000, dueDate: '2026-03-01' },
    ],
  });
  const paid = makeInvoice({
    id: 'p1',
    status: 'PAID',
    lines: [{ id: 'l1', feeTypeName: 'Tuition', amount: 1000, dueDate: '2026-03-01' }],
    receipts: [{ id: 'r1', receiptNumber: 'R1', amount: 1000, receivedAt: '2026-03-01T09:00:00.000Z', paymentMethod: 'CASH' }],
  });

  assert.deepEqual(getNearestInvoiceDueDate(overdue, now), {
    dueDate: '2026-03-01',
    isOverdue: true,
  });
  assert.deepEqual(getNearestInvoiceDueDate(paid, now), {
    dueDate: '2026-03-01',
    isOverdue: false,
  });
});

test('filterFeeInvoices filters by due/all, session, query and sorts overdue first', () => {
  const now = new Date('2026-03-10T12:00:00.000Z');
  const invPaid = makeInvoice({
    id: 'paid',
    status: 'PAID',
    academicSession: { id: 's-2025', name: '2025' },
    lines: [{ id: 'l1', feeTypeName: 'Admission Fee', amount: 2000, dueDate: '2025-01-10' }],
    receipts: [{ id: 'r1', receiptNumber: 'R-99', amount: 2000, receivedAt: '2025-01-05T00:00:00.000Z', paymentMethod: 'CASH' }],
  });
  const invUpcoming = makeInvoice({
    id: 'up',
    status: 'ISSUED',
    lines: [{ id: 'l2', feeTypeName: 'Lab Fee', amount: 400, dueDate: '2026-04-01' }],
  });
  const invOverdue = makeInvoice({
    id: 'od',
    status: 'PARTIALLY_PAID',
    lines: [{ id: 'l3', feeTypeName: 'Tuition Fee', amount: 1000, dueDate: '2026-02-20' }],
    receipts: [{ id: 'r2', receiptNumber: 'R-10', amount: 200, receivedAt: '2026-02-01T00:00:00.000Z', paymentMethod: 'CASH' }],
  });

  const allSorted = filterFeeInvoices([invPaid, invUpcoming, invOverdue], { filter: 'all', now });
  assert.deepEqual(allSorted.map((i) => i.id), ['od', 'up', 'paid']);

  const dueOnly = filterFeeInvoices([invPaid, invUpcoming, invOverdue], { filter: 'due', now });
  assert.deepEqual(dueOnly.map((i) => i.id), ['od', 'up']);

  const byFeeHead = filterFeeInvoices([invPaid, invUpcoming, invOverdue], { query: 'lab fee', filter: 'all', now });
  assert.deepEqual(byFeeHead.map((i) => i.id), ['up']);

  const bySession = filterFeeInvoices([invPaid, invUpcoming, invOverdue], { sessionId: 's-2025', filter: 'all', now });
  assert.deepEqual(bySession.map((i) => i.id), ['paid']);
});

test('filterFeeTransactions searches receipt, TrxID, invoice, method, and fee heads', () => {
  const txs = extractFeeTransactions([
    makeInvoice({
      id: 'inv-10',
      lines: [{ id: 'l1', feeTypeName: 'Bus Fee', amount: 800, dueDate: '2026-03-01' }],
      receipts: [
        {
          id: 'r1',
          receiptNumber: 'RCP-777',
          amount: 800,
          receivedAt: '2026-03-02T10:00:00.000Z',
          paymentMethod: 'BKASH',
          gatewayPayment: {
            id: 'g1',
            provider: 'BKASH',
            reference: 'FEE-1',
            providerTransactionId: 'BK12345',
            status: 'PAID',
            paidAt: '2026-03-02T10:00:00.000Z',
          },
        },
      ],
    }),
  ]);

  assert.equal(filterFeeTransactions(txs, { query: 'bk12345' }).length, 1);
  assert.equal(filterFeeTransactions(txs, { query: 'bus fee' }).length, 1);
  assert.equal(filterFeeTransactions(txs, { query: 'rcp-777' }).length, 1);
  assert.equal(filterFeeTransactions(txs, { query: 'nagad' }).length, 0);
});

test('validateOnlinePaymentAmount handles Bengali digits, decimals, zero, and over-balance', () => {
  assert.deepEqual(validateOnlinePaymentAmount('৳১,২৫০.৫০', 1500), {
    valid: true,
    amount: 1250.5,
  });
  assert.equal(validateOnlinePaymentAmount('0', 1000).valid, false);
  assert.equal(validateOnlinePaymentAmount('-10', 1000).valid, false);
  assert.equal(validateOnlinePaymentAmount('1200.01', 1200).errorKey, 'Payment amount exceeds the remaining due balance.');
});

test('buildOnlineFeePaymentPayload trims values and omits invalid emails', () => {
  assert.deepEqual(
    buildOnlineFeePaymentPayload({
      paymentMethodId: 'gw-1',
      amount: 1200.456,
      payerName: '  Amina Rahman  ',
      payerEmail: 'not-an-email',
      payerPhone: ' +8801700000000 ',
    }),
    {
      paymentMethodId: 'gw-1',
      amount: 1200.46,
      payerName: 'Amina Rahman',
      payerPhone: '+8801700000000',
    },
  );

  assert.deepEqual(
    buildOnlineFeePaymentPayload({
      paymentMethodId: 'gw-1',
      amount: 500,
      payerEmail: 'parent@example.com',
    }),
    {
      paymentMethodId: 'gw-1',
      amount: 500,
      payerEmail: 'parent@example.com',
    },
  );
});

test('formatTransactionReceiptShareText includes receipt, invoice, method, and TrxID', () => {
  const [tx] = extractFeeTransactions([
    makeInvoice({
      id: '202',
      lines: [{ id: 'l1', feeTypeName: 'Tuition Fee', amount: 1200, dueDate: '2026-03-01' }],
      receipts: [
        {
          id: 'r1',
          receiptNumber: 'RCP-202',
          amount: 1200,
          receivedAt: '2026-03-05T10:00:00.000Z',
          paymentMethod: 'NAGAD',
          reference: 'NGD9988',
        },
      ],
    }),
  ]);
  const text = formatTransactionReceiptShareText(tx, 'Rafiq Islam', 'Model High School');
  assert.match(text, /Model High School/);
  assert.match(text, /RCP-202/);
  assert.match(text, /INV-202/);
  assert.match(text, /NGD9988/);
  assert.match(text, /BDT 1200\.00/);
});
