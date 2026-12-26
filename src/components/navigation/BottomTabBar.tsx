import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  CalendarCheck,
  ClipboardList,
  CreditCard,
  Home,
  MessageSquare,
  User,
} from 'lucide-react-native';
import { filterTabsByEntitlements } from '@/lib/entitlement-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import { useThemeStore } from '@/stores/useThemeStore';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import type { PortalUserType } from '@/types/portal';
import type { MobileEntitlementSnapshot } from '@/types/saas';

export type MobileTabKey = AppRoute;

type TabDefinition = {
  key: AppRoute;
  label: string;
  Icon: typeof Home;
};

const STUDENT_TABS: TabDefinition[] = [
  { key: 'home', label: 'Home', Icon: Home },
  { key: 'academic', label: 'Academic', Icon: BookOpen },
  { key: 'fees', label: 'Fees', Icon: CreditCard },
  { key: 'message', label: 'Message', Icon: MessageSquare },
  { key: 'profile', label: 'Profile', Icon: User },
];

const TEACHER_TABS: TabDefinition[] = [
  { key: 'home', label: 'Workspace', Icon: Home },
  { key: 'teacher-attendance', label: 'Attendance', Icon: CalendarCheck },
  { key: 'teacher-homework', label: 'Homework', Icon: ClipboardList },
  { key: 'message', label: 'Chats', Icon: MessageSquare },
  { key: 'profile', label: 'Profile', Icon: User },
];

interface BottomTabBarProps {
  activeTab: AppRoute;
  userType?: PortalUserType;
  entitlements?: MobileEntitlementSnapshot | null;
  onSelect: (tab: AppRoute) => void;
}

export function BottomTabBar({
  activeTab,
  userType,
  entitlements,
  onSelect,
}: BottomTabBarProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isDark = useThemeStore((s) => s.isDark);
  const baseTabs = userType === 'TEACHER' ? TEACHER_TABS : STUDENT_TABS;
  const tabs = filterTabsByEntitlements(baseTabs, entitlements);

  return (
    <View
      className="flex-row items-center border-t border-[#ece5dc] bg-white px-2 pt-2.5 dark:border-white/10 dark:bg-[#151b2b]"
      style={{ paddingBottom: Math.max(insets.bottom, 8) }}
      accessibilityRole="tablist"
    >
      {tabs.map(({ key, label, Icon }) => {
        const active = activeTab === key;
        const color = active
          ? isDark
            ? PORTAL_COLORS.primary
            : '#ea580c'
          : isDark
            ? '#94a3b8'
            : '#64748b';
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t(label)}
            className="min-h-[54px] flex-1 items-center justify-between pt-0.5 active:opacity-75"
          >
            <View className="items-center gap-1">
              <Icon size={22} color={color} strokeWidth={active ? 2.25 : 1.85} />
              <Text
                numberOfLines={1}
                className={`text-[11px] ${
                  active
                    ? 'font-bold text-[#ea580c] dark:text-primary'
                    : 'font-medium text-[#64748b] dark:text-slate-400'
                }`}
              >
                {t(label)}
              </Text>
            </View>
            {active ? (
              <View className="mt-1.5 h-[3.5px] w-11 rounded-full bg-[#ea580c] dark:bg-primary" />
            ) : (
              <View className="mt-1.5 h-[3.5px] w-11" />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
