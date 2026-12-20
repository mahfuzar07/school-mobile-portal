import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Home,
  MessageSquare,
  User,
} from 'lucide-react-native';
import { filterTabsByEntitlements } from '@/lib/entitlement-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import { useThemeStore } from '@/stores/useThemeStore';
import type { PortalUserType } from '@/types/portal';
import type { MobileEntitlementSnapshot } from '@/types/saas';

export type MobileTabKey =
  | 'home'
  | 'message'
  | 'calendar'
  | 'academic'
  | 'fees'
  | 'notices'
  | 'profile'
  | 'notifications';

const STUDENT_TABS: Array<{ key: MobileTabKey; label: string; Icon: typeof Home }> = [
  { key: 'home', label: 'Home', Icon: Home },
  { key: 'message', label: 'Message', Icon: MessageSquare },
  { key: 'calendar', label: 'Calendar', Icon: CalendarDays },
  { key: 'academic', label: 'Academic', Icon: BookOpen },
  { key: 'profile', label: 'Profile', Icon: User },
];

const TEACHER_TABS: Array<{ key: MobileTabKey; label: string; Icon: typeof Home }> = [
  { key: 'home', label: 'Classes', Icon: Home },
  { key: 'calendar', label: 'Calendar', Icon: CalendarDays },
  { key: 'notices', label: 'Notices', Icon: Bell },
  { key: 'message', label: 'Chats', Icon: MessageSquare },
  { key: 'profile', label: 'Profile', Icon: User },
];

interface BottomTabBarProps {
  activeTab: MobileTabKey;
  userType?: PortalUserType;
  entitlements?: MobileEntitlementSnapshot | null;
  onSelect: (tab: MobileTabKey) => void;
}

export function BottomTabBar({ activeTab, userType, entitlements, onSelect }: BottomTabBarProps) {
  const { t } = useTranslation();
  const isDark = useThemeStore((s) => s.isDark);
  const baseTabs = userType === 'TEACHER' ? TEACHER_TABS : STUDENT_TABS;
  const tabs = filterTabsByEntitlements(baseTabs, entitlements);

  return (
    <View
      style={{
        marginHorizontal: 14,
        marginTop: 6,
        marginBottom: 5,
        paddingBottom: 5,
        backgroundColor: isDark ? 'rgba(21, 27, 43, 0.88)' : 'rgba(255, 255, 255, 0.88)',
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.9)',
        borderWidth: 1,
        borderRadius: 26,
        shadowColor: '#0f172a',
        shadowOpacity: isDark ? 0.28 : 0.12,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 10,
      }}
      className="flex-row px-1 pt-2.5"
    >
      {tabs.map(({ key, label, Icon }) => {
        const active = activeTab === key;
        const color = active
          ? PORTAL_COLORS.primary
          : isDark
            ? '#94a3b8'
            : PORTAL_COLORS.navyMuted;
        return (
          <Pressable
            key={key}
            onPress={() => onSelect(key)}
            className="min-h-14 flex-1 items-center justify-center gap-1 rounded-2xl py-1"
          >
            <Icon size={20} color={color} strokeWidth={active ? 2.4 : 1.8} />
            <Text
              className={`text-[11px] ${
                active
                  ? 'font-semibold text-primary'
                  : 'font-medium text-navy-muted dark:text-slate-400'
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
