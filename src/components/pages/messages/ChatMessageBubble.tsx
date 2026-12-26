import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import {
  Check,
  Download,
  FileText,
  Image as ImageIcon,
} from 'lucide-react-native';
import { formatCommunicationBytes } from '@/lib/communication-helpers';
import { getAppLocale } from '@/i18n';
import type {
  CommunicationAttachmentView,
  CommunicationMessageView,
} from '@/types/communication';

interface ChatMessageBubbleProps {
  message: CommunicationMessageView;
  isMine: boolean;
  downloading: boolean;
  onDownload: (attachment: CommunicationAttachmentView) => void;
  onRetry?: (message: CommunicationMessageView) => void;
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
  downloading,
  onDownload,
  onRetry,
}: ChatMessageBubbleProps) {
  const { t } = useTranslation();
  const attachment = message.attachment;
  const isDocument = message.type === 'DOCUMENT' && attachment;

  const mainTextColor = isMine ? 'text-white' : 'text-[#1e293b] dark:text-slate-100';
  const docSubTextColor = isMine ? 'text-white/80' : 'text-[#64748b] dark:text-slate-400';
  const timeText = formatChatClockTime(message.createdAt);

  return (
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
        {isDocument && attachment ? (
          <Pressable
            onPress={() => onDownload(attachment)}
            disabled={downloading}
            accessibilityRole="button"
            accessibilityLabel={`${t('Download')} ${attachment.fileName}`}
            className={`flex-row items-center gap-3 rounded-xl p-2.5 ${
              isMine ? 'bg-white/15' : 'bg-white/80 dark:bg-white/10'
            }`}
          >
            <View
              className={`h-9 w-9 items-center justify-center rounded-lg ${
                isMine ? 'bg-white/20' : 'bg-[#fdece1] dark:bg-navy-dark'
              }`}
            >
              {attachment.mimeType.startsWith('image/') ? (
                <ImageIcon
                  size={18}
                  color={isMine ? '#ffffff' : '#ea580c'}
                />
              ) : (
                <FileText
                  size={18}
                  color={isMine ? '#ffffff' : '#ea580c'}
                />
              )}
            </View>
            <View className="min-w-0 flex-1">
              <Text
                numberOfLines={1}
                className={`text-xs font-semibold ${mainTextColor}`}
              >
                {attachment.fileName}
              </Text>
              <Text className={`mt-0.5 text-[10px] ${docSubTextColor}`}>
                {formatCommunicationBytes(attachment.sizeBytes)}
                {' · '}
                {downloading ? t('Downloading...') : t('Tap to download')}
              </Text>
            </View>
            <Download
              size={16}
              color={isMine ? '#ffffff' : '#ea580c'}
            />
          </Pressable>
        ) : null}

        {message.body ? (
          <Text
            className={`text-[14px] leading-[21px] ${mainTextColor} ${
              isDocument ? 'mt-2' : ''
            }`}
          >
            {message.body}
          </Text>
        ) : null}
      </View>

      <View className="mt-1.5 flex-row items-center gap-1 px-1">
        <Text className="text-[11px] font-medium text-[#94a3b8] dark:text-slate-400">
          {timeText}
        </Text>
        {isMine ? (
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
