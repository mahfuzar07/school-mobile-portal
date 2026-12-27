import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Tabs } from '@/components/ui/tabs';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import NoticesScreen from '../notices/NoticesScreen';
import PtmScreen from '../ptm/PtmScreen';
import TeacherPtmScreen from '../teacher/TeacherPtmScreen';
import CalendarScreen from './CalendarScreen';

export type EventsNoticesTab = 'calendar' | 'notices' | 'ptm';

export default function EventsNoticesScreen({
  initialTab = 'calendar',
}: {
  initialTab?: EventsNoticesTab;
}) {
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const { isFeatureEnabled } = useMobileEntitlements();

  const tabItems = useMemo(() => {
    const items: Array<{ value: EventsNoticesTab; label: string }> = [];
    if (isFeatureEnabled('school_calendar')) {
      items.push({ value: 'calendar', label: 'Calendar' });
    }
    if (isFeatureEnabled('notices')) {
      items.push({ value: 'notices', label: 'Notices' });
    }
    items.push({ value: 'ptm', label: 'PTM' });
    return items;
  }, [isFeatureEnabled]);

  const defaultTab = tabItems.some((item) => item.value === initialTab)
    ? initialTab
    : tabItems[0]?.value ?? 'ptm';

  const [activeTab, setActiveTab] = useState<EventsNoticesTab>(defaultTab);
  const effectiveTab = tabItems.some((item) => item.value === activeTab)
    ? activeTab
    : defaultTab;

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Events & Notices"
        onBackPress={() => goBack(userType)}
      />

      <View className="px-5 pt-3">
        <Tabs
          items={tabItems}
          value={effectiveTab}
          onChange={setActiveTab}
          accessibilityLabel="Events and notices sections"
        />
      </View>

      <View className="flex-1">
        {effectiveTab === 'calendar' ? (
          <CalendarScreen embedded />
        ) : effectiveTab === 'notices' ? (
          <NoticesScreen embedded />
        ) : userType === 'TEACHER' || userType === 'ADMIN' ? (
          <TeacherPtmScreen embedded />
        ) : (
          <PtmScreen embedded />
        )}
      </View>
    </View>
  );
}
