import React from 'react';
import { Pressable, Text, View } from 'react-native';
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
  const isDark = useThemeStore((s) => s.isDark);
  const baseTabs = userType === 'TEACHER' ? TEACHER_TABS : STUDENT_TABS;
  const tabs = filterTabsByEntitlements(baseTabs, entitlements);

  return (
    <View
      style={{
        marginHorizontal: 14,
        marginTop: 6,
        marginBottom: 4,
        backgroundColor: isDark ? '#151d2e' : '#ffffff',
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)',
        borderWidth: 1,
        borderRadius: 24,
        shadowColor: '#0f172a',
        shadowOpacity: isDark ? 0.28 : 0.08,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 6 },
        elevation: 4,
      }}
      className="flex-row items-center px-2 py-2"
      accessibilityRole="tablist"
    >
      {tabs.map(({ key, label, Icon }) => {
        const active = activeTab === key;
        const color = active
          ? isDark
            ? PORTAL_COLORS.primary
            : '#c2410c'
          : isDark
            ? '#94a3b8'
            : '#475569';
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={t(label)}
            className={`min-h-14 flex-1 items-center justify-center gap-1 rounded-2xl active:opacity-80 ${
              active ? 'bg-primary-soft dark:bg-primary/15' : ''
            }`}
          >
            <Icon size={20} color={color} strokeWidth={active ? 2.4 : 1.9} />
            <Text
              numberOfLines={1}
              className={`text-[10.5px] ${
                active
                  ? 'font-bold text-[#c2410c] dark:text-primary'
                  : 'font-medium text-slate-600 dark:text-slate-400'
              }`}
            >
              {t(label)}
            </Text>
            {active ? (
              <View className="h-1 w-5 rounded-full bg-[#c2410c] dark:bg-primary" />
            ) : (
              <View className="h-1 w-5" />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
