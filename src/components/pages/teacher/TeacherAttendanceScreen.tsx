import React, { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Tabs } from '@/components/ui/tabs';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import type { TeacherTimetableSlot } from '@/types/portal';
import { PORTAL_COLORS } from '@/theme/tokens';
import TeacherAttendancePanel from './TeacherAttendancePanel';
import { TeacherAttendanceSummaryPanel } from './TeacherAttendanceSummaryPanel';
import { TeacherPeriodAttendancePanel } from './TeacherPeriodAttendancePanel';

export default function TeacherAttendanceScreen() {
  const user = useAuthStore((s) => s.user);
  const teacherProfileId = user?.teacherProfile?.id;
  const [tab, setTab] = useState<'register' | 'periods' | 'summary'>('register');

  const slotsQuery = useAppData<TeacherTimetableSlot, 'array'>({
    key: ['teacher-mobile-timetable', user?.id, teacherProfileId ?? 'all'],
    api: apiEndpoint.staffOps.timetable,
    queryParams: teacherProfileId ? { teacherId: teacherProfileId } : undefined,
    responseType: 'array',
  });

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Take Attendance"
        subtitle="Daily register & class attendance summary"
      />
      <View className="px-5 pt-3">
        <Tabs
          items={[
            { value: 'register', label: 'Take Register' },
            { value: 'periods', label: 'Periods' },
            { value: 'summary', label: 'Class Summary' },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel="Attendance sections"
        />
      </View>
      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28 }}
        refreshControl={
          <RefreshControl
            refreshing={slotsQuery.isFetching && !slotsQuery.isLoading}
            onRefresh={() => void slotsQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {slotsQuery.isLoading ? (
          <EmptyState loading />
        ) : slotsQuery.isError ? (
          <EmptyState
            error={slotsQuery.error?.message ?? 'Could not load assigned classes.'}
            onRetry={() => void slotsQuery.refetch()}
          />
        ) : tab === 'register' ? (
          <TeacherAttendancePanel slots={slotsQuery.data ?? []} />
        ) : tab === 'periods' ? (
          <TeacherPeriodAttendancePanel slots={slotsQuery.data ?? []} />
        ) : (
          <TeacherAttendanceSummaryPanel slots={slotsQuery.data ?? []} />
        )}
      </ScrollView>
    </View>
  );
}
