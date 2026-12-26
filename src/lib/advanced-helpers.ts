import type { PortalCertificate, PortalExamResult, PortalFeeInvoice } from '../types/portal.ts';

export interface ResultTrendPoint {
  label: string;
  gpa: number;
  percentage: number;
}

export interface SubjectAverage {
  name: string;
  avgPct: number;
}

export interface ResultAnalyticsSummary {
  trend: ResultTrendPoint[];
  avgGpa: number | null;
  avgPercentage: number | null;
  strongSubjects: SubjectAverage[];
  needsFocusSubjects: SubjectAverage[];
}

function toNum(value: string | number | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Computes GPA trend series and subject strengths/focus areas from published
 * exam results for visual charts inside the mobile Results screen.
 */
export function computeResultAnalytics(
  results: PortalExamResult[],
): ResultAnalyticsSummary {
  if (!results.length) {
    return {
      trend: [],
      avgGpa: null,
      avgPercentage: null,
      strongSubjects: [],
      needsFocusSubjects: [],
    };
  }

  const ordered = [...results].reverse().slice(-6);
  const trend: ResultTrendPoint[] = ordered.map((item) => ({
    label: item.examination.name.split(' ')[0].slice(0, 8),
    gpa: toNum(item.gpa),
    percentage: Math.round(toNum(item.percentage)),
  }));

  const avgGpa =
    Math.round(
      (results.reduce((s, r) => s + toNum(r.gpa), 0) / results.length) * 100,
    ) / 100;
  const avgPercentage = Math.round(
    results.reduce((s, r) => s + toNum(r.percentage), 0) / results.length,
  );

  const subjectMap = new Map<string, { sum: number; count: number }>();
  for (const r of results) {
    for (const sub of r.subjects ?? []) {
      if (sub.isAbsent || sub.isExempted) continue;
      const name = sub.schoolSubject.name;
      const prev = subjectMap.get(name) ?? { sum: 0, count: 0 };
      subjectMap.set(name, {
        sum: prev.sum + toNum(sub.percentage),
        count: prev.count + 1,
      });
    }
  }

  const averaged: SubjectAverage[] = [...subjectMap.entries()].map(
    ([name, val]) => ({
      name,
      avgPct: Math.round(val.sum / val.count),
    }),
  );

  const strongSubjects = averaged
    .filter((s) => s.avgPct >= 75)
    .sort((a, b) => b.avgPct - a.avgPct)
    .slice(0, 4);
  const needsFocusSubjects = averaged
    .filter((s) => s.avgPct < 60)
    .sort((a, b) => a.avgPct - b.avgPct)
    .slice(0, 4);

  return { trend, avgGpa, avgPercentage, strongSubjects, needsFocusSubjects };
}

/**
 * Generates a deterministic square finder+data verification matrix from a
 * student ID or certificate verification code for SVG display.
 */
export function buildQrMatrix(seed: string, size = 15): boolean[][] {
  const safeSize = Math.max(11, size | 1);
  const matrix: boolean[][] = Array.from({ length: safeSize }, () =>
    Array.from({ length: safeSize }, () => false),
  );

  const drawFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r += 1) {
      for (let c = 0; c < 5; c += 1) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        if (r0 + r < safeSize && c0 + c < safeSize) {
          matrix[r0 + r][c0 + c] = border || center;
        }
      }
    }
  };

  drawFinder(0, 0);
  drawFinder(0, safeSize - 5);
  drawFinder(safeSize - 5, 0);

  let hash = 2166136261;
  const text = seed || 'projuktik-school';
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let r = 0; r < safeSize; r += 1) {
    for (let c = 0; c < safeSize; c += 1) {
      const inTopLeft = r < 6 && c < 6;
      const inTopRight = r < 6 && c >= safeSize - 6;
      const inBottomLeft = r >= safeSize - 6 && c < 6;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      hash ^= (r * 31 + c * 17) ^ text.charCodeAt((r + c) % text.length);
      hash = Math.imul(hash, 16777619);
      matrix[r][c] = (hash >>> 0) % 2 === 0;
    }
  }

  return matrix;
}

export function formatFeeReceiptShareText(
  invoice: PortalFeeInvoice,
  studentName: string,
  schoolName: string,
): string {
  const totalBilled = invoice.lines.reduce((s, l) => s + toNum(l.amount), 0);
  const totalPaid = invoice.receipts.reduce((s, r) => s + toNum(r.amount), 0);
  const balance = Math.max(0, totalBilled - totalPaid);
  return [
    `${schoolName} — Fee Receipt`,
    `Student: ${studentName}`,
    `Invoice: #${invoice.invoiceNumber}`,
    `Status: ${invoice.status}`,
    `Total Billed: BDT ${totalBilled.toFixed(2)}`,
    `Total Paid: BDT ${totalPaid.toFixed(2)}`,
    `Balance Due: BDT ${balance.toFixed(2)}`,
    invoice.receipts.length
      ? `Receipts: ${invoice.receipts.map((r) => `#${r.receiptNumber} (BDT ${toNum(r.amount).toFixed(2)})`).join(', ')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function formatCertificateShareText(
  cert: PortalCertificate,
  studentName: string,
  schoolName: string,
): string {
  return [
    `${schoolName} — ${cert.type.replaceAll('_', ' ')}`,
    `Student: ${studentName}`,
    cert.examination?.name ? `Exam: ${cert.examination.name}` : '',
    cert.academicSession?.name ? `Session: ${cert.academicSession.name}` : '',
    `Certificate No: ${cert.certificateNumber}`,
    `Verification Code: ${cert.verificationCode}`,
    `Issued: ${String(cert.issuedAt).slice(0, 10)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function canAccessAdminMobile(
  permissions?: string[] | null,
  isSchoolOwner?: boolean,
): boolean {
  if (isSchoolOwner) return true;
  if (!Array.isArray(permissions)) return false;
  return (
    permissions.includes('*') ||
    permissions.includes('report:read') ||
    permissions.includes('school-notice:publish') ||
    permissions.includes('attendance:approve')
  );
}
