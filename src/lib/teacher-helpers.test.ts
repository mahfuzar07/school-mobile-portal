import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  countTeacherAttendanceStatuses,
  deriveTeacherClassOptions,
  deriveTeacherSubjectOptions,
  isValidYmd,
  normalizeAttendanceStatus,
  shiftYmd,
} from './teacher-helpers.ts';

describe('teacher-helpers', () => {
  it('shifts YYYY-MM-DD dates accurately across month boundaries', () => {
    assert.equal(shiftYmd('2026-12-31', 1), '2027-01-01');
    assert.equal(shiftYmd('2026-03-01', -1), '2026-02-28');
    assert.equal(shiftYmd('2026-12-26', 2), '2026-12-28');
  });

  it('validates real calendar dates in YYYY-MM-DD format', () => {
    assert.equal(isValidYmd('2026-12-26'), true);
    assert.equal(isValidYmd('2026-02-30'), false);
    assert.equal(isValidYmd('26-12-2026'), false);
    assert.equal(isValidYmd('invalid'), false);
  });

  it('preserves EXCUSED attendance status instead of collapsing to ABSENT', () => {
    assert.equal(normalizeAttendanceStatus('EXCUSED'), 'EXCUSED');
    assert.equal(normalizeAttendanceStatus('LATE'), 'LATE');
    assert.equal(normalizeAttendanceStatus('ABSENT'), 'ABSENT');
    assert.equal(normalizeAttendanceStatus('PRESENT'), 'PRESENT');
    assert.equal(normalizeAttendanceStatus(null), 'PRESENT');
    assert.equal(normalizeAttendanceStatus(undefined), 'PRESENT');
  });

  it('counts all four attendance statuses', () => {
    assert.deepEqual(
      countTeacherAttendanceStatuses(['PRESENT', 'PRESENT', 'LATE', 'ABSENT', 'EXCUSED']),
      { PRESENT: 2, ABSENT: 1, LATE: 1, EXCUSED: 1 },
    );
  });

  it('derives deduplicated teacher class and subject options from timetable slots', () => {
    const slots = [
      {
        dayOfWeek: 'SUNDAY',
        academicSessionId: 'ses-1',
        schoolClass: { id: 'c1', name: 'Class 8' },
        classSection: { id: 's1', name: 'A' },
        schoolSubject: { id: 'sub1', name: 'Math' },
      },
      {
        dayOfWeek: 'MONDAY',
        academicSessionId: 'ses-1',
        schoolClass: { id: 'c1', name: 'Class 8' },
        classSection: { id: 's1', name: 'A' },
        schoolSubject: { id: 'sub1', name: 'Math' },
      },
      {
        dayOfWeek: 'MONDAY',
        academicSessionId: 'ses-1',
        schoolClass: { id: 'c2', name: 'Class 9' },
        classSection: { id: 's2', name: 'B' },
        schoolSubject: { id: 'sub2', name: 'Physics' },
      },
    ];

    assert.equal(deriveTeacherClassOptions(slots, 'SUNDAY').length, 1);
    assert.equal(deriveTeacherClassOptions(slots, null).length, 2);
    assert.equal(deriveTeacherSubjectOptions(slots).length, 2);
    assert.equal(deriveTeacherSubjectOptions(slots)[0].label, 'Math · Class 8 (A)');
  });
});
