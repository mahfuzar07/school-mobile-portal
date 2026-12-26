import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Bell, Menu, type LucideIcon } from 'lucide-react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Avatar } from './Avatar';
import { useUnreadNotifications } from '@/hooks/use-unread-notifications';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalOverview } from '@/types/portal';

interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  avatarName?: string | null;
  avatarUrl?: string | null;
  headerMeta?: React.ReactNode;
  onBellPress?: () => void;
  onBackPress?: () => void;
  unreadCount?: number;
  rightSlot?: React.ReactNode;
}

function HeaderIconButton({
  Icon,
  label,
  onPress,
  isDark,
  badgeCount = 0,
}: {
  Icon: LucideIcon;
  label: string;
  onPress: () => void;
  isDark: boolean;
  badgeCount?: number;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="h-[46px] w-[46px] items-center justify-center rounded-2xl border border-[#e9dfd3] bg-white active:opacity-80 dark:border-white/12 dark:bg-[#182034]"
      style={
        Platform.OS === 'ios'
          ? {
              shadowColor: isDark ? '#000000' : '#7c2d12',
              shadowOpacity: isDark ? 0.25 : 0.05,
              shadowRadius: 6,
              shadowOffset: { width: 0, height: 2 },
            }
          : undefined
      }
    >
      <Icon
        size={20}
        strokeWidth={2.2}
        color={isDark ? PORTAL_COLORS.primary : '#ea580c'}
      />
      {badgeCount > 0 ? (
        <View className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-[1.5px] border-white bg-[#ea580c] dark:border-[#182034]" />
      ) : null}
    </Pressable>
  );
}

export function ScreenHeader({
  title,
  subtitle,
  avatarName,
  avatarUrl,
  headerMeta,
  onBellPress,
  onBackPress,
  unreadCount,
  rightSlot,
}: ScreenHeaderProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isDark = useThemeStore((s) => s.isDark);
  const user = useAuthStore((s) => s.user);
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const openScreen = useMobileNavigationStore((s) => s.openScreen);
  const openDrawer = useLayoutStore((s) => s.openDrawer);
  const queryClient = useQueryClient();
  const unreadNotifications = useUnreadNotifications();
  const notificationCount = unreadCount ?? unreadNotifications.data ?? 0;

  const cachedOverview = selectedStudentId
    ? queryClient.getQueryData<PortalOverview>([
        'portal-overview',
        selectedStudentId,
      ])
    : undefined;

  const linkedChild =
    user?.parentProfile?.students?.find((c) => c.student.id === selectedStudentId) ??
    user?.parentProfile?.students?.[0];

  const fallbackName =
    user?.type === 'TEACHER'
      ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Teacher'
      : cachedOverview?.student
        ? `${cachedOverview.student.firstName} ${cachedOverview.student.lastName}`.trim()
        : user?.studentProfile
          ? `${user.studentProfile.firstName} ${user.studentProfile.lastName}`.trim()
          : linkedChild
            ? `${linkedChild.student.firstName} ${linkedChild.student.lastName}`.trim()
            : user?.parentProfile?.fullName || null;

  const resolvedAvatarName = avatarName ?? fallbackName;
  const resolvedAvatarUrl = avatarUrl ?? cachedOverview?.student?.photoUrl ?? null;

  return (
    <View
      className="border-b border-[#ece5dc] bg-[#fdfbf8] px-5 dark:border-white/10 dark:bg-[#151b2b]"
      style={{
        paddingTop: Math.max(insets.top, 14) + 14,
        paddingBottom: 18,
      }}
    >
      <View className="flex-row items-center gap-3">
        {onBackPress ? (
          <HeaderIconButton
            Icon={ArrowLeft}
            label={t('Go back')}
            onPress={onBackPress}
            isDark={isDark}
          />
        ) : (
          <HeaderIconButton
            Icon={Menu}
            label={t('Open navigation menu')}
            onPress={() => openDrawer({ drawerType: 'app-menu' })}
            isDark={isDark}
          />
        )}

        {resolvedAvatarName ? (
          <Pressable
            onPress={() => openScreen('profile')}
            accessibilityRole="button"
            accessibilityLabel={t('Open profile')}
            className="active:opacity-85"
          >
            <Avatar
              name={resolvedAvatarName}
              imageUrl={resolvedAvatarUrl}
              size="md"
              online
              bordered
            />
          </Pressable>
        ) : null}

        <View className="flex-1">
          <Text
            numberOfLines={1}
            className="text-[18.5px] font-extrabold tracking-tight text-navy dark:text-slate-100"
          >
            {t(title)}
          </Text>
          {subtitle ? (
            <Text
              numberOfLines={1}
              className="mt-0.5 text-[12px] font-medium text-navy-muted dark:text-slate-400"
            >
              {t(subtitle)}
            </Text>
          ) : null}
        </View>

        <View className="flex-row items-center gap-2">
          {rightSlot}
          <HeaderIconButton
            Icon={Bell}
            label={
              notificationCount > 0
                ? t('Notifications, {{count}} unread', { count: notificationCount })
                : t('Notifications')
            }
            onPress={onBellPress ?? (() => openScreen('notifications'))}
            isDark={isDark}
            badgeCount={notificationCount}
          />
        </View>
      </View>

      {headerMeta ? (
        <View className="mt-3.5 flex-row flex-wrap items-center gap-2">
          {headerMeta}
        </View>
      ) : null}
    </View>
  );
}
