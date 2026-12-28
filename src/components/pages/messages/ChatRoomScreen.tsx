import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { KeyboardAwareView, useKeyboardVisible } from '@/components/ui/keyboard';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as DocumentPicker from 'expo-document-picker';
import { Lock, MessageSquare, Pin } from 'lucide-react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { useChatRoomTyping } from '@/hooks/use-chat-room-typing';
import { getAppLocale } from '@/i18n';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatChatDateDivider, getChatDateKey } from '@/lib/formatters';
import {
  applyCommunicationSeenReceipt,
  callFeatureForKind,
  capabilityForFeature,
  communicationErrorKey,
  markOptimisticMessageFailed,
  mergeCommunicationMessages,
  normalizeAttachmentSelection,
  policyDenialKey,
  removeOptimisticMessage,
} from '@/lib/communication-helpers';
import { communicationEvents } from '@/lib/communicationEvents';
import {
  downloadCommunicationAttachment,
  uploadCommunicationAttachment,
} from '@/lib/communicationApi';
import {
  emitCommunicationAck,
  isCommunicationSocketConnected,
  type CommunicationSocketAck,
} from '@/lib/communicationSocket';
import { startOutgoingCall } from '@/lib/communicationCallManager';
import { isCommunicationActorOnline, useCommunicationPresenceStore } from '@/stores/useCommunicationPresenceStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationAttachmentView,
  CommunicationBlockView,
  CommunicationCallKind,
  CommunicationCapabilities,
  CommunicationCapabilitiesView,
  CommunicationChatTarget,
  CommunicationGroupMeta,
  CommunicationMe,
  CommunicationMessageView,
  CommunicationMessagesResponse,
  CommunicationSeenReceipt,
} from '@/types/communication';
import ChatComposer from './ChatComposer';
import ChatMessageBubble from './ChatMessageBubble';
import ChatRoomHeader from './ChatRoomHeader';
import CommunicationConsentSheet from './CommunicationConsentSheet';
import CommunicationSafetySheet from './CommunicationSafetySheet';
import GroupMembersSheet from './GroupMembersSheet';

interface ChatRoomScreenProps {
  conversation: CommunicationChatTarget;
  me: CommunicationMe;
  onBack: () => void;
}

const BLOCKED_DECISION = { allowed: false, code: 'BLOCKED' as const };

