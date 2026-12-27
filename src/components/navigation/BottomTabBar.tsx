import React from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  CreditCard,
  Home,
  MessageSquare,
  NotebookPen,
  ShieldCheck,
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

const ADMIN_TABS: TabDefinition[] = [
  { key: 'home', label: 'Executive', Icon: ShieldCheck },
  { key: 'teacher-leaves', label: 'Leaves', Icon: NotebookPen },
  { key: 'calendar', label: 'Events', Icon: CalendarDays },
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
  const baseTabs =
    userType === 'ADMIN'
      ? ADMIN_TABS
      : userType === 'TEACHER'
        ? TEACHER_TABS
        : STUDENT_TABS;
  const tabs = filterTabsByEntitlements(baseTabs, entitlements);

  const backgroundColor = isDark ? '#151b2b' : '#ffffff';

  return (
    <View
      className="flex-row items-stretch border-t border-[#e5e7eb] bg-white px-1 dark:border-white/10 dark:bg-[#151b2b]"
      style={{
        paddingBottom: Math.max(insets.bottom, 8),
        backgroundColor,
      }}
      accessibilityRole="tablist"
    >
      {tabs.map(({ key, label, Icon }) => {
        const active =
          key === 'calendar'
            ? activeTab === 'calendar' ||
              activeTab === 'notices' ||
              activeTab === 'ptm' ||
              activeTab === 'teacher-ptm'
            : activeTab === key;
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
            className="min-h-[56px] flex-1 items-center justify-center gap-1 px-1 py-1.5 active:opacity-75"
          >
            <Icon size={19} color={color} strokeWidth={active ? 2.1 : 1.8} />
            <Text
              numberOfLines={1}
              className={`text-[11px] ${
                active
                  ? 'font-semibold text-[#ea580c] dark:text-primary'
                  : 'font-medium text-[#64748b] dark:text-slate-400'
              }`}
            >
              {t(label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
