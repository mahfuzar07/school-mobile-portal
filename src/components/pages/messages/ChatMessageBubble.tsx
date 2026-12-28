import React from 'react';
import { Pressable, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Check, Pin } from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { DocumentAttachmentCard } from '@/components/ui/DocumentAttachmentCard';
import { getAppLocale } from '@/i18n';
import { roleLabelKey } from '@/lib/communication-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationAttachmentView,
  CommunicationMessageView,
} from '@/types/communication';

interface ChatMessageBubbleProps {
  message: CommunicationMessageView;
  isMine: boolean;
  isGroup?: boolean;
  canPin?: boolean;
  downloading: boolean;
  onDownload: (attachment: CommunicationAttachmentView) => void;
  onRetry?: (message: CommunicationMessageView) => void;
  onTogglePin?: (message: CommunicationMessageView) => void;
}

export function formatChatClockTime(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(getAppLocale(), {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function ChatMessageBubble({
  message,
  isMine,
  isGroup = false,
  canPin = false,
  downloading,
  onDownload,
  onRetry,
  onTogglePin,
}: ChatMessageBubbleProps) {
  const { t } = useTranslation();
  const attachment = message.attachment;
  const isDocument = message.type === 'DOCUMENT' && attachment;
  const mainTextColor = isMine ? 'text-white' : 'text-[#1e293b] dark:text-slate-100';
  const timeText = formatChatClockTime(message.createdAt);

  return (
    <View
      className={`max-w-[86%] ${
        isMine ? 'self-end items-end' : 'self-start items-start'
      }`}
    >
      {isGroup && !isMine ? (
        <View className="mb-1 flex-row items-center gap-1.5 px-1">
          <Text className="text-[11px] font-bold text-navy dark:text-slate-200">
            {message.senderDisplayName || t(roleLabelKey(message.senderRole))}
          </Text>
          <View className="rounded-full bg-primary/10 px-1.5 py-0.5">
            <Text className="text-[9px] font-bold text-primary">
              {t(roleLabelKey(message.senderRole))}
            </Text>
          </View>
        </View>
      ) : null}

      <Pressable
        disabled={!canPin || !onTogglePin || Boolean(message.pending) || Boolean(message.failed)}
        onLongPress={() => onTogglePin?.(message)}
        className={`px-3.5 py-3 ${
          isMine
            ? 'rounded-[22px] rounded-br-[6px] bg-[#f26531]'
            : 'rounded-[22px] rounded-bl-[6px] bg-[#efeae3] dark:bg-[#1c2539]'
        } ${message.isPinned ? 'border border-amber-500/50' : ''}`}
      >
        {isDocument && attachment ? (
          <View className="min-w-[235px]">
            <DocumentAttachmentCard
              variant={isMine ? 'bubble-mine' : 'bubble-other'}
              fileName={attachment.fileName}
              mimeType={attachment.mimeType}
              fileSizeBytes={attachment.sizeBytes}
              authenticated
              downloading={downloading}
              onDownload={() => onDownload(attachment)}
            />
          </View>
        ) : null}

        {message.body ? (
          <Text
            className={`text-[14px] leading-[21px] ${mainTextColor} ${
              isDocument ? 'mt-2.5' : ''
            }`}
          >
            {message.body}
          </Text>
        ) : null}
      </Pressable>

      <View className="mt-1.5 flex-row items-center gap-1 px-1">
        {message.isPinned ? (
          <View className="flex-row items-center gap-0.5">
            <Pin size={10} color={PORTAL_COLORS.amber} />
            <Text className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
              {t('Pinned')} ·
            </Text>
          </View>
        ) : null}
        <Text className="text-[11px] font-medium text-[#94a3b8] dark:text-slate-400">
          {timeText}
        </Text>
        {isMine && !isGroup ? (
          message.pending ? (
            <Text className="text-[11px] font-medium text-[#94a3b8]">
              · {t('Sending...')}
            </Text>
          ) : message.failed ? (
            <Pressable
              onPress={() => onRetry?.(message)}
              accessibilityRole="button"
              accessibilityLabel={t('Failed — tap to retry')}
            >
              <Text className="text-[11px] font-semibold text-rose-500">
                · {t('Failed — tap to retry')}
              </Text>
            </Pressable>
          ) : message.seen ? (
            <View className="flex-row items-center gap-0.5">
              <Text className="text-[11px] font-medium text-[#94a3b8] dark:text-slate-400">
                · {t('Read')}
              </Text>
              <Check size={12} strokeWidth={2.2} color="#94a3b8" />
            </View>
          ) : (
            <View className="flex-row items-center gap-0.5">
              <Text className="text-[11px] font-medium text-[#94a3b8] dark:text-slate-400">
                · {t('Sent')}
              </Text>
              <Check size={12} strokeWidth={2.2} color="#94a3b8" />
            </View>
          )
        ) : null}
      </View>
    </View>
  );
}
