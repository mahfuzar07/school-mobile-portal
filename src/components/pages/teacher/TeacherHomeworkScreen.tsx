import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  RefreshControl,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { KeyboardAwareFlatList, KeyboardAwareView } from '@/components/ui/keyboard';
import { ChevronRight, Clock, Plus, X } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { TeacherHomeworkComposer } from '@/components/pages/teacher/TeacherHomeworkComposer';
import { TeacherSubmissionGrader } from '@/components/pages/teacher/TeacherSubmissionGrader';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatShortDate } from '@/lib/formatters';
import { deriveTeacherSubjectOptions } from '@/lib/teacher-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import type { TeacherHomeworkItem, TeacherTimetableSlot } from '@/types/portal';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';

interface AcademicSessionOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

export default function TeacherHomeworkScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const teacherProfileId = user?.teacherProfile?.id;
  const locale = getAppLocale();

  const [formOpen, setFormOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<TeacherHomeworkItem | null>(null);

  const sessionsQuery = useAppData<AcademicSessionOption, 'array'>({
    key: ['teacher-attendance-sessions'],
    api: apiEndpoint.staffOps.sessions,
    responseType: 'array',
  });
  const activeSession = useMemo(() => {
    const list = sessionsQuery.data ?? [];
    return list.find((s) => s.isCurrent) ?? list[0] ?? null;
  }, [sessionsQuery.data]);

  const slotsQuery = useAppData<TeacherTimetableSlot, 'array'>({
    key: ['teacher-mobile-timetable', user?.id, teacherProfileId ?? 'all'],
    api: apiEndpoint.staffOps.timetable,
    queryParams: teacherProfileId ? { teacherId: teacherProfileId } : undefined,
    responseType: 'array',
  });

  const subjectOptions = useMemo(
    () => deriveTeacherSubjectOptions(slotsQuery.data ?? []),
    [slotsQuery.data],
  );

  const homeworkQuery = useAppData<TeacherHomeworkItem, 'array'>({
    key: ['teacher-homework-list', activeSession?.id],
    api: apiEndpoint.staffOps.homework,
    queryParams: activeSession ? { academicSessionId: activeSession.id } : undefined,
    responseType: 'array',
    enabled: Boolean(activeSession),
  });

  const handleCreated = useCallback(async () => {
    setFormOpen(false);
    await homeworkQuery.refetch();
  }, [homeworkQuery]);

  const renderHomeworkItem = useCallback(
    ({ item: hw }: { item: TeacherHomeworkItem }) => (
      <Pressable
        onPress={() => setSelectedAssignment(hw)}
        accessibilityRole="button"
        className="active:opacity-90"
      >
        <AppCard className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <View className="rounded-full bg-sky-500/10 px-2.5 py-1">
              <Text className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                {hw.schoolSubject?.name ?? t('Subject')}
              </Text>
            </View>
            <View className="flex-row items-center gap-1">
              <Clock size={12} color={PORTAL_COLORS.navyMuted} />
              <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                {t('Due')} {formatShortDate(hw.dueDate, locale) ?? ''}
              </Text>
            </View>
          </View>
          <Text className="text-sm font-bold text-navy dark:text-slate-100">
            {hw.title}
          </Text>
          <Text
            numberOfLines={2}
            className="text-xs leading-5 text-navy-muted dark:text-slate-400"
          >
            {hw.instructions}
          </Text>
          <View className="flex-row items-center justify-between border-t border-canvas-border pt-2 dark:border-white/10">
            <Text className="text-[11px] text-navy-muted dark:text-slate-400">
              {[hw.schoolClass?.name, hw.classSection?.name].filter(Boolean).join(' · ')}
            </Text>
            <View className="flex-row items-center gap-1">
              <Text className="text-xs font-semibold text-primary">
                {t('Grade submissions')}
              </Text>
              <ChevronRight size={14} color={PORTAL_COLORS.primary} />
            </View>
          </View>
        </AppCard>
      </Pressable>
    ),
    [locale, t],
  );

  if (selectedAssignment) {
    return (
      <TeacherSubmissionGrader
        assignment={selectedAssignment}
        onBack={() => setSelectedAssignment(null)}
      />
    );
  }

  const homeworkList = homeworkQuery.data ?? [];

  const headerElement = (
    <View className="gap-3.5 pb-1">
      {formOpen ? (
        <View className="gap-2">
          <Pressable
            onPress={() => setFormOpen(false)}
            accessibilityRole="button"
            className="min-h-11 flex-row items-center justify-center gap-2 rounded-2xl border border-canvas-border bg-white py-2.5 active:opacity-85 dark:border-white/10 dark:bg-navy-card"
          >
            <X size={16} color={PORTAL_COLORS.navyMuted} />
            <Text className="text-xs font-bold text-navy-muted dark:text-slate-300">
              {t('Close Form')}
            </Text>
          </Pressable>
          <TeacherHomeworkComposer
            activeSessionId={activeSession?.id ?? null}
            teacherProfileId={teacherProfileId}
            subjectOptions={subjectOptions}
            onCreated={handleCreated}
          />
        </View>
      ) : (
        <Pressable
          onPress={() => setFormOpen(true)}
          accessibilityRole="button"
          className="min-h-11 flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3 active:opacity-85"
        >
          <Plus size={16} color="#ffffff" />
          <Text className="text-xs font-bold text-white">
            {t('New Homework')}
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Homework & Grading"
        onBackPress={() => goBack(user?.type)}
      />
      <KeyboardAwareFlatList
        data={homeworkQuery.isLoading || homeworkQuery.isError ? [] : homeworkList}
        keyExtractor={(item) => item.id}
        renderItem={renderHomeworkItem}
        ListHeaderComponent={headerElement}
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        ListEmptyComponent={
          homeworkQuery.isLoading ? (
            <EmptyState loading />
          ) : homeworkQuery.isError ? (
            <EmptyState
              error={homeworkQuery.error?.message ?? t('Could not load homework list.')}
              onRetry={() => void homeworkQuery.refetch()}
            />
          ) : (
            <EmptyState emptyText="No homework assignments created yet." />
          )
        }
        refreshControl={
          <RefreshControl
            refreshing={homeworkQuery.isFetching && !homeworkQuery.isLoading}
            onRefresh={() => void homeworkQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      />
    </KeyboardAwareView>
  );
}
