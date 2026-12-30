import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react-native';
import { KeyboardAwareView, useKeyboardVisible } from '@/components/ui/keyboard';
import { Text } from '@/components/ui/AppText';
import { useChatRoomMessages } from '@/hooks/use-chat-room-messages';
import { useChatRoomTyping } from '@/hooks/use-chat-room-typing';
import { apiRequest } from '@/lib/apiClient';
import { startOutgoingCall } from '@/lib/communicationCallManager';
import {
  callFeatureForKind,
  capabilityForFeature,
  policyDenialKey,
} from '@/lib/communication-helpers';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import {
  isCommunicationActorOnline,
  useCommunicationPresenceStore,
} from '@/stores/useCommunicationPresenceStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationBlockView,
  CommunicationCallKind,
  CommunicationCapabilities,
  CommunicationCapabilitiesView,
  CommunicationChatTarget,
  CommunicationGroupMeta,
  CommunicationMe,
} from '@/types/communication';
import ChatComposer from './ChatComposer';
import ChatMessageFeed from './ChatMessageFeed';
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

  const chat = useChatRoomMessages({
    conversationId: conversation.id,
    me,
    isGroup,
    isReadOnlyGroup,
    canPin,
    effectiveCapabilities,
    clearTypingForActor,
    notifyTyping,
  });

  const keyboardVisible = useKeyboardVisible();
  const lastMessageId = chat.messages.length
    ? chat.messages[chat.messages.length - 1].id
    : null;
  useEffect(() => {
    if (chat.loading || !lastMessageId) return;
    scrollRef.current?.scrollToEnd({ animated: true });
    if (!keyboardVisible) return;
    const timer = setTimeout(
      () => scrollRef.current?.scrollToEnd({ animated: true }),
      320,
    );
    return () => clearTimeout(timer);
  }, [lastMessageId, chat.loading, keyboardVisible]);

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
        socketConnected={chat.socketConnected}
        onBack={onBack}
        onStartCall={handleStartCall}
        onOpenOptions={() => setSafetyOpen(true)}
        onOpenGroupInfo={isGroup ? () => setGroupInfoOpen(true) : undefined}
        onUnblockPress={() => setSafetyOpen(true)}
      />

      <ChatMessageFeed
        scrollRef={scrollRef}
        messages={chat.messages}
        loading={chat.loading}
        loadError={chat.loadError}
        hasMore={chat.hasMore}
        loadingMore={chat.loadingMore}
        latestPinned={chat.latestPinned}
        selfKey={selfKey}
        otherDisplayName={other.displayName}
        isGroup={isGroup}
        canPin={canPin}
        downloadingId={chat.downloadingId}
        onRetryLoad={chat.retryLoad}
        onLoadMore={() => void chat.handleLoadMore()}
        onDownload={(attachment) => void chat.handleDownload(attachment)}
        onRetryFailed={chat.handleRetryFailed}
        onTogglePin={(msg) => void chat.handleTogglePin(msg)}
      />

      {isReadOnlyGroup ? (
        <View className="flex-row items-center justify-center gap-2 border-t border-amber-500/20 bg-amber-500/10 px-4 py-3.5">
          <Lock size={14} color={PORTAL_COLORS.amber} />
          <Text className="text-center text-xs font-medium text-amber-800 dark:text-amber-300">
            {t('Only staff and teachers can send messages in this announcement group.')}
          </Text>
        </View>
      ) : (
        <ChatComposer
          text={chat.text}
          onChangeText={(next) => {
            chat.setText(next);
            handleTypingTextChange(next);
          }}
          onSend={() => void chat.handleSend()}
          onAttach={() => void chat.handlePickDocument()}
          sending={chat.sending}
          uploading={chat.uploading}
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
