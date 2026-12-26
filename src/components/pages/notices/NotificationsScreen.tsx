import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ScreenSkeleton } from '@/components/ui/ScreenSkeleton';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { resolveNotificationTargetRoute } from '@/lib/notification-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  priority?: string;
  actionUrl?: string | null;
  metadata?: Record<string, unknown> | null;
  isRead: boolean;
  createdAt: string;
}

type NotificationResponse =
  | NotificationItem[]
  | { data?: NotificationItem[]; items?: NotificationItem[]; notifications?: NotificationItem[] };

function extractItems(res: NotificationResponse | undefined): NotificationItem[] {
  if (!res) return [];
  if (Array.isArray(res)) return res;
  if (Array.isArray(res.data)) return res.data;
  if (Array.isArray(res.items)) return res.items;
  if (Array.isArray(res.notifications)) return res.notifications;
  return [];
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
  const userType = useAuthStore((s) => s.user?.type);
  const userId = useAuthStore((s) => s.user?.id);
  const openScreen = useMobileNavigationStore((s) => s.openScreen);
  const isTeacher = userType === 'TEACHER';

  const notifications = useQuery({
    queryKey: ['notifications', isTeacher ? 'staff' : 'user', userId ?? 'anon'],
    queryFn: () =>
      apiRequest<NotificationResponse>(
        isTeacher
          ? `${apiEndpoint.employeeNotifications.list}?limit=50`
          : `${apiEndpoint.notifications.list}?limit=50`,
      ),
    enabled: Boolean(userId),
    refetchInterval: 30_000,
  });

  const markRead = useMutation({
    mutationFn: (id: string) =>
      apiRequest(
        isTeacher
          ? apiEndpoint.employeeNotifications.markRead(id)
          : apiEndpoint.notifications.markRead(id),
        { method: 'PATCH' },
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] }),
      ]);
    },
  });

  const markAllRead = useMutation({
    mutationFn: () =>
      apiRequest(
        isTeacher
          ? apiEndpoint.employeeNotifications.markAllRead
          : apiEndpoint.notifications.markAllRead,
        { method: isTeacher ? 'PATCH' : 'POST' },
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['notifications'] }),
        queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] }),
      ]);
    },
  });

  const items = extractItems(notifications.data);
  const unreadCount = items.filter((item) => !item.isRead).length;

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Notifications"
        onBackPress={onBack}
      />
      {notifications.isLoading ? (
        <ScreenSkeleton />
      ) : notifications.isError ? (
        <View className="p-5">
          <EmptyState
            error={notifications.error.message}
            onRetry={() => void notifications.refetch()}
          />
        </View>
      ) : items.length === 0 ? (
        <View className="p-5">
          <EmptyState
            emptyText={t('You’re all caught up. New school notifications will appear here.')}
          />
        </View>
      ) : (
        <ScrollView
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 28, gap: 10 }}
          refreshControl={
            <RefreshControl
              refreshing={notifications.isFetching && !notifications.isLoading}
              onRefresh={() => void notifications.refetch()}
              tintColor={PORTAL_COLORS.primary}
            />
          }
        >
          {unreadCount > 0 ? (
            <View className="mb-1 flex-row items-center justify-between px-1">
              <Text className="text-xs font-semibold text-navy-muted dark:text-slate-400">
                {unreadCount} {t('unread')}
              </Text>
              <Pressable
                onPress={() => markAllRead.mutate()}
                disabled={markAllRead.isPending}
                accessibilityRole="button"
                accessibilityLabel={t('Mark all notifications as read')}
                className="flex-row items-center gap-1.5 rounded-xl bg-primary-soft px-3 py-1.5 active:opacity-80 dark:bg-white/10"
              >
                <CheckCheck size={14} color={PORTAL_COLORS.primary} />
                <Text className="text-xs font-semibold text-primary">
                  {t('Mark all as read')}
                </Text>
              </Pressable>
            </View>
          ) : null}
          {items.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                if (!item.isRead) markRead.mutate(item.id);
                const target = resolveNotificationTargetRoute(item, userType);
                if (target && target !== 'notifications') {
                  openScreen(target);
                }
              }}
              accessibilityRole="button"
              accessibilityLabel={
                item.isRead
                  ? `${item.title}. ${item.message}`
                  : t('Unread: {{title}}. {{message}}', {
                      title: item.title,
                      message: item.message,
                    })
              }
              className={`rounded-2xl border p-4 ${
                item.isRead
                  ? 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                  : 'border-primary/25 bg-primary-soft dark:bg-navy-card'
              }`}
            >
              <View className="flex-row items-start gap-3">
                <View className="mt-0.5 h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                  <Bell size={18} color={PORTAL_COLORS.primary} />
                </View>
                <View className="min-w-0 flex-1">
                  <View className="flex-row items-start justify-between gap-2">
                    <Text className="flex-1 text-sm font-bold text-navy dark:text-slate-100">
                      {item.title}
                    </Text>
                    {!item.isRead ? (
                      <View className="mt-1 h-2 w-2 rounded-full bg-primary" />
                    ) : null}
                  </View>
                  <Text className="mt-1 text-xs leading-5 text-navy-muted dark:text-slate-300">
                    {item.message}
                  </Text>
                  <Text className="mt-2 text-[11px] text-navy-muted dark:text-slate-500">
                    {displayDate(item.createdAt)}
                  </Text>
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}
