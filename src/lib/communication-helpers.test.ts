import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyCommunicationSeenReceipt,
  classifyContactGroup,
  communicationErrorKey,
  formatCallDuration,
  formatCommunicationBytes,
  groupContactsByCategory,
  isSelfInitiatedCall,
  mergeCommunicationMessages,
  normalizeAttachmentSelection,
  policyDenialKey,
  removeOptimisticMessage,
  sortConversationsByLatest,
  validateAttachmentSelection,
} from './communication-helpers.ts';
import type { CommunicationMessageView } from '../types/communication.ts';

function message(
  id: string,
  overrides: Partial<CommunicationMessageView> = {},
): CommunicationMessageView {
  return {
    id,
    conversationId: 'conv-1',
    senderKey: 'TEACHER:t1',
    senderRole: 'TEACHER',
    senderId: 't1',
    type: 'TEXT',
    body: id,
    clientTempId: null,
    createdAt: '2026-12-25T04:00:00.000Z',
    seen: false,
    attachment: null,
    ...overrides,
  };
}

test('attachment selection accepts allowed extensions under 10 MB only', () => {
  assert.deepEqual(
    validateAttachmentSelection({
      fileName: 'report.PDF',
      mimeType: 'application/pdf',
      sizeBytes: 1024,
    }),
    { ok: true },
  );
  assert.deepEqual(
    validateAttachmentSelection({
      fileName: 'sheet.xlsx',
      mimeType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      sizeBytes: 10 * 1024 * 1024,
    }),
    { ok: true },
  );
  assert.deepEqual(
    validateAttachmentSelection({
      fileName: 'script.exe',
      mimeType: 'application/octet-stream',
      sizeBytes: 10,
    }),
    { ok: false, reason: 'type' },
  );
  assert.deepEqual(
    validateAttachmentSelection({
      fileName: 'report.pdf',
      mimeType: 'application/pdf',
      sizeBytes: 10 * 1024 * 1024 + 1,
    }),
    { ok: false, reason: 'size' },
  );
  assert.deepEqual(
    validateAttachmentSelection({
      fileName: 'photo.jpg',
      mimeType: 'image/jpeg',
      sizeBytes: 0,
    }),
    { ok: false, reason: 'empty' },
  );
  // Android SAF / Google Drive often omits file size
  assert.deepEqual(
    normalizeAttachmentSelection({
      fileName: 'homework.pdf',
      mimeType: 'application/octet-stream',
      sizeBytes: null,
    }),
    { ok: true, fileName: 'homework.pdf', mimeType: 'application/pdf' },
  );
  assert.deepEqual(
    normalizeAttachmentSelection({
      fileName: '1000012345',
      mimeType: 'image/jpg',
      sizeBytes: undefined,
    }),
    { ok: true, fileName: '1000012345.jpg', mimeType: 'image/jpeg' },
  );
  assert.deepEqual(
    normalizeAttachmentSelection({
      fileName: 'scan.webp',
      mimeType: 'image/webp',
      sizeBytes: 2048,
    }),
    { ok: true, fileName: 'scan.webp', mimeType: 'image/webp' },
  );
});

test('merge removes optimistic echo and keeps seen flags monotonic', () => {
  const optimistic = message('tmp-1', {
    clientTempId: 'tmp-1',
    body: 'Hello',
  });
  const confirmed = message('m-1', {
    clientTempId: 'tmp-1',
    body: 'Hello',
    seen: false,
  });
  const merged = mergeCommunicationMessages([optimistic], [confirmed]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].id, 'm-1');

  const seen = mergeCommunicationMessages(
    [{ ...confirmed, seen: true }],
    [{ ...confirmed, seen: false }],
  );
  assert.equal(seen[0].seen, true);
});

test('seen receipt marks only own messages up to the read timestamp', () => {
  const ownOld = message('m-1', {
    createdAt: '2026-12-25T04:00:00.000Z',
  });
  const ownNew = message('m-2', {
    createdAt: '2026-12-25T04:10:00.000Z',
  });
  const incoming = message('m-3', {
    senderKey: 'PARENT:p1',
    senderRole: 'PARENT',
    senderId: 'p1',
  });
  const updated = applyCommunicationSeenReceipt(
    [ownOld, ownNew, incoming],
    'TEACHER:t1',
    {
      conversationId: 'conv-1',
      readerKey: 'PARENT:p1',
      lastReadAt: '2026-12-25T04:05:00.000Z',
      messageId: 'm-1',
    },
  );
  assert.equal(updated.find((item) => item.id === 'm-1')?.seen, true);
  assert.equal(updated.find((item) => item.id === 'm-2')?.seen, false);
  assert.equal(updated.find((item) => item.id === 'm-3')?.seen, false);
  assert.equal(
    applyCommunicationSeenReceipt(updated, 'TEACHER:t1', {
      conversationId: 'conv-1',
      readerKey: 'TEACHER:t1',
      lastReadAt: '2026-12-25T05:00:00.000Z',
      messageId: null,
    }),
    updated,
  );
});

