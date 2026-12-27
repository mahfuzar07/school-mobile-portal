import { useTranslation } from 'react-i18next';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { X } from 'lucide-react-native';
import { DocumentAttachmentCard } from '@/components/ui/DocumentAttachmentCard';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { PublicSchoolNotice } from '@/types/portal';
import { getAppLocale } from '@/i18n';

export default function NoticeDetailModal() {
  const { t } = useTranslation();
  const { modalData, closeModal } = useLayoutStore();
  const notice = modalData as PublicSchoolNotice | null;

  if (!notice) return null;

  return (
    <View className="w-full max-w-md rounded-2xl border border-canvas-border bg-white p-5 dark:border-white/10 dark:bg-navy-card">
      <View className="flex-row items-center justify-between">
        <StatusBadge
          label={notice.type}
          tone={notice.type === 'EVENT' ? 'info' : 'warning'}
        />
        <Pressable
          onPress={closeModal}
          className="h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10"
        >
          <X size={16} color="#64748b" />
        </Pressable>
      </View>

      <Text className="mt-3 text-lg font-bold text-navy dark:text-slate-100">
        {notice.title}
      </Text>

      {notice.publishedAt ? (
        <Text className="mt-1 text-xs text-navy-muted dark:text-slate-400">
          {t("Published:")}{' '}{new Date(notice.publishedAt).toLocaleDateString(getAppLocale())}
        </Text>
      ) : null}

      <ScrollView className="mt-3 max-h-72">
        <Text className="text-sm leading-6 text-navy dark:text-slate-200">
          {notice.content}
        </Text>
      </ScrollView>

      {notice.attachmentUrl ? (
        <View className="mt-4">
          <DocumentAttachmentCard
            url={notice.attachmentUrl}
            fileName={notice.attachmentName}
            mimeType={notice.attachmentMimeType}
            fileSizeBytes={notice.attachmentSizeBytes}
          />
        </View>
      ) : null}
    </View>
  );
}
