import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Bell, Menu, type LucideIcon } from 'lucide-react-native';
import { Avatar } from './Avatar';
import { PORTAL_COLORS } from '@/theme/tokens';
import { useThemeStore } from '@/stores/useThemeStore';
import { useTranslation } from 'react-i18next';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useUnreadNotifications } from '@/hooks/use-unread-notifications';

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
      className="h-11 w-11 items-center justify-center rounded-2xl border border-canvas-border bg-[#f8fafc] active:opacity-80 dark:border-white/12 dark:bg-[#182034]"
      style={
        Platform.OS === 'ios'
          ? {
              shadowColor: isDark ? '#000000' : PORTAL_COLORS.navy,
              shadowOpacity: isDark ? 0.25 : 0.04,
              shadowRadius: 6,
              shadowOffset: { width: 0, height: 2 },
            }
          : undefined
      }
    >
      <Icon
        size={19}
        strokeWidth={2.2}
        color={isDark ? PORTAL_COLORS.primary : '#c2410c'}
      />
      {badgeCount > 0 ? (
        <View className="absolute -right-0.5 -top-0.5 min-h-[18px] min-w-[18px] items-center justify-center rounded-full border-[1.5px] border-white bg-rose-500 px-1 dark:border-navy-dark">
          <Text className="text-[9px] font-extrabold text-white">
            {badgeCount > 9 ? '9+' : badgeCount}
          </Text>
        </View>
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
  const openScreen = useMobileNavigationStore((s) => s.openScreen);
  const openDrawer = useLayoutStore((s) => s.openDrawer);
  const unreadNotifications = useUnreadNotifications();
  const notificationCount = unreadCount ?? unreadNotifications.data ?? 0;

  return (
    <View
      className="border-b border-canvas-border bg-white px-5 dark:border-white/10 dark:bg-navy-card"
      style={{
        paddingTop: Math.max(insets.top, 12) + 8,
        paddingBottom: 14,
        ...(Platform.OS === 'ios'
          ? {
              shadowColor: isDark ? '#000000' : '#0f172a',
              shadowOpacity: isDark ? 0.2 : 0.03,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
            }
          : {}),
      }}
    >
      <View className="flex-row items-center justify-between gap-2.5">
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

        <View className="flex-1 px-0.5">
          <Text
            numberOfLines={1}
            className="text-[17px] font-extrabold tracking-tight text-navy dark:text-slate-100"
          >
            {t(title)}
          </Text>
          {subtitle ? (
            <Text
              numberOfLines={1}
              className="mt-0.5 text-[11.5px] font-medium text-navy-muted dark:text-slate-400"
            >
              {t(subtitle)}
            </Text>
          ) : null}
        </View>

        <View className="flex-row items-center gap-2">
          {rightSlot}
          {avatarName ? (
            <Pressable
              onPress={() => openScreen('profile')}
              accessibilityRole="button"
              accessibilityLabel={t('Open profile')}
              className="active:opacity-85"
              style={
                Platform.OS === 'ios'
                  ? {
                      shadowColor: isDark ? '#000000' : PORTAL_COLORS.navy,
                      shadowOpacity: isDark ? 0.25 : 0.08,
                      shadowRadius: 5,
                      shadowOffset: { width: 0, height: 2 },
                      borderRadius: 40,
                    }
                  : { borderRadius: 40 }
              }
            >
              <Avatar name={avatarName} imageUrl={avatarUrl} size="md" online bordered={false} />
            </Pressable>
          ) : null}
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
        <View className="mt-3 flex-row flex-wrap items-center gap-2">
          {headerMeta}
        </View>
      ) : null}
    </View>
  );
}
