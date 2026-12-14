import { useTranslation } from 'react-i18next';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ChevronLeft, Send } from 'lucide-react-native';
import type { Socket } from 'socket.io-client';
import { Avatar } from '@/components/ui/Avatar';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { connectSchoolChatSocket } from '@/lib/socketClient';
import { useAuthStore } from '@/stores/useAuthStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { SchoolConversation, SchoolMessage } from '@/types/portal';
import { getAppLocale } from '@/i18n';

interface ChatRoomScreenProps {
  conversation: SchoolConversation;
  onBack: () => void;
}

export default function ChatRoomScreen({
  conversation,
  onBack,
}: ChatRoomScreenProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const socketRef = useRef<Socket | null>(null);

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [liveMessages, setLiveMessages] = useState<SchoolMessage[]>([]);
  const [connected, setConnected] = useState(false);

  const {
    data: initialMessages = [],
    isLoading,
  } = useAppData<SchoolMessage, 'array'>({
    key: ['school-chat-messages', conversation.id],
    api: apiEndpoint.chat.messages(conversation.id),
    responseType: 'array',
  });

  useEffect(() => {
    setLiveMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    let active = true;
    let socketInstance: Socket | null = null;

    void (async () => {
      try {
        socketInstance = await connectSchoolChatSocket();
        if (!active) {
          socketInstance.disconnect();
          return;
        }
        socketRef.current = socketInstance;

        socketInstance.on('connect', () => {
          setConnected(true);
          socketInstance?.emit('joinConversation', {
            conversationId: conversation.id,
          });
        });

        socketInstance.on('disconnect', () => setConnected(false));

        socketInstance.on('newMessage', (msg: SchoolMessage) => {
          if (msg.conversationId !== conversation.id) return;
          setLiveMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg],
          );
        });
      } catch {
        setConnected(false);
      }
    })();

    return () => {
      active = false;
      socketInstance?.disconnect();
      socketRef.current = null;
    };
  }, [conversation.id]);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [liveMessages.length]);

  async function handleSend() {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setText('');

    try {
      const socket = socketRef.current;
      if (socket?.connected) {
        await new Promise<void>((resolve, reject) => {
          socket.emit(
            'sendMessage',
            { conversationId: conversation.id, body },
            (ack?: { ok?: boolean; message?: SchoolMessage }) => {
              if (ack?.ok && ack.message) {
                setLiveMessages((prev) =>
                  prev.some((m) => m.id === ack.message!.id)
                    ? prev
                    : [...prev, ack.message!],
                );
                resolve();
              } else {
                reject(new Error('Socket send failed'));
              }
            },
          );
        });
      } else {
        const created = await apiRequest<SchoolMessage>(
          apiEndpoint.chat.messages(conversation.id),
          { method: 'POST', body: JSON.stringify({ body }) },
        );
        setLiveMessages((prev) =>
          prev.some((m) => m.id === created.id) ? prev : [...prev, created],
        );
      }
    } catch {
      setText(body);
    } finally {
      setSending(false);
    }
  }

  const teacherName = `${conversation.teacher.firstName} ${
    conversation.teacher.lastName ?? ''
  }`.trim();

  return (
    <KeyboardAvoidingView
      className="flex-1 bg-canvas dark:bg-navy-dark"
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Chat Header matching reference screenshot */}
      <View className="flex-row items-center gap-3 border-b border-canvas-border bg-primary-soft px-4 pb-4 pt-14 dark:border-white/10 dark:bg-navy-card">
        <Pressable
          onPress={onBack}
          className="h-10 w-10 items-center justify-center rounded-full border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-dark"
        >
          <ChevronLeft size={20} color={PORTAL_COLORS.navy} />
        </Pressable>

        <Avatar name={teacherName} size="md" online={connected} />

        <View className="flex-1">
          <Text
            numberOfLines={1}
            className="text-base font-bold text-navy dark:text-slate-100"
          >
            {teacherName}
          </Text>
          <Text className="text-xs text-emerald-600 dark:text-emerald-400">
            {connected ? t('Live Chat Active') : conversation.teacher.department ?? t('Teacher')}
          </Text>
        </View>
      </View>

      {/* Messages List */}
      <ScrollView
        ref={scrollRef}
        className="flex-1 px-4 pt-4"
        contentContainerStyle={{ paddingBottom: 20, gap: 10 }}
      >
        {isLoading ? (
          <View className="py-10">
            <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
          </View>
        ) : liveMessages.length ? (
          liveMessages.map((msg) => {
            const isMine =
              msg.senderId === user?.id ||
              msg.senderType === 'STUDENT' ||
              msg.senderType === 'PARENT';
            return (
              <View
                key={msg.id}
                className={`max-w-[82%] ${
                  isMine ? 'self-end items-end' : 'self-start items-start'
                }`}
              >
                <View
                  className={`rounded-2xl px-4 py-2.5 ${
                    isMine
                      ? 'rounded-br-sm bg-primary'
                      : 'rounded-bl-sm border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                  }`}
                >
                  <Text
                    className={`text-sm leading-5 ${
                      isMine ? 'text-white' : 'text-navy dark:text-slate-100'
                    }`}
                  >
                    {msg.body}
                  </Text>
                </View>
                <Text className="mt-1 px-1 text-[10px] text-navy-muted dark:text-slate-400">
                  {new Date(msg.createdAt).toLocaleTimeString(getAppLocale(), {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </Text>
              </View>
            );
          })
        ) : (
          <View className="items-center py-10">
            <Text className="text-xs text-navy-muted dark:text-slate-400">
              {t("Start a conversation with")}{' '}{teacherName}
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Composer */}
      <View className="flex-row items-center gap-2 border-t border-canvas-border bg-white px-4 pb-7 pt-3 dark:border-white/10 dark:bg-navy-card">
        <TextInput
          className="flex-1 rounded-2xl border border-canvas-border bg-canvas px-4 py-3 text-sm text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
          placeholder={t('Type a message...')}
          placeholderTextColor="#64748b"
          value={text}
          onChangeText={setText}
          onSubmitEditing={() => void handleSend()}
        />
        <Pressable
          onPress={() => void handleSend()}
          disabled={sending || !text.trim()}
          className="h-11 w-11 items-center justify-center rounded-full bg-primary"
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
