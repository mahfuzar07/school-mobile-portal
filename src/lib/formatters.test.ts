import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatChatDateDivider,
  formatCompactBdt,
  formatGpa,
  formatMoneyBdt,
  formatScore,
  getChatDateKey,
  getNextTodaySlot,
  toneForInvoiceStatus,
  toneForLeaveStatus,
} from './formatters.ts';

describe('formatters', () => {
  it('formats GPA values to 2 decimal places cleanly with fallback dash', () => {
    assert.equal(formatGpa(4.75, 'en-US'), '4.75');
    assert.equal(formatGpa('5.00', 'en-US'), '5.00');
    assert.equal(formatGpa(4.5, 'en-US'), '4.50');
    assert.equal(formatGpa(4, 'en-US'), '4.00');
    assert.equal(formatGpa(undefined, 'en-US'), '—');
    assert.equal(formatGpa(null, 'en-US'), '—');
    assert.equal(formatGpa('not-a-num', 'en-US'), '—');
  });

  it('formats score values without unnecessary trailing zeroes', () => {
    assert.equal(formatScore(95, 'en-US'), '95');
    assert.equal(formatScore('87.50', 'en-US'), '87.5');
    assert.equal(formatScore(undefined, 'en-US'), '—');
  });

  it('formats compact BDT amounts cleanly for hero KPI tiles', () => {
    assert.equal(formatCompactBdt(0, 'en-US'), '৳0');
    assert.equal(formatCompactBdt(750, 'en-US'), '৳750');
    assert.equal(formatCompactBdt(3500, 'en-US'), '৳3.5k');
    assert.equal(formatCompactBdt(4000, 'en-US'), '৳4k');
  });

  it('formats BDT currency consistently', () => {
    assert.equal(formatMoneyBdt(1250), '৳1250');
    assert.equal(formatMoneyBdt(1250, (n) => n.toLocaleString('en-US')), '৳1,250');
  });

  it('maps leave and invoice statuses to semantic tones', () => {
    assert.equal(toneForLeaveStatus('APPROVED'), 'success');
    assert.equal(toneForLeaveStatus('REJECTED'), 'danger');
    assert.equal(toneForLeaveStatus('CANCELLED'), 'neutral');
    assert.equal(toneForLeaveStatus('PENDING'), 'warning');

    assert.equal(toneForInvoiceStatus('PAID'), 'success');
    assert.equal(toneForInvoiceStatus('PARTIALLY_PAID'), 'warning');
    assert.equal(toneForInvoiceStatus('CANCELLED'), 'danger');
    assert.equal(toneForInvoiceStatus('ISSUED'), 'info');
  });

  it('finds ongoing or next upcoming class slot for today', () => {
    // Saturday 2026-12-26 09:15 local time
    const now = new Date(2026, 11, 26, 9, 15);
    const slots = [
      { id: '1', dayOfWeek: 'SATURDAY', startTime: '08:00', endTime: '08:45' },
      { id: '2', dayOfWeek: 'SATURDAY', startTime: '09:00', endTime: '09:45' },
      { id: '3', dayOfWeek: 'SATURDAY', startTime: '10:00', endTime: '10:45' },
      { id: '4', dayOfWeek: 'SUNDAY', startTime: '08:00', endTime: '08:45' },
    ];
    const ongoing = getNextTodaySlot(slots, now);
    assert.equal(ongoing?.slot.id, '2');
    assert.equal(ongoing?.isOngoing, true);

    const upcoming = getNextTodaySlot(slots, new Date(2026, 11, 26, 9, 50));
    assert.equal(upcoming?.slot.id, '3');
    assert.equal(upcoming?.isOngoing, false);

    assert.equal(getNextTodaySlot(slots, new Date(2026, 11, 26, 12, 0)), null);
  });

  it('formats chat date dividers for today, yesterday, and older dates', () => {
    const now = new Date(2026, 11, 26, 14, 0);
    const todayMsg = new Date(2026, 11, 26, 10, 32).toISOString();
    const yestMsg = new Date(2026, 11, 25, 19, 10).toISOString();
    const olderMsg = new Date(2026, 11, 18, 9, 0).toISOString();

    assert.equal(
      formatChatDateDivider(todayMsg, 'en-US', { today: 'Today', yesterday: 'Yesterday' }, now),
      'Today',
    );
    assert.equal(
      formatChatDateDivider(yestMsg, 'en-US', { today: 'Today', yesterday: 'Yesterday' }, now),
      'Yesterday',
    );
    assert.notEqual(getChatDateKey(todayMsg), getChatDateKey(yestMsg));
    assert.ok(
      formatChatDateDivider(olderMsg, 'en-US', { today: 'Today', yesterday: 'Yesterday' }, now).includes('18'),
    );
  });
});