test('optimistic message removal removes failed echo by temp id', () => {
  const rows = [
    message('m-1'),
    message('tmp-2', { clientTempId: 'tmp-2' }),
  ];
  assert.deepEqual(
    removeOptimisticMessage(rows, 'tmp-2').map((row) => row.id),
    ['m-1'],
  );
});

test('formatters produce readable sizes and call durations', () => {
  assert.equal(formatCommunicationBytes(512), '512 B');
  assert.equal(formatCommunicationBytes(1536), '1.5 KB');
  assert.equal(formatCommunicationBytes(2.5 * 1024 * 1024), '2.5 MB');
  assert.equal(formatCallDuration(0), '00:00');
  assert.equal(formatCallDuration(65), '01:05');
  assert.equal(formatCallDuration(3661), '1:01:01');
  assert.equal(formatCallDuration(-5), '00:00');
});

test('policy and socket error keys map to localized message keys', () => {
  assert.equal(
    policyDenialKey({ allowed: false, code: 'PARENT_CONSENT_REQUIRED' }),
    'Parent consent is required for student calls.',
  );
  assert.equal(
    policyDenialKey({ allowed: false, code: 'OUTSIDE_SCHOOL_HOURS' }),
    'Calls are only allowed during school hours.',
  );
  assert.equal(
    communicationErrorKey({
      code: 'COMMUNICATION_NOT_ALLOWED',
      errorParams: { reason: 'BLOCKED' },
    }),
    'Communication is blocked for this user.',
  );
  assert.equal(
    communicationErrorKey({ errorCode: 'COMMUNICATION_USER_OFFLINE' }),
    'User is offline',
  );
  assert.equal(
    communicationErrorKey({ errorCode: 'COMMUNICATION_USER_BUSY' }),
    'User is busy',
  );
  assert.equal(
    communicationErrorKey({ errorCode: 'COMMUNICATION_CALL_EXPIRED' }),
    'Call is no longer available',
  );
  assert.equal(
    communicationErrorKey(new Error('Network down')),
    'Network down',
  );
});

test('isSelfInitiatedCall blocks caller phone from ringing as incoming', () => {
  assert.equal(
    isSelfInitiatedCall({ direction: 'OUTBOUND', callerKey: 'STUDENT:s1' }, null),
    true,
  );
  assert.equal(
    isSelfInitiatedCall(
      { direction: 'INBOUND', callerKey: 'TEACHER:t1' },
      { type: 'TEACHER', teacherProfile: { id: 't1' } },
    ),
    true,
  );
  assert.equal(
    isSelfInitiatedCall(
      { direction: 'INBOUND', callerKey: 'PARENT:p1' },
      { type: 'PARENT', parentProfile: { id: 'p1' } },
    ),
    true,
  );
  assert.equal(
    isSelfInitiatedCall(
      { direction: 'INBOUND', callerKey: 'TEACHER:t1' },
      { type: 'STUDENT', studentProfile: { id: 's1' } },
    ),
    false,
  );
});

test('groupContactsByCategory divides contacts in Teacher -> Staff -> Management order', () => {
  const sections = groupContactsByCategory([
    {
      role: 'STAFF' as const,
      displayName: 'Principal Karim',
      subtitle: 'Principal',
    },
    {
      role: 'STAFF' as const,
      displayName: 'Rina Office',
      subtitle: 'Accountant',
    },
    {
      role: 'TEACHER' as const,
      displayName: 'Zara Mam',
      subtitle: 'Math',
    },
    {
      role: 'TEACHER' as const,
      displayName: 'Arif Sir',
      subtitle: 'Science',
    },
    {
      role: 'STAFF' as const,
      contactGroup: 'MANAGEMENT' as const,
      displayName: 'Ali Admin',
      subtitle: 'EMP-001',
    },
  ]);

  assert.deepEqual(
    sections.map((s) => s.key),
    ['TEACHER', 'STAFF', 'MANAGEMENT'],
  );
  assert.deepEqual(
    sections[0].data.map((c) => c.displayName),
    ['Arif Sir', 'Zara Mam'],
  );
  assert.deepEqual(
    sections[1].data.map((c) => c.displayName),
    ['Rina Office'],
  );
  assert.deepEqual(
    sections[2].data.map((c) => c.displayName),
    ['Ali Admin', 'Principal Karim'],
  );
  assert.equal(
    classifyContactGroup({ role: 'STAFF', subtitle: 'School Staff' }),
    'STAFF',
  );
  assert.equal(
    classifyContactGroup({ role: 'STAFF', subtitle: 'Director' }),
    'MANAGEMENT',
  );
});

test('sortConversationsByLatest places most recent chat at the top', () => {
  const sorted = sortConversationsByLatest([
    { id: 'empty-new', lastMessageAt: null, updatedAt: '2026-12-30T10:00:00.000Z' },
    { id: 'older-chat', lastMessageAt: '2026-12-29T08:00:00.000Z' },
    { id: 'latest-chat', lastMessageAt: '2026-12-30T09:00:00.000Z' },
  ]);
  assert.deepEqual(
    sorted.map((c) => c.id),
    ['latest-chat', 'older-chat', 'empty-new'],
  );
});
