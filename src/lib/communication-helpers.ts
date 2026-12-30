import type {
  CommunicationActorSummary,
  CommunicationCallKind,
  CommunicationCallStatus,
  CommunicationCapabilities,
  CommunicationContactGroup,
  CommunicationMessageView,
  CommunicationPolicyCode,
  CommunicationPolicyDecision,
  CommunicationSeenReceipt,
} from '../types/communication.ts';

export const COMMUNICATION_ATTACHMENT_MAX_BYTES = 10 * 1024 * 1024;

export const COMMUNICATION_ATTACHMENT_MIME_BY_EXTENSION: Record<string, string> =
  {
    '.pdf': 'application/pdf',
    '.doc': 'application/msword',
    '.docx':
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xlsx':
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.webp': 'image/webp',
  };

const DEFAULT_EXTENSION_BY_MIME: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    '.docx',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const MIME_ALIASES: Record<string, string> = {
  'image/jpg': 'image/jpeg',
  'application/x-pdf': 'application/pdf',
  'application/acrobat': 'application/pdf',
};

const GENERIC_BINARY_MIMES = new Set([
  '',
  'application/octet-stream',
  'binary/octet-stream',
]);

export const COMMUNICATION_ATTACHMENT_MIMES = [
  ...new Set(Object.values(COMMUNICATION_ATTACHMENT_MIME_BY_EXTENSION)),
];

const POLICY_DENIAL_KEYS: Record<CommunicationPolicyCode, string> = {
  NOT_ALLOWED: 'This communication is not allowed.',
  SELF: 'You cannot communicate with yourself.',
  BLOCKED: 'Communication is blocked for this user.',
  NOT_ASSIGNED_CLASS: 'This user is not in your assigned class.',
  PARENT_CONSENT_REQUIRED: 'Parent consent is required for student calls.',
  OUTSIDE_SCHOOL_HOURS: 'Calls are only allowed during school hours.',
  GROUP_STAFF_ONLY: 'Only staff and teachers can post in this announcement group.',
};

export function policyDenialKey(
  decision: CommunicationPolicyDecision,
): string {
  return decision.code
    ? POLICY_DENIAL_KEYS[decision.code]
    : 'This communication is not allowed.';
}

/**
 * Pure guard preventing a caller's own device from ever ringing as an incoming
 * call due to echo events or multi-socket room membership.
 */
export function isSelfInitiatedCall(
  call: { direction?: string | null; callerKey?: string | null } | null | undefined,
  currentUser: {
    type?: string | null;
    studentProfile?: { id?: string | null } | null;
    parentProfile?: { id?: string | null } | null;
    teacherProfile?: { id?: string | null } | null;
  } | null | undefined,
): boolean {
  if (!call) return false;
  if (call.direction === 'OUTBOUND') return true;
  const callerKey = call.callerKey?.trim();
  if (!callerKey || !currentUser) return false;
  if (currentUser.type === 'STUDENT' && currentUser.studentProfile?.id) {
    return callerKey === `STUDENT:${currentUser.studentProfile.id}`;
  }
  if (currentUser.type === 'PARENT' && currentUser.parentProfile?.id) {
    return callerKey === `PARENT:${currentUser.parentProfile.id}`;
  }
  if (currentUser.type === 'TEACHER' && currentUser.teacherProfile?.id) {
    return callerKey === `TEACHER:${currentUser.teacherProfile.id}`;
  }
  return false;
}

export function roleLabelKey(role: string): string {
  switch (role) {
    case 'STAFF':
      return 'Staff';
    case 'MANAGEMENT':
      return 'Management';
    case 'TEACHER':
      return 'Teacher';
    case 'PARENT':
      return 'Parent';
    default:
      return 'Student';
  }
}

export const CONTACT_GROUP_ORDER: readonly CommunicationContactGroup[] = [
  'TEACHER',
  'STAFF',
  'MANAGEMENT',
  'STUDENT',
  'PARENT',
];

const MANAGEMENT_SUBTITLE_PATTERN =
  /\b(owner|super\s*admin|school\s*admin|admin|administrator|management|principal|headmaster|head\s*mistress|head\s*teacher|director|chairman|founder|managing|trustee|dean|superintendent|bursar|registrar|controller|chief|ceo|president|vice\s*president)\b/i;

export function classifyContactGroup(
  contact: Pick<CommunicationActorSummary, 'role' | 'subtitle' | 'contactGroup'>,
): CommunicationContactGroup {
  if (contact.contactGroup) return contact.contactGroup;
  if (contact.role === 'TEACHER') return 'TEACHER';
  if (contact.role === 'STUDENT') return 'STUDENT';
  if (contact.role === 'PARENT') return 'PARENT';
  if (contact.subtitle && MANAGEMENT_SUBTITLE_PATTERN.test(contact.subtitle)) {
    return 'MANAGEMENT';
  }
  return 'STAFF';
}

