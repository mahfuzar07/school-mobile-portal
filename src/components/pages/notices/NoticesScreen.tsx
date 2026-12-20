import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PublicSchoolNotice } from '@/types/portal';
import { getAppLocale } from '@/i18n';

export default function NoticesScreen() {
  const [filter, setFilter] = useState<'ALL' | 'NOTICE' | 'EVENT'>('ALL');
  const openModal = useLayoutStore((s) => s.openModal);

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
      <ScreenHeader
        title="Notices & Events"
        subtitle="Official school announcements and campus schedule"
      />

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
                {tab === 'ALL' ? 'All' : tab === 'NOTICE' ? 'Notices' : 'Events'}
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
