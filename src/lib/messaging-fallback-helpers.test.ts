import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  getLegacyConversationPeerInfo,
  isCommunicationServerError,
} from './messaging-fallback-helpers.ts';

describe('messaging-fallback-helpers', () => {
  it('detects 5xx, 404, and missing-table communication errors', () => {
    assert.equal(isCommunicationServerError({ status: 500, message: 'boom' }), true);
    assert.equal(isCommunicationServerError({ status: 502 }), true);
    assert.equal(isCommunicationServerError({ status: 404 }), true);
    assert.equal(isCommunicationServerError(new Error('Request failed (500)')), true);
    assert.equal(isCommunicationServerError(new Error('Internal server error')), true);
    assert.equal(isCommunicationServerError(new Error('table does not exist')), true);
  });

  it('does not fall back on auth or permission errors', () => {
    assert.equal(isCommunicationServerError({ status: 401, message: 'Unauthorized' }), false);
    assert.equal(isCommunicationServerError({ status: 403, message: 'Forbidden' }), false);
    assert.equal(isCommunicationServerError(null), false);
  });

  it('derives peer info for teacher vs student/parent views', () => {
    const conv = {
      id: 'c1',
      teacherId: 't1',
      studentId: 's1',
      participantUserId: 'u1',
      lastMessageText: 'Hello',
      lastMessageAt: null,
      teacher: {
        id: 't1',
        firstName: 'Rahim',
        lastName: 'Uddin',
        department: 'Mathematics',
        teacherCode: 'TCH-01',
      },
      student: {
        id: 's1',
        admissionNumber: 'ADM-101',
        firstName: 'Ayesha',
        lastName: 'Akter',
      },
    };
    assert.deepEqual(getLegacyConversationPeerInfo(conv, 'TEACHER'), {
      name: 'Ayesha Akter',
      subtitle: 'ID: ADM-101',
    });
    assert.deepEqual(getLegacyConversationPeerInfo(conv, 'STUDENT'), {
      name: 'Rahim Uddin',
      subtitle: 'Mathematics',
    });
    assert.deepEqual(getLegacyConversationPeerInfo(conv, 'PARENT'), {
      name: 'Rahim Uddin',
      subtitle: 'Mathematics',
    });
  });
});
