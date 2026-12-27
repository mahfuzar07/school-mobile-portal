import type {
  PortalAttendanceRecord,
  PortalFeeInvoice,
  PortalQuiz,
  PortalTimetableSlot,
} from '../types/portal';

export const DAY_ORDER: PortalTimetableSlot['dayOfWeek'][] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

export interface FeeTotals {
  billed: number;
  paid: number;
  balance: number;
}

export interface FeeHeadTotal {
  name: string;
  amount: number;
}

export interface FeeSessionGroup {
  sessionId: string;
  sessionName: string;
  invoices: PortalFeeInvoice[];
  totals: FeeTotals;
  feeHeads: FeeHeadTotal[];
}

export function getInvoiceAdjustmentTotal(invoice: PortalFeeInvoice): number {
  const total = (invoice.adjustments ?? []).reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0,
  );
  return Number(total.toFixed(2));
}

export function getInvoiceTotals(invoice: PortalFeeInvoice): FeeTotals {
  const billed = invoice.lines.reduce(
    (sum, line) => sum + Number(line.amount || 0),
    0,
  );
  const adjusted = getInvoiceAdjustmentTotal(invoice);
  const paid = invoice.receipts.reduce(
    (sum, receipt) => sum + Number(receipt.amount || 0),
    0,
  );
  return {
    billed: Number(billed.toFixed(2)),
    paid: Number(paid.toFixed(2)),
    balance: Number(Math.max(0, billed - adjusted - paid).toFixed(2)),
  };
}

export function isInvoicePayable(invoice: PortalFeeInvoice): boolean {
  const { balance } = getInvoiceTotals(invoice);
  return (
    balance > 0 &&
    (invoice.status === 'ISSUED' || invoice.status === 'PARTIALLY_PAID')
  );
}

export function summarizeInvoices(invoices: PortalFeeInvoice[]): FeeTotals {
  // Cancelled invoices are kept in the list for transparency, but they never
  // contribute to what a family was billed, paid, or still owes.
  const totals = invoices
    .filter((invoice) => invoice.status !== 'CANCELLED')
    .reduce<FeeTotals>(
      (acc, invoice) => {
        const next = getInvoiceTotals(invoice);
        return {
          billed: Number((acc.billed + next.billed).toFixed(2)),
          paid: Number((acc.paid + next.paid).toFixed(2)),
          balance: Number((acc.balance + next.balance).toFixed(2)),
        };
      },
      { billed: 0, paid: 0, balance: 0 },
    );
  return totals;
}

export function summarizeFeeHeads(invoices: PortalFeeInvoice[]): FeeHeadTotal[] {
  const heads = new Map<string, number>();
  for (const invoice of invoices) {
    if (invoice.status === 'CANCELLED') continue;
    for (const line of invoice.lines) {
      const name = line.feeTypeName.trim() || 'Other fee';
      heads.set(name, (heads.get(name) ?? 0) + Number(line.amount || 0));
    }
  }
  return [...heads.entries()]
    .map(([name, amount]) => ({ name, amount: Number(amount.toFixed(2)) }))
    .sort((a, b) => b.amount - a.amount);
}

export function groupFeeInvoicesBySession(
  invoices: PortalFeeInvoice[],
): FeeSessionGroup[] {
  const groups = new Map<string, FeeSessionGroup>();
  for (const invoice of invoices) {
    const sessionId = invoice.academicSession.id;
    let group = groups.get(sessionId);
    if (!group) {
      group = {
        sessionId,
        sessionName: invoice.academicSession.name,
        invoices: [],
        totals: { billed: 0, paid: 0, balance: 0 },
        feeHeads: [],
      };
      groups.set(sessionId, group);
    }
    group.invoices.push(invoice);
  }
  return [...groups.values()].map((group) => ({
    ...group,
    totals: summarizeInvoices(group.invoices),
    feeHeads: summarizeFeeHeads(group.invoices),
  }));
}

export function attendanceBreakdown(records: PortalAttendanceRecord[]) {
  const counts = { present: 0, absent: 0, late: 0, excused: 0, total: 0 };
  for (const record of records) {
    counts.total += 1;
    if (record.status === 'PRESENT') counts.present += 1;
    else if (record.status === 'ABSENT') counts.absent += 1;
    else if (record.status === 'LATE') counts.late += 1;
    else if (record.status === 'EXCUSED') counts.excused += 1;
  }
  const attended = counts.present + counts.late;
  const percentage = counts.total
    ? Math.round((attended / counts.total) * 100)
    : 0;
  return { ...counts, attended, percentage };
}

/**
 * Question options may arrive as a JSON array, a JSON-encoded string, or an
 * object keyed by option label. Normalize all shapes for the quiz runner.
 */
export function parseQuizOptions(value: unknown): string[] {
  let source: unknown = value;
  if (typeof value === 'string') {
    try {
      source = JSON.parse(value);
    } catch {
      const trimmed = value.trim();
      return trimmed ? [trimmed] : [];
    }
  }
  if (Array.isArray(source)) {
    return source
      .map((item) => {
        if (typeof item === 'string' || typeof item === 'number') {
          return String(item).trim();
        }
        if (item && typeof item === 'object') {
          const record = item as Record<string, unknown>;
          const candidate =
            record.text ?? record.label ?? record.value ?? record.option;
          return typeof candidate === 'string' ? candidate.trim() : '';
        }
        return '';
      })
      .filter(Boolean);
  }
  if (source && typeof source === 'object') {
    return Object.entries(source as Record<string, unknown>)
      .map(([, value]) => {
        if (typeof value === 'string' || typeof value === 'number') {
          return String(value).trim();
        }
        if (value && typeof value === 'object') {
          const record = value as Record<string, unknown>;
          const candidate = record.text ?? record.label ?? record.value;
          return typeof candidate === 'string' ? candidate.trim() : '';
        }
        return '';
      })
      .filter(Boolean);
  }
  return [];
}

export function getQuizMaxScore(quiz: PortalQuiz): number {
  return quiz.questions.reduce(
    (sum, question) =>
      sum + Number(question.marksOverride ?? question.questionItem.marks ?? 0),
    0,
  );
}

export function sortTimetableSlots(
  slots: PortalTimetableSlot[],
): PortalTimetableSlot[] {
  return [...slots].sort((a, b) => {
    const dayDiff =
      DAY_ORDER.indexOf(a.dayOfWeek) - DAY_ORDER.indexOf(b.dayOfWeek);
    if (dayDiff !== 0) return dayDiff;
    return a.startTime.localeCompare(b.startTime);
  });
}

export function groupTimetableByDay(
  slots: PortalTimetableSlot[],
): Array<{ day: PortalTimetableSlot['dayOfWeek']; slots: PortalTimetableSlot[] }> {
  const sorted = sortTimetableSlots(slots);
  const grouped: Array<{
    day: PortalTimetableSlot['dayOfWeek'];
    slots: PortalTimetableSlot[];
  }> = [];
  for (const day of DAY_ORDER) {
    const daySlots = sorted.filter((slot) => slot.dayOfWeek === day);
    if (daySlots.length) grouped.push({ day, slots: daySlots });
  }
  return grouped;
}
