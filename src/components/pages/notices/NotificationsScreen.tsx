import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ScreenSkeleton } from '@/components/ui/ScreenSkeleton';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  priority: string;
  isRead: boolean;
  createdAt: string;
}

interface NotificationPage {
  data: NotificationItem[];
  pagination: { total: number; totalPages: number };
}

function displayDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(getAppLocale(), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export default function NotificationsScreen({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const notifications = useQuery({
    queryKey: ['notifications', 'SYSTEM'],
    queryFn: () => apiRequest<NotificationPage>(`${apiEndpoint.notifications.list}?type=SYSTEM&limit=50`),
    refetchInterval: 30_000,
  });
  const markRead = useMutation({
    mutationFn: (id: string) => apiRequest(apiEndpoint.notifications.markRead(id), { method: 'PATCH' }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] }),
      ]);
    },
  });
  const markAllRead = useMutation({
    mutationFn: () => apiRequest(apiEndpoint.notifications.markAllRead, { method: 'POST' }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] }),
      ]);
    },
  });
  const items = notifications.data?.data ?? [];
  const unreadCount = items.filter((item) => !item.isRead).length;

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Notifications"
        subtitle="Attendance alerts and school updates"
        onBackPress={onBack}
        rightSlot={unreadCount > 0 ? (
          <Pressable
            onPress={() => markAllRead.mutate()}
            disabled={markAllRead.isPending}
            accessibilityRole="button"
            accessibilityLabel={t('Mark all notifications as read')}
            className="h-10 w-10 items-center justify-center rounded-full border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-dark"
          >
            <CheckCheck size={18} color={PORTAL_COLORS.primary} />
          </Pressable>
        ) : null}
      />
      {notifications.isLoading ? <ScreenSkeleton /> : notifications.isError ? (
        <View className="p-5"><EmptyState error={notifications.error.message} onRetry={() => void notifications.refetch()} /></View>
      ) : items.length === 0 ? (
        <View className="p-5"><EmptyState emptyText={t('You’re all caught up. New school notifications will appear here.')} /></View>
      ) : (
        <ScrollView className="flex-1 px-5 pt-4" contentContainerStyle={{ paddingBottom: 28, gap: 10 }}>
          {items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => { if (!item.isRead) markRead.mutate(item.id); }}
              accessibilityRole="button"
              accessibilityLabel={item.isRead ? `${item.title}. ${item.message}` : t('Unread: {{title}}. {{message}}', { title: item.title, message: item.message })}
              className={`rounded-2xl border p-4 ${item.isRead ? 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card' : 'border-primary/25 bg-primary-soft dark:bg-navy-card'}`}
            >
              <View className="flex-row items-start gap-3">
                <View className="mt-0.5 h-10 w-10 items-center justify-center rounded-full bg-primary/10"><Bell size={18} color={PORTAL_COLORS.primary} /></View>
                <View className="min-w-0 flex-1">
                  <View className="flex-row items-start justify-between gap-2">
                    <Text className="flex-1 text-sm font-bold text-navy dark:text-slate-100">{item.title}</Text>
                    {!item.isRead ? <View className="mt-1 h-2 w-2 rounded-full bg-primary" /> : null}
                  </View>
                  <Text className="mt-1 text-xs leading-5 text-navy-muted dark:text-slate-300">{item.message}</Text>
                  <Text className="mt-2 text-[11px] text-navy-muted dark:text-slate-500">{displayDate(item.createdAt)}</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
