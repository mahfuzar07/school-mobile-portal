export type CommunicationActorKind = 'STUDENT' | 'PARENT' | 'TEACHER' | 'STAFF';

export type CommunicationContactGroup =
  | 'TEACHER'
  | 'STAFF'
  | 'MANAGEMENT'
  | 'STUDENT'
  | 'PARENT';

export type CommunicationConversationKind = 'DIRECT' | 'CLASS_GROUP';

export type CommunicationGroupAudience =
  | 'STUDENTS'
  | 'PARENTS'
  | 'STUDENTS_AND_PARENTS';

export type CommunicationGroupPostingMode = 'EVERYONE' | 'STAFF_ONLY';

export type CommunicationFeatureKey =
  | 'chat'
  | 'document'
  | 'voiceCall'
  | 'videoCall';

export type CommunicationPolicyCode =
  | 'NOT_ALLOWED'
  | 'SELF'
  | 'BLOCKED'
  | 'NOT_ASSIGNED_CLASS'
  | 'PARENT_CONSENT_REQUIRED'
  | 'OUTSIDE_SCHOOL_HOURS'
  | 'GROUP_STAFF_ONLY';

export interface CommunicationPolicyDecision {
  allowed: boolean;
  code?: CommunicationPolicyCode;
  reason?: string;
}

export interface CommunicationCapabilities {
  chat: CommunicationPolicyDecision;
  document: CommunicationPolicyDecision;
  voiceCall: CommunicationPolicyDecision;
  videoCall: CommunicationPolicyDecision;
}

export interface CommunicationActorSummary {
  key: string;
  role: CommunicationActorKind;
  contactGroup?: CommunicationContactGroup;
  id: string;
  displayName: string;
  subtitle: string | null;
  avatarUrl: string | null;
}

export interface CommunicationGroupMeta {
  title: string;
  description: string | null;
  schoolClassId: string;
  schoolClassName: string;
  classSectionId: string | null;
  classSectionName: string | null;
  audience: CommunicationGroupAudience;
  postingMode: CommunicationGroupPostingMode;
  memberCount: number;
  canSend: boolean;
  canManage: boolean;
  createdByActorKey: string | null;
}

export interface CommunicationGroupSectionTarget {
  id: string;
  name: string;
  studentCount: number;
  parentCount: number;
}

export interface CommunicationGroupTarget {
  id: string;
  name: string;
  code: string | null;
  studentCount: number;
  parentCount: number;
  isAssigned: boolean;
  sections: CommunicationGroupSectionTarget[];
}

export interface CommunicationGroupMemberView extends CommunicationActorSummary {
  online: boolean;
}

export interface CommunicationTypingEvent {
  conversationId: string;
  actorKey: string;
  displayName: string;
  isTyping: boolean;
}

export interface CommunicationChatTarget {
  id: string;
  kind?: CommunicationConversationKind;
  other: CommunicationActorSummary;
  group?: CommunicationGroupMeta | null;
  capabilities: CommunicationCapabilities;
  online?: boolean;
}

export interface CommunicationMe {
  actor: CommunicationActorSummary;
  linkedStudentIds: string[];
}

export interface CommunicationAttachmentView {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  downloadUrl: string;
  createdAt: string;
}

export interface CommunicationMessageView {
  id: string;
  conversationId: string;
  senderKey: string;
  senderRole: CommunicationActorKind;
  senderId: string;
  senderDisplayName?: string | null;
  type: 'TEXT' | 'DOCUMENT';
  body: string | null;
  isPinned?: boolean;
  clientTempId: string | null;
  createdAt: string;
  seen: boolean;
  attachment: CommunicationAttachmentView | null;
  /** Client-only optimistic state; never persisted or sent by the API. */
  pending?: boolean;
  failed?: boolean;
}

export interface CommunicationConversationView {
  id: string;
  pairKey: string;
  kind?: CommunicationConversationKind;
  other: CommunicationActorSummary;
  group?: CommunicationGroupMeta | null;
  lastMessagePreview: string | null;
  lastMessageAt: string | null;
  lastReadAt: string | null;
  otherLastReadAt: string | null;
  unreadCount: number;
  online: boolean;
  capabilities: CommunicationCapabilities;
  createdAt: string;
  updatedAt: string;
}

export interface CreatedConversationView {
  id: string;
  pairKey: string;
  other: CommunicationActorSummary;
  capabilities: CommunicationCapabilities;
  createdAt: string;
}

export interface CommunicationContactView
  extends CommunicationActorSummary {
  capabilities: CommunicationCapabilities;
  blocked: boolean;
  online: boolean;
}

export interface CommunicationCapabilitiesView {
  other: CommunicationActorSummary;
  capabilities: CommunicationCapabilities;
  online: boolean;
}

export interface CommunicationMessagesResponse {
  messages: CommunicationMessageView[];
  hasMore: boolean;
  otherLastReadAt: string | null;
}

export interface CommunicationSeenReceipt {
  conversationId: string;
  readerKey: string;
  lastReadAt: string;
  messageId: string | null;
}

export type CommunicationCallKind = 'VOICE' | 'VIDEO';

export type CommunicationCallStatus =
  | 'RINGING'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'MISSED'
  | 'BUSY'
  | 'ENDED'
  | 'CANCELLED';

export interface CommunicationCallView {
  id: string;
  conversationId: string;
  callerKey: string;
  calleeKey: string;
  kind: CommunicationCallKind;
  status: CommunicationCallStatus;
  direction: 'OUTBOUND' | 'INBOUND';
  peer: CommunicationActorSummary | null;
  createdAt: string;
  answeredAt: string | null;
  endedAt: string | null;
  endedByKey: string | null;
  endReason: string | null;
  durationSeconds: number | null;
}

export interface CommunicationIceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

export interface CommunicationCallHistoryResponse {
  calls: CommunicationCallView[];
  hasMore: boolean;
}

export interface CommunicationConsentView {
  studentId: string;
  teacherId: string;
  granted: boolean;
  updatedAt: string;
}

export interface CommunicationBlockView {
  targetKey: string;
  target: CommunicationActorSummary | null;
  createdAt: string;
}

export interface CommunicationReportCategory {
  value: 'ABUSE' | 'HARASSMENT' | 'SPAM' | 'IMPERSONATION' | 'OTHER';
}
