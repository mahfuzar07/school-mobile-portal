import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Pin } from 'lucide-react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { Text } from '@/components/ui/AppText';
import { getAppLocale } from '@/i18n';
import { formatChatDateDivider, getChatDateKey } from '@/lib/formatters';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationAttachmentView,
  CommunicationMessageView,
} from '@/types/communication';
import ChatMessageBubble from './ChatMessageBubble';

interface ChatMessageFeedProps {
  scrollRef: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
  messages: CommunicationMessageView[];
  loading: boolean;
  loadError: string | null;
  hasMore: boolean;
  loadingMore: boolean;
  latestPinned: CommunicationMessageView | null;
  selfKey: string;
  otherDisplayName: string;
  isGroup: boolean;
  canPin: boolean;
  downloadingId: string | null;
  onRetryLoad: () => void;
  onLoadMore: () => void;
  onDownload: (attachment: CommunicationAttachmentView) => void;
  onRetryFailed: (message: CommunicationMessageView) => void;
  onTogglePin: (message: CommunicationMessageView) => void;
}

export default function ChatMessageFeed({
  scrollRef,
  messages,
  loading,
  loadError,
  hasMore,
  loadingMore,
  latestPinned,
  selfKey,
  otherDisplayName,
  isGroup,
  canPin,
  downloadingId,
  onRetryLoad,
  onLoadMore,
  onDownload,
  onRetryFailed,
  onTogglePin,
}: ChatMessageFeedProps) {
  const { t } = useTranslation();

  return (
    <>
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
            <Pressable onPress={() => onTogglePin(latestPinned)}>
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
          <EmptyState error={t(loadError)} onRetry={onRetryLoad} />
        ) : (
          <>
            {hasMore ? (
              <Pressable
                onPress={onLoadMore}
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
                  {t('Start a conversation with')} {otherDisplayName}
                </Text>
              </View>
            ) : (
              messages.map((message, idx) => {
                const dateKey = getChatDateKey(message.createdAt);
                const prevKey =
                  idx > 0 ? getChatDateKey(messages[idx - 1].createdAt) : null;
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
                      onDownload={onDownload}
                      onRetry={onRetryFailed}
                      onTogglePin={canPin ? onTogglePin : undefined}
                    />
                  </React.Fragment>
                );
              })
            )}
          </>
        )}
      </ScrollView>
    </>
  );
}