export default function ChatRoomScreen({
  conversation,
  me,
  onBack,
}: ChatRoomScreenProps) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const presenceByKey = useCommunicationPresenceStore((s) => s.byKey);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const [messages, setMessages] = useState<CommunicationMessageView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(
    isCommunicationSocketConnected(),
  );
  const [safetyOpen, setSafetyOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [groupInfoOpen, setGroupInfoOpen] = useState(false);
  const [groupMeta, setGroupMeta] = useState<CommunicationGroupMeta | null>(
    conversation.group ?? null,
  );

  useEffect(() => {
    setGroupMeta(conversation.group ?? null);
  }, [conversation.group, conversation.id]);

  const other = conversation.other;
  const selfKey = me.actor.key;
  const isGroup = conversation.kind === 'CLASS_GROUP' || Boolean(groupMeta);
  const isReadOnlyGroup = Boolean(groupMeta && !groupMeta.canSend);
  const canPin = Boolean(groupMeta?.canManage);

  const {
    typingLabel,
    clearTypingForActor,
    notifyTyping,
    handleTypingTextChange,
  } = useChatRoomTyping(conversation.id, selfKey, isReadOnlyGroup);

  const blocksQuery = useQuery({
    queryKey: ['communication', 'blocks'],
    queryFn: () =>
      apiRequest<{ blocks: CommunicationBlockView[] }>(
        apiEndpoint.communication.blocks,
      ),
    enabled: !isGroup,
    staleTime: 15_000,
  });
  const blocked =
    !isGroup &&
    Boolean(blocksQuery.data?.blocks.some((block) => block.targetKey === other.key));

  const capabilitiesQuery = useQuery({
    queryKey: ['communication', 'capabilities', other.role, other.id],
    queryFn: () =>
      apiRequest<CommunicationCapabilitiesView>(
        apiEndpoint.communication.capabilities(other.role, other.id),
      ),
    enabled: !isGroup,
    staleTime: 15_000,
  });

  const effectiveCapabilities: CommunicationCapabilities = useMemo(() => {
    if (isGroup) return conversation.capabilities;
    if (blocked) {
      return {
        chat: BLOCKED_DECISION,
        document: BLOCKED_DECISION,
        voiceCall: BLOCKED_DECISION,
        videoCall: BLOCKED_DECISION,
      };
    }
    return capabilitiesQuery.data?.capabilities ?? conversation.capabilities;
  }, [isGroup, blocked, capabilitiesQuery.data?.capabilities, conversation.capabilities]);

  const online = isGroup
    ? false
    : isCommunicationActorOnline(
        presenceByKey,
        other.key,
        capabilitiesQuery.data?.online ?? conversation.online ?? false,
      );

  const canManageConsent =
    !isGroup && me.actor.role === 'PARENT' && other.role === 'TEACHER';
  const linkedStudents = useMemo(() => {
    if (me.actor.role !== 'PARENT') return [];
    const profileStudents = authUser?.parentProfile?.students ?? [];
    return me.linkedStudentIds.map((id) => {
      const found = profileStudents.find((item) => item.student.id === id);
      return {
        id,
        name: found
          ? `${found.student.firstName} ${found.student.lastName}`.trim()
          : t('Student'),
      };
    });
  }, [authUser?.parentProfile?.students, me.actor.role, me.linkedStudentIds, t]);

  const markSeen = useCallback(
    (messageId?: string) => {
      if (isCommunicationSocketConnected()) {
        void emitCommunicationAck('chat:seen', {
          conversationId: conversation.id,
          ...(messageId ? { messageId } : {}),
        }).catch(() => undefined);
        return;
      }
      void apiRequest<CommunicationSeenReceipt>(
        apiEndpoint.communication.read(conversation.id),
        {
          method: 'POST',
          body: JSON.stringify(messageId ? { messageId } : {}),
        },
      )
        .then((receipt) =>
          setMessages((prev) =>
            applyCommunicationSeenReceipt(prev, selfKey, receipt),
          ),
        )
        .catch(() => undefined);
    },
    [conversation.id, selfKey],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(null);
    setMessages([]);
    setHasMore(false);
    void (async () => {
      try {
        const res = await apiRequest<CommunicationMessagesResponse>(
          apiEndpoint.communication.messages(conversation.id),
        );
        if (!active) return;
        setMessages(res.messages);
        setHasMore(res.hasMore);
        const lastIncoming = [...res.messages]
          .reverse()
          .find((message) => message.senderKey !== selfKey);
        if (lastIncoming) markSeen(lastIncoming.id);
      } catch (error) {
        if (active) setLoadError(communicationErrorKey(error));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [conversation.id, markSeen, reloadToken, selfKey]);

  useEffect(() => {
    const handleConnect = () => {
      setSocketConnected(true);
      void emitCommunicationAck('chat:join', {
        conversationId: conversation.id,
      })
        .then((ack) => {
          if (ack.ok) return;
          showToast({
            message: t(
              communicationErrorKey({
                code: ack.errorCode,
                errorParams: ack.errorParams,
                message: ack.message,
              }),
            ),
            type: 'error',
          });
        })
        .catch(() => undefined);
    };
    const offConnected = communicationEvents.on('socket:connected', handleConnect);
    const offDisconnected = communicationEvents.on('socket:disconnected', () =>
      setSocketConnected(false),
    );
    const offMessage = communicationEvents.on(
      'chat:message',
      (message: CommunicationMessageView) => {
        if (!message || message.conversationId !== conversation.id) return;
        setMessages((prev) => mergeCommunicationMessages(prev, [message]));
        if (message.senderKey !== selfKey) {
          clearTypingForActor(message.senderKey);
          markSeen(message.id);
        }
      },
    );
    const offUpdated = communicationEvents.on(
      'chat:message:updated',
      (message: CommunicationMessageView) => {
        if (!message || message.conversationId !== conversation.id) return;
        setMessages((prev) => mergeCommunicationMessages(prev, [message]));
      },
    );
    const offSeen = communicationEvents.on(
      'chat:seen',
      (receipt: CommunicationSeenReceipt) => {
        if (!receipt || receipt.conversationId !== conversation.id) return;
        setMessages((prev) =>
          applyCommunicationSeenReceipt(prev, selfKey, receipt),
        );
      },
    );
    if (isCommunicationSocketConnected()) handleConnect();
    else setSocketConnected(false);
    return () => {
      offConnected();
      offDisconnected();
      offMessage();
      offUpdated();
      offSeen();
    };
  }, [clearTypingForActor, conversation.id, markSeen, selfKey, showToast, t]);

  const keyboardVisible = useKeyboardVisible();
  const lastMessageId = messages.length
    ? messages[messages.length - 1].id
    : null;
  useEffect(() => {
    if (loading || !lastMessageId) return;
    scrollRef.current?.scrollToEnd({ animated: true });
    if (!keyboardVisible) return;
    const timer = setTimeout(
      () => scrollRef.current?.scrollToEnd({ animated: true }),
      320,
    );
    return () => clearTimeout(timer);
  }, [lastMessageId, loading, keyboardVisible]);

  async function refreshSafetyState() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['communication', 'blocks'] }),
      queryClient.invalidateQueries({
        queryKey: ['communication', 'capabilities', other.role, other.id],
      }),
      queryClient.invalidateQueries({ queryKey: ['communication', 'contacts'] }),
      queryClient.invalidateQueries({
        queryKey: ['communication', 'conversations'],
      }),
    ]);
  }

  async function handleLoadMore() {
    if (!hasMore || loadingMore || !messages.length) return;
    setLoadingMore(true);
    try {
      const res = await apiRequest<CommunicationMessagesResponse>(
        `${apiEndpoint.communication.messages(conversation.id)}?before=${encodeURIComponent(messages[0].createdAt)}&limit=50`,
      );
      setMessages((prev) => mergeCommunicationMessages(res.messages, prev));
      setHasMore(res.hasMore);
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setLoadingMore(false);
    }
  }

  async function handleSend() {
    const body = text.trim();
    if (!body || sending) return;
    if (isReadOnlyGroup) {
      showToast({
        message: t('Only staff and teachers can post in this announcement group.'),
        type: 'warning',
      });
      return;
    }
    if (!isGroup && !effectiveCapabilities.chat.allowed) {
      showToast({
        message: t(policyDenialKey(effectiveCapabilities.chat)),
        type: 'warning',
      });
      return;
    }
    notifyTyping(false);
    setSending(true);
    setText('');
    const tempId = `tmp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const optimistic: CommunicationMessageView = {
      id: tempId,
      conversationId: conversation.id,
      senderKey: selfKey,
      senderRole: me.actor.role,
      senderId: me.actor.id,
      senderDisplayName: me.actor.displayName,
      type: 'TEXT',
      body,
      clientTempId: tempId,
      createdAt: new Date().toISOString(),
      seen: false,
      attachment: null,
      pending: true,
    };
    setMessages((prev) => mergeCommunicationMessages(prev, [optimistic]));
    try {
      let saved: CommunicationMessageView | null = null;
      if (isCommunicationSocketConnected()) {
        const ack = (await emitCommunicationAck(
          'chat:send',
          { conversationId: conversation.id, body, clientTempId: tempId },
          10_000,
        )) as CommunicationSocketAck & { message?: CommunicationMessageView };
        if (!ack.ok || !ack.message) {
          throw Object.assign(new Error(ack.message || 'Unable to send message.'), {
            code: ack.errorCode,
            errorParams: ack.errorParams,
          });
        }
        saved = ack.message;
      } else {
        const res = await apiRequest<{ message: CommunicationMessageView }>(
          apiEndpoint.communication.messages(conversation.id),
          {
            method: 'POST',
            body: JSON.stringify({ body, clientTempId: tempId }),
          },
        );
        saved = res.message;
      }
      const savedMessage = saved;
      if (savedMessage) {
        setMessages((prev) =>
          mergeCommunicationMessages(prev, [savedMessage]),
        );
      }
    } catch (error) {
      setMessages((prev) => markOptimisticMessageFailed(prev, tempId));
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setSending(false);
    }
  }

  function handleRetryFailed(message: CommunicationMessageView) {
    if (message.pending) return;
    setMessages((prev) => removeOptimisticMessage(prev, message.id));
    if (message.type === 'TEXT' && message.body) setText(message.body);
  }

  async function handlePickDocument() {
    if (uploading) return;
    if (!effectiveCapabilities.document.allowed) {
      showToast({
        message: t(policyDenialKey(effectiveCapabilities.document)),
        type: 'warning',
      });
      return;
    }
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const validation = normalizeAttachmentSelection({
        fileName: asset.name,
        mimeType: asset.mimeType,
        sizeBytes: asset.size,
      });
      if (!validation.ok) {
        const key =
          validation.reason === 'size'
            ? 'File is too large (maximum 10 MB).'
            : validation.reason === 'empty'
              ? 'File is empty.'
              : 'Only PDF, DOC, DOCX, XLSX, JPG, and PNG documents up to 10 MB are allowed.';
        showToast({ message: t(key), type: 'warning' });
        return;
      }
      setUploading(true);
      const caption = text.trim();
      const uploaded = await uploadCommunicationAttachment(
        conversation.id,
        {
          uri: asset.uri,
          name: validation.fileName,
          mimeType: validation.mimeType,
          size: asset.size,
        },
        caption || undefined,
      );
      if (caption) setText('');
      setMessages((prev) => mergeCommunicationMessages(prev, [uploaded]));
      void queryClient.invalidateQueries({
        queryKey: ['communication', 'conversations'],
      });
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(attachment: CommunicationAttachmentView) {
    if (downloadingId) return;
    setDownloadingId(attachment.id);
    try {
      await downloadCommunicationAttachment(attachment);
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setDownloadingId(null);
    }
  }

  function handleStartCall(kind: CommunicationCallKind) {
    if (blocked) {
      showToast({
        message: t('Communication is blocked for this user.'),
        type: 'warning',
      });
      return;
    }
    const decision = capabilityForFeature(
      effectiveCapabilities,
      callFeatureForKind(kind),
    );
    if (!decision.allowed) {
      showToast({ message: t(policyDenialKey(decision)), type: 'warning' });
      return;
    }
    void startOutgoingCall(conversation.id, kind);
  }

  async function handleTogglePin(message: CommunicationMessageView) {
    if (!canPin) return;
    try {
      const res = await apiRequest<{ message: CommunicationMessageView }>(
        apiEndpoint.communication.pinMessage(conversation.id, message.id),
        {
          method: 'PATCH',
          body: JSON.stringify({ isPinned: !message.isPinned }),
        },
      );
      setMessages((prev) => mergeCommunicationMessages(prev, [res.message]));
      showToast({ message: t('Pinned message updated.'), type: 'success' });
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    }
  }

  const latestPinned = useMemo(() => {
    const pinned = messages.filter((m) => m.isPinned);
    return pinned.length > 0 ? pinned[pinned.length - 1] : null;
  }, [messages]);

  const voiceDecision = effectiveCapabilities.voiceCall;
  const callPolicyHint =
    !isGroup &&
    !voiceDecision.allowed &&
    voiceDecision.code &&
    voiceDecision.code !== 'NOT_ALLOWED' &&
    voiceDecision.code !== 'BLOCKED'
      ? t(policyDenialKey(voiceDecision))
      : null;
  const canVoiceCall = !isGroup && !blocked && effectiveCapabilities.voiceCall.allowed;
  const canVideoCall = !isGroup && !blocked && effectiveCapabilities.videoCall.allowed;

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ChatRoomHeader
        other={other}
        group={groupMeta}
        online={online}
        blocked={blocked}
        typingLabel={typingLabel}
        canVoiceCall={canVoiceCall}
        canVideoCall={canVideoCall}
        callPolicyHint={callPolicyHint}
        socketConnected={socketConnected}
        onBack={onBack}
        onStartCall={handleStartCall}
        onOpenOptions={() => setSafetyOpen(true)}
        onOpenGroupInfo={isGroup ? () => setGroupInfoOpen(true) : undefined}
        onUnblockPress={() => setSafetyOpen(true)}
      />

      {latestPinned ? (
        <View className="flex-row items-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-2">
          <Pin size={13} color={PORTAL_COLORS.amber} />
          <Text
            numberOfLines={1}
            className="flex-1 text-[11.5px] font-medium text-amber-800 dark:text-amber-300"
          >
            {t('Pinned')}: {latestPinned.body || latestPinned.attachment?.fileName || ''}
          </Text>
          {canPin ? (
            <Pressable onPress={() => void handleTogglePin(latestPinned)}>
              <Text className="text-[11px] font-bold text-amber-700 dark:text-amber-300">
                {t('Unpin')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <ScrollView
        ref={scrollRef}
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 16, gap: 12, flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <View className="flex-1 items-center justify-center py-10">
            <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
          </View>
        ) : loadError && messages.length === 0 ? (
          <EmptyState
            error={t(loadError)}
            onRetry={() => setReloadToken((value) => value + 1)}
          />
        ) : (
          <>
            {hasMore ? (
              <Pressable
                onPress={() => void handleLoadMore()}
                disabled={loadingMore}
                accessibilityRole="button"
                className="mb-2 self-center rounded-full border border-canvas-border bg-white px-4 py-2 dark:border-white/10 dark:bg-navy-card"
              >
                <Text className="text-[11px] font-semibold text-primary">
                  {loadingMore ? t('Loading...') : t('Load older messages')}
                </Text>
              </Pressable>
            ) : null}

            {messages.length === 0 ? (
              <View className="flex-1 items-center justify-center py-10">
                <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft dark:bg-white/10">
                  <MessageSquare size={20} color={PORTAL_COLORS.primary} />
                </View>
                <Text className="mt-3 text-xs font-medium text-navy-muted dark:text-slate-400">
                  {t('Start a conversation with')} {other.displayName}
                </Text>
              </View>
            ) : (
              messages.map((message, idx) => {
                const dateKey = getChatDateKey(message.createdAt);
                const prevKey = idx > 0 ? getChatDateKey(messages[idx - 1].createdAt) : null;
                const showDatePill = dateKey !== prevKey;
                const dateLabel = showDatePill
                  ? formatChatDateDivider(message.createdAt, getAppLocale(), {
                      today: t('Today'),
                      yesterday: t('Yesterday'),
                    })
                  : null;
                return (
                  <React.Fragment key={message.id}>
                    {dateLabel ? (
                      <View className="my-1 self-center rounded-full border border-[#e9dfd3] bg-white px-4 py-1.5 dark:border-white/12 dark:bg-[#182034]">
                        <Text className="text-[11.5px] font-semibold text-[#64748b] dark:text-slate-300">
                          {dateLabel}
                        </Text>
                      </View>
                    ) : null}
                    <ChatMessageBubble
                      message={message}
                      isMine={message.senderKey === selfKey}
                      isGroup={isGroup}
                      canPin={canPin}
                      downloading={downloadingId === message.attachment?.id}
                      onDownload={(attachment) => void handleDownload(attachment)}
                      onRetry={handleRetryFailed}
                      onTogglePin={canPin ? (msg) => void handleTogglePin(msg) : undefined}
                    />
                  </React.Fragment>
                );
              })
            )}
          </>
        )}
      </ScrollView>

      {isReadOnlyGroup ? (
        <View className="flex-row items-center justify-center gap-2 border-t border-amber-500/20 bg-amber-500/10 px-4 py-3.5">
          <Lock size={14} color={PORTAL_COLORS.amber} />
          <Text className="text-center text-xs font-medium text-amber-800 dark:text-amber-300">
            {t('Only staff and teachers can send messages in this announcement group.')}
          </Text>
        </View>
      ) : (
        <ChatComposer
          text={text}
          onChangeText={(next) => {
            setText(next);
            handleTypingTextChange(next);
          }}
          onSend={() => void handleSend()}
          onAttach={() => void handlePickDocument()}
          sending={sending}
          uploading={uploading}
          canAttach={effectiveCapabilities.document.allowed}
          disabled={!isGroup && blocked}
        />
      )}

      {!isGroup ? (
        <>
          <CommunicationSafetySheet
            visible={safetyOpen}
            onClose={() => setSafetyOpen(false)}
            other={other}
            conversationId={conversation.id}
            blocked={blocked}
            canManageConsent={canManageConsent}
            onOpenConsent={() => setConsentOpen(true)}
            onSafetyChanged={() => void refreshSafetyState()}
          />
          <CommunicationConsentSheet
            visible={consentOpen}
            onClose={() => setConsentOpen(false)}
            teacher={other.role === 'TEACHER' ? other : null}
            linkedStudents={linkedStudents}
            onUpdated={() => void refreshSafetyState()}
          />
        </>
      ) : groupMeta ? (
        <GroupMembersSheet
          visible={groupInfoOpen}
          conversationId={conversation.id}
          group={groupMeta}
          onClose={() => setGroupInfoOpen(false)}
          onUpdated={(next) => {
            setGroupMeta(next);
            void queryClient.invalidateQueries({
              queryKey: ['communication', 'conversations'],
            });
          }}
        />
      ) : null}
    </KeyboardAwareView>
  );
}
