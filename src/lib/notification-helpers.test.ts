import assert from 'node:assert/strict';
import test from 'node:test';
import {
  resolveExaminationStatus,
  resolveNotificationTargetRoute,
} from './notification-helpers.ts';

test('resolveNotificationTargetRoute resolves explicit routes and actionUrls', () => {
  assert.equal(
    resolveNotificationTargetRoute({ metadata: { route: 'results' } }, 'STUDENT'),
    'results',
  );
  assert.equal(
    resolveNotificationTargetRoute({ actionUrl: '/teacher-leaves' }, 'TEACHER'),
    'teacher-leaves',
  );
  assert.equal(
    resolveNotificationTargetRoute({ metadata: { route: 'unknown-screen' } }, 'PARENT'),
    null,
  );
});

test('resolveNotificationTargetRoute maps domain kinds per role', () => {
  assert.equal(
    resolveNotificationTargetRoute({ metadata: { kind: 'EXAM_CREATED' } }, 'STUDENT'),
    'results',
  );
  assert.equal(
    resolveNotificationTargetRoute({ metadata: { kind: 'EXAM_CREATED' } }, 'TEACHER'),
    'teacher-exams',
  );
  assert.equal(
    resolveNotificationTargetRoute({ metadata: { kind: 'QUIZ_PUBLISHED' } }, 'TEACHER'),
    'teacher-quizzes',
  );
  assert.equal(
    resolveNotificationTargetRoute({ metadata: { kind: 'QUIZ_PUBLISHED' } }, 'PARENT'),
    'quizzes',
  );
  assert.equal(
    resolveNotificationTargetRoute({ metadata: { kind: 'INCOMING_CALL' } }, 'STUDENT'),
    'message',
  );
  assert.equal(
    resolveNotificationTargetRoute({ type: 'PAYMENT' }, 'PARENT'),
    'fees',
  );
});

test('resolveExaminationStatus classifies UPCOMING, ONGOING, COMPLETED, and PUBLISHED', () => {
  const now = new Date('2026-12-26T12:00:00.000Z');
  assert.equal(
    resolveExaminationStatus(
      { startsOn: '2026-12-28', endsOn: '2027-01-05', isPublished: false },
      now,
    ),
    'UPCOMING',
  );
  assert.equal(
    resolveExaminationStatus(
      { startsOn: '2026-12-20', endsOn: '2026-12-28', isPublished: false },
      now,
    ),
    'ONGOING',
  );
  assert.equal(
    resolveExaminationStatus(
      { startsOn: '2026-12-01', endsOn: '2026-12-10', isPublished: false },
      now,
    ),
    'COMPLETED',
  );
  assert.equal(
    resolveExaminationStatus(
      { startsOn: '2026-12-01', endsOn: '2026-12-10', isPublished: true },
      now,
    ),
    'PUBLISHED',
  );
  assert.equal(
    resolveExaminationStatus(
      { startsOn: '2026-12-20', endsOn: '2026-12-28', results: [{ id: 'r1' }] },
      now,
    ),
    'PUBLISHED',
  );
});
