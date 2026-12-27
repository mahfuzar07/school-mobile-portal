import type { PortalFeeInvoice } from '../types/portal.ts';

type InvoiceReceipt = PortalFeeInvoice['receipts'][number];

function isPayableInvoice(invoice: PortalFeeInvoice): boolean {
  if (invoice.status !== 'ISSUED' && invoice.status !== 'PARTIALLY_PAID') {
    return false;
  }
  const billed = invoice.lines.reduce((sum, line) => sum + Number(line.amount || 0), 0);
  const adjusted = (invoice.adjustments ?? []).reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0,
  );
  const paid = invoice.receipts.reduce(
    (sum, receipt) => sum + Number(receipt.amount || 0),
    0,
  );
  return Number(Math.max(0, billed - adjusted - paid).toFixed(2)) > 0;
}

export interface FeeTransactionItem {
  id: string;
  receiptNumber: string;
  amount: number;
  receivedAt: string;
  paymentMethodLabel: string;
  paymentMethodCode: string;
  isOnline: boolean;
  provider: string | null;
  transactionRef: string | null;
  invoiceId: string;
  invoiceNumber: string;
  invoiceStatus: PortalFeeInvoice['status'];
  academicSessionId: string;
  academicSessionName: string;
  schoolClassName: string;
  feeHeads: string[];
  invoice: PortalFeeInvoice;
}

const KNOWN_METHOD_LABELS: Record<string, string> = {
  BKASH: 'bKash',
  NAGAD: 'Nagad',
  SSLCOMMERZ: 'SSLCommerz',
  ROCKET: 'Rocket',
  UPAY: 'Upay',
  STRIPE: 'Stripe',
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  BANK: 'Bank',
  CHEQUE: 'Cheque',
  CARD: 'Card',
};

