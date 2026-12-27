import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ChevronRight, Paperclip } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { getDocumentTypeMeta } from '@/lib/document-helpers';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PublicSchoolNotice } from '@/types/portal';
import { getAppLocale } from '@/i18n';

export default function NoticesScreen({ embedded = false }: { embedded?: boolean }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<'ALL' | 'NOTICE' | 'EVENT'>('ALL');
  const openModal = useLayoutStore((s) => s.openModal);
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);

  const {
    data: notices = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAppData<PublicSchoolNotice, 'array'>({
    key: 'portal-published-notices',
    api: apiEndpoint.portal.notices,
    responseType: 'array',
  });

  const filtered =
    filter === 'ALL' ? notices : notices.filter((n) => n.type === filter);

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      {!embedded ? (
        <ScreenHeader
          title="Notices & Events"
          onBackPress={() => goBack(userType)}
        />
      ) : null}

      <View className="flex-row gap-2 px-5 pt-4">
        {(['ALL', 'NOTICE', 'EVENT'] as const).map((tab) => {
          const active = filter === tab;
          return (
            <Pressable
              key={tab}
              onPress={() => setFilter(tab)}
              className={`rounded-full border px-4 py-1.5 ${
                active
                  ? 'border-primary bg-primary'
                  : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                }`}
              >
                {tab === 'ALL' ? t('All') : tab === 'NOTICE' ? t('Notices') : t('Events')}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 24, gap: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        ) : filtered.length ? (
          filtered.map((item) => (
            <Pressable
              key={item.id}
              onPress={() =>
                openModal({ modalType: 'notice-detail', modalData: item })
              }
            >
              <AppCard className="gap-2">
                <View className="flex-row items-center justify-between">
                  <StatusBadge
                    label={item.type}
                    tone={item.type === 'EVENT' ? 'info' : 'warning'}
                  />
                  {item.publishedAt ? (
                    <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                      {new Date(item.publishedAt).toLocaleDateString(getAppLocale())}
                    </Text>
                  ) : null}
                </View>
                <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                  {item.title}
                </Text>
                <Text
                  numberOfLines={3}
                  className="text-xs leading-5 text-navy-muted dark:text-slate-400"
                >
                  {item.content}
                </Text>
                <View className="flex-row items-center justify-between pt-0.5">
                  {item.attachmentUrl ? (
                    <View className="flex-row items-center gap-1 rounded-full bg-primary-soft px-2.5 py-1 dark:bg-white/10">
                      <Paperclip size={11} color={PORTAL_COLORS.primary} />
                      <Text className="text-[10.5px] font-semibold text-primary">
                        {getDocumentTypeMeta(item.attachmentName, item.attachmentMimeType).extLabel} · {t('Attachment')}
                      </Text>
                    </View>
                  ) : (
                    <View />
                  )}
                  <View className="flex-row items-center gap-0.5">
                    <Text className="text-[11px] font-semibold text-primary">
                      {t('Read details')}
                    </Text>
                    <ChevronRight size={13} color={PORTAL_COLORS.primary} />
                  </View>
                </View>
              </AppCard>
            </Pressable>
          ))
        ) : (
          <EmptyState emptyText="No published notices in this category." />
        )}
      </ScrollView>
    </View>
  );
}
