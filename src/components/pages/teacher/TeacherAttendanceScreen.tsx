import React from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import type { TeacherTimetableSlot } from '@/types/portal';
import { PORTAL_COLORS } from '@/theme/tokens';
import TeacherAttendancePanel from './TeacherAttendancePanel';

export default function TeacherAttendanceScreen() {
  const user = useAuthStore((s) => s.user);
  const teacherProfileId = user?.teacherProfile?.id;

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
        subtitle="Daily student register for your classes"
      />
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
        ) : (
          <TeacherAttendancePanel slots={slotsQuery.data ?? []} />
        )}
      </ScrollView>
    </View>
  );
}