const BENGALI_DIGITS = '০১২৩৪৫৬৭৮৯';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function normalizeDigits(input: string): string {
  return input.replace(/[০-৯]/g, (ch) => {
    const idx = BENGALI_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

function humanizeToken(raw: string): string {
  const upper = raw.trim().toUpperCase();
  if (!upper) return 'Other';
  if (KNOWN_METHOD_LABELS[upper]) return KNOWN_METHOD_LABELS[upper];
  return upper
    .replace(/[_-]+/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export function formatPaymentMethodLabel(
  rawMethod: string | null | undefined,
  record?: InvoiceReceipt['paymentMethodRecord'],
  gateway?: InvoiceReceipt['gatewayPayment'],
): string {
  const recordName = record?.name?.trim();
  if (recordName) return recordName;

  const provider = gateway?.provider?.trim().toUpperCase() || record?.provider?.trim().toUpperCase();
  if (provider && KNOWN_METHOD_LABELS[provider]) {
    return KNOWN_METHOD_LABELS[provider];
  }
  if (provider) return humanizeToken(provider);

  return humanizeToken(rawMethod ?? '');
}

function isOnlineReceipt(receipt: InvoiceReceipt): boolean {
  if (receipt.gatewayPayment) return true;
  if (receipt.paymentMethodRecord?.type === 'GATEWAY') return true;
  if (receipt.receivedByIntegration?.trim()) return true;
  const methodUpper = (receipt.paymentMethod || '').toUpperCase();
  return (
    methodUpper.includes('BKASH') ||
    methodUpper.includes('NAGAD') ||
    methodUpper.includes('SSLCOMMERZ') ||
    methodUpper.includes('STRIPE') ||
    methodUpper.includes('GATEWAY')
  );
}

export function extractFeeTransactions(
  invoices: PortalFeeInvoice[],
): FeeTransactionItem[] {
  const items: FeeTransactionItem[] = [];

  for (const invoice of invoices) {
    const feeHeads = Array.from(
      new Set(
        invoice.lines
          .map((line) => line.feeTypeName.trim())
          .filter(Boolean),
      ),
    );

    for (const receipt of invoice.receipts) {
      const provider =
        receipt.gatewayPayment?.provider?.trim() ||
        receipt.paymentMethodRecord?.provider?.trim() ||
        null;
      const transactionRef =
        receipt.gatewayPayment?.providerTransactionId?.trim() ||
        receipt.reference?.trim() ||
        receipt.gatewayPayment?.reference?.trim() ||
        null;
      const paymentMethodCode =
        receipt.paymentMethodRecord?.code?.trim() ||
        provider ||
        (receipt.paymentMethod || '').trim().toUpperCase();

      items.push({
        id: receipt.id,
        receiptNumber: receipt.receiptNumber,
        amount: Number(Number(receipt.amount || 0).toFixed(2)),
        receivedAt: receipt.receivedAt,
        paymentMethodLabel: formatPaymentMethodLabel(
          receipt.paymentMethod,
          receipt.paymentMethodRecord,
          receipt.gatewayPayment,
        ),
        paymentMethodCode,
        isOnline: isOnlineReceipt(receipt),
        provider,
        transactionRef,
        invoiceId: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        invoiceStatus: invoice.status,
        academicSessionId: invoice.academicSession.id,
        academicSessionName: invoice.academicSession.name,
        schoolClassName: invoice.schoolClass.name,
        feeHeads,
        invoice,
      });
    }
  }

  return items.sort((a, b) => {
    const timeDiff =
      new Date(b.receivedAt).getTime() - new Date(a.receivedAt).getTime();
    if (Number.isFinite(timeDiff) && timeDiff !== 0) return timeDiff;
    return b.receiptNumber.localeCompare(a.receiptNumber);
  });
}

function toDayStartMs(value: string | Date): number | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function getNearestInvoiceDueDate(
  invoice: PortalFeeInvoice,
  now: Date = new Date(),
): { dueDate: string; isOverdue: boolean } | null {
  let earliest: { dueDate: string; dayMs: number } | null = null;
  for (const line of invoice.lines) {
    if (!line.dueDate) continue;
    const dayMs = toDayStartMs(line.dueDate);
    if (dayMs === null) continue;
    if (!earliest || dayMs < earliest.dayMs) {
      earliest = { dueDate: line.dueDate, dayMs };
    }
  }
  if (!earliest) return null;
  const todayMs = toDayStartMs(now) ?? 0;
  return {
    dueDate: earliest.dueDate,
    isOverdue: isPayableInvoice(invoice) && earliest.dayMs < todayMs,
  };
}

export function filterFeeInvoices(
  invoices: PortalFeeInvoice[],
  options: {
    query?: string;
    filter?: 'due' | 'all';
    sessionId?: string | null;
    now?: Date;
  } = {},
): PortalFeeInvoice[] {
  const { query = '', filter = 'all', sessionId = null, now = new Date() } = options;
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = invoices.filter((invoice) => {
    if (sessionId && sessionId !== 'ALL' && invoice.academicSession.id !== sessionId) {
      return false;
    }
    if (filter === 'due' && !isPayableInvoice(invoice)) {
      return false;
    }
    if (!normalizedQuery) return true;

    const haystacks = [
      invoice.invoiceNumber,
      invoice.academicSession.name,
      invoice.schoolClass.name,
      invoice.status,
      ...invoice.lines.map((line) => line.feeTypeName),
      ...invoice.lines.map((line) => line.dueDate),
      ...invoice.receipts.map((receipt) => receipt.receiptNumber),
    ];
    return haystacks.some((entry) => entry && entry.toLowerCase().includes(normalizedQuery));
  });

  return filtered.sort((a, b) => {
    const aPayable = isPayableInvoice(a);
    const bPayable = isPayableInvoice(b);
    if (aPayable !== bPayable) return aPayable ? -1 : 1;

    if (aPayable && bPayable) {
      const aDue = getNearestInvoiceDueDate(a, now);
      const bDue = getNearestInvoiceDueDate(b, now);
      if (aDue && bDue) {
        if (aDue.isOverdue !== bDue.isOverdue) return aDue.isOverdue ? -1 : 1;
        const dueDiff = new Date(aDue.dueDate).getTime() - new Date(bDue.dueDate).getTime();
        if (Number.isFinite(dueDiff) && dueDiff !== 0) return dueDiff;
      } else if (aDue !== bDue) {
        return aDue ? -1 : 1;
      }
    }

    const aIssued = new Date(a.issuedAt ?? a.issueDate ?? 0).getTime();
    const bIssued = new Date(b.issuedAt ?? b.issueDate ?? 0).getTime();
    if (Number.isFinite(aIssued) && Number.isFinite(bIssued) && aIssued !== bIssued) {
      return bIssued - aIssued;
    }
    return b.invoiceNumber.localeCompare(a.invoiceNumber);
  });
}

export function filterFeeTransactions(
  transactions: FeeTransactionItem[],
  options: { query?: string; sessionId?: string | null } = {},
): FeeTransactionItem[] {
  const { query = '', sessionId = null } = options;
  const normalizedQuery = query.trim().toLowerCase();

  return transactions.filter((tx) => {
    if (sessionId && sessionId !== 'ALL' && tx.academicSessionId !== sessionId) {
      return false;
    }
    if (!normalizedQuery) return true;

    const haystacks = [
      tx.receiptNumber,
      tx.invoiceNumber,
      tx.paymentMethodLabel,
      tx.paymentMethodCode,
      tx.provider ?? '',
      tx.transactionRef ?? '',
      tx.academicSessionName,
      tx.schoolClassName,
      tx.receivedAt,
      ...tx.feeHeads,
    ];
    return haystacks.some((entry) => entry && entry.toLowerCase().includes(normalizedQuery));
  });
}

export function validateOnlinePaymentAmount(
  raw: string,
  maxBalance: number,
): { valid: boolean; amount: number; errorKey?: string } {
  const cleaned = normalizeDigits(raw).replace(/[,\s৳]/g, '');
  const parsed = Number(cleaned);
  if (!cleaned || !Number.isFinite(parsed) || parsed <= 0) {
    return {
      valid: false,
      amount: 0,
      errorKey: 'Payment amount must be greater than 0.',
    };
  }
  const rounded = Number(parsed.toFixed(2));
  if (rounded <= 0) {
    return {
      valid: false,
      amount: 0,
      errorKey: 'Payment amount must be greater than 0.',
    };
  }
  if (rounded > maxBalance + 0.0001) {
    return {
      valid: false,
      amount: rounded,
      errorKey: 'Payment amount exceeds the remaining due balance.',
    };
  }
  return { valid: true, amount: rounded };
}

export function buildOnlineFeePaymentPayload(params: {
  paymentMethodId: string;
  amount: number;
  payerName?: string | null;
  payerEmail?: string | null;
  payerPhone?: string | null;
}): {
  paymentMethodId: string;
  amount: number;
  payerName?: string;
  payerEmail?: string;
  payerPhone?: string;
} {
  const payload: {
    paymentMethodId: string;
    amount: number;
    payerName?: string;
    payerEmail?: string;
    payerPhone?: string;
  } = {
    paymentMethodId: params.paymentMethodId,
    amount: Number(params.amount.toFixed(2)),
  };

  const name = params.payerName?.trim().slice(0, 120);
  if (name) payload.payerName = name;

  const phone = params.payerPhone?.trim().slice(0, 40);
  if (phone) payload.payerPhone = phone;

  const email = params.payerEmail?.trim().slice(0, 160);
  if (email && EMAIL_PATTERN.test(email)) {
    payload.payerEmail = email;
  }

  return payload;
}

export function formatTransactionReceiptShareText(
  tx: FeeTransactionItem,
  studentName: string,
  schoolName: string,
): string {
  return [
    `${schoolName} — Fee Payment Receipt`,
    `Student: ${studentName}`,
    `Receipt: #${tx.receiptNumber}`,
    `Invoice: #${tx.invoiceNumber}`,
    `Amount Paid: BDT ${tx.amount.toFixed(2)}`,
    `Method: ${tx.paymentMethodLabel}${tx.isOnline ? ' (Online)' : ' (Manual)'}`,
    tx.transactionRef ? `Transaction ID: ${tx.transactionRef}` : '',
    `Date: ${String(tx.receivedAt).slice(0, 10)}`,
    tx.feeHeads.length ? `Fee Heads: ${tx.feeHeads.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
