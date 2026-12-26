import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send } from 'lucide-react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { getLegacyConversationPeerInfo } from '@/lib/messaging-fallback-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';
import type { SchoolConversation, SchoolMessage } from '@/types/portal';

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

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages.length]);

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

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-canvas dark:bg-navy-dark"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScreenHeader
        title={peer.name}
        subtitle={peer.subtitle}
        avatarName={peer.name}
        onBackPress={onBack}
      />

      <ScrollView
        ref={scrollRef}
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 20, gap: 10, flexGrow: 1 }}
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
          messages.map((msg) => {
            const isMine = isTeacher
              ? msg.senderType === 'TEACHER'
              : msg.senderType === user?.type || msg.senderId === user?.id;
            const time = new Date(msg.createdAt);
            const timeLabel = Number.isNaN(time.getTime())
              ? ''
              : time.toLocaleTimeString(getAppLocale(), {
                  hour: '2-digit',
                  minute: '2-digit',
                });
            return (
              <View
                key={msg.id}
                className={`max-w-[82%] rounded-[20px] px-3.5 py-2.5 ${
                  isMine
                    ? 'self-end rounded-br-md bg-primary'
                    : 'self-start rounded-bl-md border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                }`}
              >
                <Text
                  className={`text-[13px] leading-5 ${
                    isMine ? 'text-white' : 'text-navy dark:text-slate-100'
                  }`}
                >
                  {msg.body}
                </Text>
                {timeLabel ? (
                  <Text
                    className={`mt-1 text-right text-[10px] ${
                      isMine ? 'text-white/80' : 'text-navy-muted dark:text-slate-400'
                    }`}
                  >
                    {timeLabel}
                  </Text>
                ) : null}
              </View>
            );
          })
        ) : (
          <View className="flex-1 items-center justify-center">
            <EmptyState emptyText={t('No messages yet. Say hello!')} />
          </View>
        )}
      </ScrollView>

      <View className="flex-row items-end gap-2.5 border-t border-canvas-border bg-white px-4 py-3 dark:border-white/10 dark:bg-navy-card">
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder={t('Type a message...')}
          placeholderTextColor="#94a3b8"
          multiline
          maxLength={2000}
          className="max-h-28 min-h-11 flex-1 rounded-2xl border border-canvas-border bg-canvas px-4 py-2.5 text-sm text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
        />
        <Pressable
          disabled={!draft.trim() || sending}
          onPress={() => void handleSend()}
          accessibilityRole="button"
          accessibilityLabel={t('Send message')}
          className={`h-11 w-11 items-center justify-center rounded-full ${
            draft.trim() && !sending ? 'bg-primary active:opacity-85' : 'bg-primary/40'
          }`}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Send size={18} color="#ffffff" />
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}
