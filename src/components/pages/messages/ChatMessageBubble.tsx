import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Check,
  CheckCheck,
  Download,
  FileText,
  Image as ImageIcon,
} from 'lucide-react-native';
import { formatCommunicationBytes } from '@/lib/communication-helpers';
import { getAppLocale } from '@/i18n';
import { PORTAL_COLORS } from '@/theme/tokens';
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

function messageTime(createdAt: string): string {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString(getAppLocale(), {
    hour: '2-digit',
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

  const metaColor = isMine ? 'text-white/75' : 'text-navy-muted dark:text-slate-400';
  const mainTextColor = isMine ? 'text-white' : 'text-navy dark:text-slate-100';

  return (
    <View
      className={`max-w-[84%] ${
        isMine ? 'self-end items-end' : 'self-start items-start'
      }`}
    >
      <View
        className={`rounded-2xl px-3.5 py-2.5 ${
          isMine
            ? 'rounded-br-sm bg-primary'
            : 'rounded-bl-sm border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
        }`}
      >
        {isDocument && attachment ? (
          <Pressable
            onPress={() => onDownload(attachment)}
            disabled={downloading}
            accessibilityRole="button"
            accessibilityLabel={`${t('Download')} ${attachment.fileName}`}
            className={`flex-row items-center gap-3 rounded-xl p-2 ${
              isMine ? 'bg-white/15' : 'bg-primary-soft dark:bg-white/10'
            }`}
          >
            <View
              className={`h-9 w-9 items-center justify-center rounded-lg ${
                isMine ? 'bg-white/20' : 'bg-white dark:bg-navy-dark'
              }`}
            >
              {attachment.mimeType.startsWith('image/') ? (
                <ImageIcon
                  size={18}
                  color={isMine ? '#ffffff' : PORTAL_COLORS.primary}
                />
              ) : (
                <FileText
                  size={18}
                  color={isMine ? '#ffffff' : PORTAL_COLORS.primary}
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
              <Text className={`mt-0.5 text-[10px] ${metaColor}`}>
                {formatCommunicationBytes(attachment.sizeBytes)}
                {' · '}
                {downloading ? t('Downloading...') : t('Tap to download')}
              </Text>
            </View>
            <Download
              size={16}
              color={isMine ? '#ffffff' : PORTAL_COLORS.primary}
            />
          </Pressable>
        ) : null}

        {message.body ? (
          <Text
            className={`text-sm leading-5 ${mainTextColor} ${
              isDocument ? 'mt-2' : ''
            }`}
          >
            {message.body}
          </Text>
        ) : null}
      </View>

      <View className="mt-1 flex-row items-center gap-1 px-1">
        <Text className={`text-[10px] ${metaColor}`}>
          {messageTime(message.createdAt)}
        </Text>
        {isMine ? (
          message.pending ? (
            <Text className={`text-[10px] ${metaColor}`}>{t('Sending...')}</Text>
          ) : message.failed ? (
            <Pressable
              onPress={() => onRetry?.(message)}
              accessibilityRole="button"
              accessibilityLabel={t('Failed — tap to retry')}
            >
              <Text className="text-[10px] font-semibold text-rose-500">
                {t('Failed — tap to retry')}
              </Text>
            </Pressable>
          ) : message.seen ? (
            <>
              <CheckCheck size={12} color={PORTAL_COLORS.emerald} />
              <Text className="text-[10px] text-emerald-600 dark:text-emerald-400">
                {t('Seen')}
              </Text>
            </>
          ) : (
            <>
              <Check size={12} color={PORTAL_COLORS.navyMuted} />
              <Text className={`text-[10px] ${metaColor}`}>{t('Sent')}</Text>
            </>
          )
        ) : null}
      </View>
    </View>
  );
}
