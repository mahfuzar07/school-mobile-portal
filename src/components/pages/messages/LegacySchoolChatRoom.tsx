import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { KeyboardAwareView, useKeyboardVisible } from '@/components/ui/keyboard';
import { Text } from '@/components/ui/AppText';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { getAppLocale } from '@/i18n';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatChatDateDivider, getChatDateKey } from '@/lib/formatters';
import { getLegacyConversationPeerInfo } from '@/lib/messaging-fallback-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { SchoolConversation, SchoolMessage } from '@/types/portal';
import ChatComposer from './ChatComposer';
import { formatChatClockTime } from './ChatMessageBubble';
import ChatRoomHeader from './ChatRoomHeader';

interface LegacySchoolChatRoomProps {
  conversation: SchoolConversation;
  onBack: () => void;
}

export default function LegacySchoolChatRoom({
  conversation,
  onBack,
}: LegacySchoolChatRoomProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const showToast = useLayoutStore((s) => s.showToast);
  const queryClient = useQueryClient();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const peer = getLegacyConversationPeerInfo(conversation, user?.type);
  const isTeacher = user?.type === 'TEACHER';

  const messagesQuery = useQuery({
    queryKey: ['legacy-school-chat-messages', conversation.id],
    queryFn: () =>
      apiRequest<SchoolMessage[]>(apiEndpoint.chat.messages(conversation.id)),
    refetchInterval: 6_000,
  });

  const messages = messagesQuery.data ?? [];
  const keyboardVisible = useKeyboardVisible();

  useEffect(() => {
    if (messages.length > 0) {
      const timer = setTimeout(
        () => scrollRef.current?.scrollToEnd({ animated: true }),
        80,
      );
      return () => clearTimeout(timer);
    }
  }, [messages.length, keyboardVisible]);

  async function handleSend() {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      await apiRequest(apiEndpoint.chat.messages(conversation.id), {
        method: 'POST',
        body: JSON.stringify({ body }),
      });
      setDraft('');
      await Promise.all([
        messagesQuery.refetch(),
        queryClient.invalidateQueries({ queryKey: ['legacy-school-chat-conversations'] }),
      ]);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Unable to send message.'),
        type: 'error',
      });
    } finally {
      setSending(false);
    }
  }

  function notifyUpcomingFeature(msg: string) {
    showToast({ message: t(msg), type: 'info' });
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ChatRoomHeader
        other={{
          key: `LEGACY:${conversation.id}`,
          role: isTeacher ? 'STUDENT' : 'TEACHER',
          id: conversation.id,
          displayName: peer.name,
          subtitle: peer.subtitle || null,
          avatarUrl: null,
        }}
        online
        blocked={false}
        canVoiceCall={false}
        canVideoCall={false}
        callPolicyHint={null}
        socketConnected
        hideLockBadges
        onBack={onBack}
        onStartCall={() =>
          notifyUpcomingFeature(
            'Voice & video calls will appear once enabled by your school.',
          )
        }
      />

      <ScrollView
        ref={scrollRef}
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 16, gap: 12, flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={messagesQuery.isFetching && !messagesQuery.isLoading}
            onRefresh={() => void messagesQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {messagesQuery.isLoading ? (
          <EmptyState loading />
        ) : messagesQuery.isError ? (
          <EmptyState
            error={messagesQuery.error?.message ?? t('Could not load messages.')}
            onRetry={() => void messagesQuery.refetch()}
          />
        ) : messages.length ? (
          messages.map((msg, idx) => {
            const isMine = isTeacher
              ? msg.senderType === 'TEACHER'
              : msg.senderType === user?.type || msg.senderId === user?.id;
            const seenByReply =
              isMine &&
              messages.slice(idx + 1).some((later) =>
                isTeacher
                  ? later.senderType !== 'TEACHER'
                  : later.senderType !== user?.type && later.senderId !== user?.id,
              );
            const timeLabel = formatChatClockTime(msg.createdAt);
            const dateKey = getChatDateKey(msg.createdAt);
            const prevKey = idx > 0 ? getChatDateKey(messages[idx - 1].createdAt) : null;
            const showDatePill = dateKey !== prevKey;
            const dateLabel = showDatePill
              ? formatChatDateDivider(msg.createdAt, getAppLocale(), {
                  today: t('Today'),
                  yesterday: t('Yesterday'),
                })
              : null;

            return (
              <React.Fragment key={msg.id}>
                {dateLabel ? (
                  <View className="my-1 self-center rounded-full border border-[#e9dfd3] bg-white px-4 py-1.5 dark:border-white/12 dark:bg-[#182034]">
                    <Text className="text-[11.5px] font-semibold text-[#64748b] dark:text-slate-300">
                      {dateLabel}
                    </Text>
                  </View>
                ) : null}

                <View
                  className={`max-w-[82%] ${
                    isMine ? 'self-end items-end' : 'self-start items-start'
                  }`}
                >
                  <View
                    className={`px-4 py-3 ${
                      isMine
                        ? 'rounded-[22px] rounded-br-[6px] bg-[#f26531]'
                        : 'rounded-[22px] rounded-bl-[6px] bg-[#efeae3] dark:bg-[#1c2539]'
                    }`}
                  >
                    <Text
                      className={`text-[14px] leading-[21px] ${
                        isMine ? 'text-white' : 'text-[#1e293b] dark:text-slate-100'
                      }`}
                    >
                      {msg.body}
                    </Text>
                  </View>

                  {timeLabel ? (
                    <View className="mt-1.5 flex-row items-center gap-0.5 px-1">
                      <Text className="text-[11px] font-medium text-[#94a3b8] dark:text-slate-400">
                        {timeLabel}
                      </Text>
                      {isMine ? (
                        <>
                          <Text className="text-[11px] font-medium text-[#94a3b8] dark:text-slate-400">
                            {' · '}
                            {seenByReply ? t('Read') : t('Sent')}
                          </Text>
                          <Check size={12} strokeWidth={2.2} color="#94a3b8" />
                        </>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </React.Fragment>
            );
          })
        ) : (
          <View className="flex-1 items-center justify-center">
            <EmptyState emptyText={t('No messages yet. Say hello!')} />
          </View>
        )}
      </ScrollView>

      <ChatComposer
        text={draft}
        onChangeText={setDraft}
        onSend={() => void handleSend()}
        onAttach={() =>
          notifyUpcomingFeature('Document sharing will appear once enabled by your school.')
        }
        sending={sending}
        canAttach
      />
    </KeyboardAwareView>
  );
}