export function contactGroupLabelKey(group: CommunicationContactGroup): string {
  switch (group) {
    case 'TEACHER':
      return 'Teachers';
    case 'STAFF':
      return 'Staff';
    case 'MANAGEMENT':
      return 'Management';
    case 'STUDENT':
      return 'Students';
    case 'PARENT':
      return 'Parents';
  }
}

export interface ContactSection<T> {
  key: CommunicationContactGroup;
  titleKey: string;
  data: T[];
}

export function groupContactsByCategory<
  T extends Pick<
    CommunicationActorSummary,
    'role' | 'subtitle' | 'contactGroup' | 'displayName'
  >,
>(contacts: T[]): ContactSection<T>[] {
  const buckets = new Map<CommunicationContactGroup, T[]>();
  for (const contact of contacts) {
    const group = classifyContactGroup(contact);
    const list = buckets.get(group);
    if (list) {
      list.push(contact);
    } else {
      buckets.set(group, [contact]);
    }
  }
  const sections: ContactSection<T>[] = [];
  for (const key of CONTACT_GROUP_ORDER) {
    const list = buckets.get(key);
    if (!list || list.length === 0) continue;
    list.sort((a, b) => a.displayName.localeCompare(b.displayName));
    sections.push({
      key,
      titleKey: contactGroupLabelKey(key),
      data: list,
    });
  }
  return sections;
}

