import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { ArrowLeft, Bell, Menu, Settings2 } from 'lucide-react-native';
import { Avatar } from './Avatar';
import { PORTAL_COLORS } from '@/theme/tokens';
import { useThemeStore } from '@/stores/useThemeStore';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';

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

export function ScreenHeader({ title, subtitle, avatarName, avatarUrl, headerMeta, onBellPress, onBackPress, unreadCount, rightSlot }: ScreenHeaderProps) {
	const { t } = useTranslation();
	const isDark = useThemeStore((s) => s.isDark);
	const navigate = useMobileNavigationStore((s) => s.setActiveTab);
	const openDrawer = useLayoutStore((s) => s.openDrawer);
	const userType = useAuthStore((s) => s.user?.type);
	const userId = useAuthStore((s) => s.user?.id);
	const isTeacher = userType === 'TEACHER';
	const unreadNotifications = useQuery({
		queryKey: ['notifications-unread-count', isTeacher ? 'staff' : 'user', userId ?? 'anon'],
		queryFn: async () => {
			const endpoint = isTeacher
				? apiEndpoint.employeeNotifications.unreadCount
				: apiEndpoint.notifications.unreadCount;
			const res = await apiRequest<number | { count?: number; unreadCount?: number }>(endpoint);
			if (typeof res === 'number') return res;
			return Number(res?.count ?? res?.unreadCount ?? 0);
		},
		enabled: Boolean(userId),
		refetchInterval: 30_000,
	});
	const notificationCount = unreadCount ?? unreadNotifications.data ?? 0;
	const iconColor = isDark ? '#e8edf5' : PORTAL_COLORS.navy;

	return (
		<View className="relative overflow-hidden rounded-b-[28px] bg-radial-[at_20%_25%] from-primary/60 via-primary/20 to-primary/5 to-90% px-5 pb-10 pt-16">
			<View className="flex-row items-center justify-between gap-2.5">
				{onBackPress ? (
					<Pressable
						onPress={onBackPress}
						accessibilityRole="button"
						accessibilityLabel={t('Go back')}
						className="h-10 w-10 items-center justify-center rounded-full border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-dark"
					>
						<ArrowLeft size={18} color={iconColor} />
					</Pressable>
				) : (
					<Pressable
						onPress={() => openDrawer({ drawerType: 'app-menu' })}
						accessibilityRole="button"
						accessibilityLabel={t('Open navigation menu')}
						className="h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-navy-dark"
						style={{ shadowColor: PORTAL_COLORS.navy, shadowOpacity: 0.1, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 3 }}
					>
						<Menu size={19} color={iconColor} />
					</Pressable>
				)}

				<View className="flex-1">
					<Text numberOfLines={1} className="text-lg font-extrabold tracking-tight text-foreground">
						{t(title)}
					</Text>
					{subtitle ? (
						<Text numberOfLines={1} className="mt-0.5 text-[11.5px] font-medium text-foreground/75">
							{t(subtitle)}
						</Text>
					) : null}
				</View>

				<View className="flex-row items-center gap-2">
					{rightSlot}
					{avatarName ? (
						<Pressable
							onPress={() => navigate('profile')}
							accessibilityRole="button"
							accessibilityLabel={t('Open profile')}
							style={{
								shadowColor: PORTAL_COLORS.navy,
								shadowOpacity: 0.10,
								shadowRadius: 2,
								shadowOffset: { width: 0, height: 5 },
								elevation: 4,
								borderRadius: 40,
							}}
						>
							<Avatar name={avatarName} imageUrl={avatarUrl} size="md" online bordered={false} />
						</Pressable>
					) : null}
					<Pressable
						onPress={onBellPress ?? (() => navigate('notifications'))}
						accessibilityRole="button"
						accessibilityLabel={notificationCount > 0 ? t('Notifications, {{count}} unread', { count: notificationCount }) : t('Notifications')}
						className="h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-navy-dark"
						style={{ shadowColor: PORTAL_COLORS.navy, shadowOpacity: 0.1, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 3 }}
					>
						<Bell size={18} color={PORTAL_COLORS.primary} />
						{notificationCount > 0 ? (
							<View className="absolute -right-0.5 -top-0.5 min-h-4 min-w-4 items-center justify-center rounded-full border border-white bg-rose-500 px-1 dark:border-navy-dark">
								<Text className="text-[9px] font-bold text-white">{notificationCount > 9 ? '9+' : notificationCount}</Text>
							</View>
						) : null}
					</Pressable>
					{!avatarName ? (
						<Pressable
							onPress={() => navigate('settings')}
							accessibilityRole="button"
							accessibilityLabel={t('Open settings')}
							className="h-10 w-10 items-center justify-center rounded-full bg-white dark:bg-navy-dark"
							style={{ shadowColor: PORTAL_COLORS.navy, shadowOpacity: 0.1, shadowRadius: 7, shadowOffset: { width: 0, height: 3 }, elevation: 3 }}
						>
							<Settings2 size={18} color={PORTAL_COLORS.primary} />
						</Pressable>
					) : null}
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
