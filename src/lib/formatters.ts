import type { PortalFeeInvoice, PortalTimetableSlot } from '../types/portal';

const JS_DAY_TO_ENUM: PortalTimetableSlot['dayOfWeek'][] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

export function formatShortDate(
  value: string | null | undefined,
  locale = 'en-US',
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function getChatDateKey(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'unknown';
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

export function formatChatDateDivider(
  value: string,
  locale = 'en-US',
  labels: { today: string; yesterday: string } = {
    today: 'Today',
    yesterday: 'Yesterday',
  },
  now: Date = new Date(),
): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return labels.today;
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (todayStart.getTime() - msgStart.getTime()) / 86_400_000,
  );
  if (diffDays === 0) return labels.today;
  if (diffDays === 1) return labels.yesterday;
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
}

export function formatLongDate(
  value: string | null | undefined,
  locale = 'en-US',
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatDateTime(
  value: string | null | undefined,
  locale = 'en-US',
): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatGpa(
  value: string | number | null | undefined,
  locale = 'en-US',
): string {
  if (value === undefined || value === null || value === '') return '—';
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return '—';
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 2,
  }).format(parsed);
}

export function formatScore(
  value: string | number | null | undefined,
  locale = 'en-US',
): string {
  if (value === undefined || value === null || value === '') return '—';
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return '—';
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 2,
    minimumFractionDigits: 0,
  }).format(parsed);
}

export function formatCompactBdt(
  amount: number,
  locale = 'en-US',
): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  if (safe >= 1000 && safe < 100_000) {
    const k = safe / 1000;
    const formatted = new Intl.NumberFormat(locale, {
      minimumFractionDigits: k % 1 === 0 ? 0 : 1,
      maximumFractionDigits: 1,
    }).format(k);
    return `৳${formatted}k`;
  }
  return `৳${new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(Math.round(safe))}`;
}

export function formatMoneyBdt(
  value: number,
  numberFormatter: (n: number) => string = (n) => String(n),
): string {
  return `৳${numberFormatter(value)}`;
}

export function toneForLeaveStatus(
  status: string,
): 'success' | 'danger' | 'warning' | 'neutral' {
  if (status === 'APPROVED') return 'success';
  if (status === 'REJECTED') return 'danger';
  if (status === 'CANCELLED') return 'neutral';
  return 'warning';
}

export function toneForInvoiceStatus(
  status: PortalFeeInvoice['status'],
): 'success' | 'warning' | 'danger' | 'info' {
  if (status === 'PAID') return 'success';
  if (status === 'PARTIALLY_PAID') return 'warning';
  if (status === 'CANCELLED') return 'danger';
  return 'info';
}

function toMinutesOfDay(hhmm: string): number | null {
  const match = hhmm.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
  return h * 60 + m;
}

export interface NextClassSlotInfo<T extends { dayOfWeek: string; startTime: string; endTime: string }> {
  slot: T;
  isOngoing: boolean;
}

/**
 * Returns the ongoing or next upcoming class slot for the current day,
 * sorted chronologically by startTime. Returns null if no remaining classes today.
 */
export function getNextTodaySlot<
  T extends { dayOfWeek: string; startTime: string; endTime: string },
>(slots: T[], now: Date = new Date()): NextClassSlotInfo<T> | null {
  const todayDay = JS_DAY_TO_ENUM[now.getDay()] ?? 'SUNDAY';
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const todaySlots = slots
    .filter((s) => s.dayOfWeek === todayDay)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  for (const slot of todaySlots) {
    const start = toMinutesOfDay(slot.startTime);
    const end = toMinutesOfDay(slot.endTime);
    if (start === null || end === null) continue;
    if (nowMinutes >= start && nowMinutes < end) {
      return { slot, isOngoing: true };
    }
    if (start > nowMinutes) {
      return { slot, isOngoing: false };
    }
  }
  return null;
}