function toTimestampMs(value: string | null | undefined): number {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Keeps the most recently chatted conversations strictly at the top.
 * Conversations with an actual `lastMessageAt` always rank above unmessaged ones.
 */
export function sortConversationsByLatest<
  T extends {
    lastMessageAt: string | null;
    updatedAt?: string | null;
    createdAt?: string | null;
  },
>(conversations: T[]): T[] {
  return [...conversations].sort((a, b) => {
    const aMsg = toTimestampMs(a.lastMessageAt);
    const bMsg = toTimestampMs(b.lastMessageAt);
    if (aMsg !== bMsg) return bMsg - aMsg;
    const aFallback = Math.max(toTimestampMs(a.updatedAt), toTimestampMs(a.createdAt));
    const bFallback = Math.max(toTimestampMs(b.updatedAt), toTimestampMs(b.createdAt));
    return bFallback - aFallback;
  });
}

export function capabilityForFeature(
  capabilities: CommunicationCapabilities,
  feature: 'chat' | 'document' | 'voiceCall' | 'videoCall',
): CommunicationPolicyDecision {
  return capabilities[feature];
}

export function callFeatureForKind(
  kind: CommunicationCallKind,
): 'voiceCall' | 'videoCall' {
  return kind === 'VOICE' ? 'voiceCall' : 'videoCall';
}

export function callKindLabelKey(kind: CommunicationCallKind): string {
  return kind === 'VOICE' ? 'Voice call' : 'Video call';
}

export function callStatusLabelKey(status: CommunicationCallStatus): string {
  switch (status) {
    case 'RINGING':
      return 'Calling...';
    case 'ACCEPTED':
      return 'Ongoing';
    case 'REJECTED':
      return 'Declined';
    case 'MISSED':
      return 'Missed';
    case 'BUSY':
      return 'Busy';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return 'Ended';
  }
}

export function normalizeAttachmentSelection(input: {
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
}):
  | { ok: true; fileName: string; mimeType: string }
  | { ok: false; reason: 'type' | 'size' | 'empty' } {
  const rawName = String(input.fileName ?? '').trim();
  const rawMime = String(input.mimeType ?? '')
    .split(';')[0]
    .trim()
    .toLowerCase();
  const normalizedMime = MIME_ALIASES[rawMime] ?? rawMime;

  let fileName = rawName || 'document';
  const dot = fileName.lastIndexOf('.');
  let extension = dot > 0 ? fileName.slice(dot).toLowerCase() : '';

  if (!extension) {
    const inferredExt = DEFAULT_EXTENSION_BY_MIME[normalizedMime];
    if (!inferredExt) return { ok: false, reason: 'type' };
    fileName = `${fileName}${inferredExt}`;
    extension = inferredExt;
  }

  const expectedMime = COMMUNICATION_ATTACHMENT_MIME_BY_EXTENSION[extension];
  if (!expectedMime) return { ok: false, reason: 'type' };

  if (
    !GENERIC_BINARY_MIMES.has(normalizedMime) &&
    normalizedMime !== expectedMime
  ) {
    return { ok: false, reason: 'type' };
  }

  const size = input.sizeBytes;
  if (typeof size === 'number' && Number.isFinite(size)) {
    if (size <= 0) return { ok: false, reason: 'empty' };
    if (size > COMMUNICATION_ATTACHMENT_MAX_BYTES) {
      return { ok: false, reason: 'size' };
    }
  }

  return { ok: true, fileName, mimeType: expectedMime };
}

export function validateAttachmentSelection(input: {
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
}): { ok: true } | { ok: false; reason: 'type' | 'size' | 'empty' } {
  const result = normalizeAttachmentSelection(input);
  return result.ok ? { ok: true } : result;
}

export function formatCommunicationBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatCallDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(totalSeconds) ? totalSeconds : 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (value: number) => String(value).padStart(2, '0');
  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

function messageTimestamp(message: CommunicationMessageView): number {
  const value = new Date(message.createdAt).getTime();
  return Number.isFinite(value) ? value : 0;
}

/**
 * Merge server or socket message snapshots without duplicating optimistic
 * entries. A message with the same clientTempId replaces the local echo; a
 * repeated id keeps the already-known seen flag rather than regressing it.
 */
export function mergeCommunicationMessages(
  existing: CommunicationMessageView[],
  incoming: CommunicationMessageView[],
): CommunicationMessageView[] {
  const byId = new Map<string, CommunicationMessageView>();
  const tempToId = new Map<string, string>();
  for (const message of existing) {
    byId.set(message.id, message);
    if (message.clientTempId) {
      tempToId.set(message.clientTempId, message.id);
    }
  }
  for (const message of incoming) {
    const linkedId = message.clientTempId
      ? tempToId.get(message.clientTempId)
      : undefined;
    if (linkedId && linkedId !== message.id) {
      const optimistic = byId.get(linkedId);
      byId.delete(linkedId);
      const seen = Boolean(optimistic?.seen || message.seen);
      byId.set(message.id, { ...message, seen });
      if (message.clientTempId) {
        tempToId.set(message.clientTempId, message.id);
      }
      continue;
    }
    const previous = byId.get(message.id);
    const seen = Boolean(previous?.seen || message.seen);
    byId.set(message.id, previous ? { ...message, seen } : message);
    if (message.clientTempId) {
      tempToId.set(message.clientTempId, message.id);
    }
  }
  return [...byId.values()].sort((a, b) => {
    const diff = messageTimestamp(a) - messageTimestamp(b);
    if (diff !== 0) return diff;
    return a.id.localeCompare(b.id);
  });
}

export function applyCommunicationSeenReceipt(
  messages: CommunicationMessageView[],
  selfKey: string | null | undefined,
  receipt: CommunicationSeenReceipt,
): CommunicationMessageView[] {
  if (!selfKey || receipt.readerKey === selfKey) return messages;
  const readAt = new Date(receipt.lastReadAt).getTime();
  if (!Number.isFinite(readAt)) return messages;
  let changed = false;
  const next = messages.map((message) => {
    if (
      message.senderKey === selfKey &&
      !message.seen &&
      messageTimestamp(message) <= readAt
    ) {
      changed = true;
      return { ...message, seen: true };
    }
    return message;
  });
  return changed ? next : messages;
}

export function removeOptimisticMessage(
  messages: CommunicationMessageView[],
  tempId: string,
): CommunicationMessageView[] {
  return messages.filter(
    (message) => message.id !== tempId && message.clientTempId !== tempId,
  );
}

export function markOptimisticMessageFailed(
  messages: CommunicationMessageView[],
  tempId: string,
): CommunicationMessageView[] {
  return messages.map((message) =>
    message.id === tempId ? { ...message, failed: true } : message,
  );
}

interface ErrorLike {
  code?: unknown;
  errorCode?: unknown;
  errorParams?: unknown;
  message?: unknown;
}

function policyReasonFromError(error: ErrorLike): string | undefined {
  const params = error.errorParams;
  if (!params || typeof params !== 'object') return undefined;
  const reason = (params as Record<string, unknown>).reason;
  return typeof reason === 'string' ? reason : undefined;
}

/**
 * Maps API/socket failures to a translation key where one exists. Unknown
 * failures fall back to the server-provided English message so i18next can
 * display it without hiding diagnostics.
 */
export function communicationErrorKey(error: unknown): string {
  if (!error || typeof error !== 'object') {
    return error instanceof Error ? error.message : 'Request failed.';
  }
  const record = error as ErrorLike;
  const rawCode =
    typeof record.code === 'string'
      ? record.code
      : typeof record.errorCode === 'string'
        ? record.errorCode
        : '';
  switch (rawCode) {
    case 'COMMUNICATION_USER_OFFLINE':
      return 'User is offline';
    case 'COMMUNICATION_USER_BUSY':
      return 'User is busy';
    case 'COMMUNICATION_CALLER_BUSY':
      return 'You are already in a call';
    case 'COMMUNICATION_CALL_EXPIRED':
    case 'COMMUNICATION_CALL_NOT_RINGING':
    case 'COMMUNICATION_CALL_NOT_ACTIVE':
      return 'Call is no longer available';
    case 'COMMUNICATION_NOT_ALLOWED': {
      const reason = policyReasonFromError(record);
      if (reason && reason in POLICY_DENIAL_KEYS) {
        return POLICY_DENIAL_KEYS[reason as CommunicationPolicyCode];
      }
      return 'This communication is not allowed.';
    }
    default:
      return typeof record.message === 'string' && record.message.trim()
        ? record.message
        : 'Request failed.';
  }
}
