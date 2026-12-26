import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { CalendarPlus, Plus, Save, Send } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/tabs';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  isLikelyNetworkError,
  listOfflineDrafts,
  saveOfflineDraft,
  syncOfflineDrafts,
} from '@/lib/offlineDraftQueue';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import type {
  TeacherExamination,
  TeacherExamSchedule,
  TeacherMarkSheetResponse,
  TeacherTimetableSlot,
} from '@/types/portal';
import { PORTAL_COLORS } from '@/theme/tokens';
import { TeacherExamComposer } from './TeacherExamComposer';
import { TeacherExamMeritPanel } from './TeacherExamMeritPanel';
import { OfflineDraftBanner } from './OfflineDraftBanner';

interface MarkDraft {
  writtenMarks: string;
  mcqMarks: string;
  practicalMarks: string;
  isAbsent: boolean;
}

export default function TeacherExamMarksScreen() {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);
  const user = useAuthStore((s) => s.user);
  const userType = user?.type;
  const teacherProfileId = user?.teacherProfile?.id;
  const canManageExams =
    user?.permissions?.includes('*') || user?.permissions?.includes('exam:manage');
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const [selectedExamId, setSelectedExamId] = useState<string | null>(null);
  const [selectedScheduleId, setSelectedScheduleId] = useState<string | null>(null);
  const [sectionTab, setSectionTab] = useState<'marks' | 'merit'>('marks');
  const [composerMode, setComposerMode] = useState<'exam' | 'schedule' | null>(null);
  const [drafts, setDrafts] = useState<Record<string, MarkDraft>>({});
  const [saving, setSaving] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncingDrafts, setSyncingDrafts] = useState(false);

  const refreshPendingCount = () => {
    void listOfflineDrafts('exam-marks').then((list) =>
      setPendingCount(list.length),
    );
  };

  useEffect(() => {
    refreshPendingCount();
  }, []);

  const slotsQuery = useAppData<TeacherTimetableSlot, 'array'>({
    key: ['teacher-mobile-timetable', user?.id, teacherProfileId ?? 'all'],
    api: apiEndpoint.staffOps.timetable,
    queryParams: teacherProfileId ? { teacherId: teacherProfileId } : undefined,
    responseType: 'array',
    enabled: canManageExams,
  });

  const examsQuery = useAppData<TeacherExamination, 'array'>({
    key: ['teacher-examinations'],
    api: apiEndpoint.staffOps.examinations,
    responseType: 'array',
  });
  const exams = useMemo(() => examsQuery.data ?? [], [examsQuery.data]);
  const activeExamId = selectedExamId ?? exams[0]?.id ?? null;

  const schedulesQuery = useAppData<TeacherExamSchedule, 'array'>({
    key: ['teacher-exam-schedules', activeExamId],
    api: activeExamId
      ? apiEndpoint.staffOps.examSchedules(activeExamId)
      : apiEndpoint.staffOps.examinations,
    responseType: 'array',
    enabled: Boolean(activeExamId),
  });
  const schedules = useMemo(() => schedulesQuery.data ?? [], [schedulesQuery.data]);
  const activeScheduleId =
    selectedScheduleId && schedules.some((s) => s.id === selectedScheduleId)
      ? selectedScheduleId
      : schedules[0]?.id ?? null;

  const markSheetQuery = useAppData<TeacherMarkSheetResponse, 'single'>({
    key: ['teacher-exam-marksheet', activeScheduleId],
    api: activeScheduleId
      ? apiEndpoint.staffOps.examMarks(activeScheduleId)
      : apiEndpoint.staffOps.examinations,
    responseType: 'single',
    enabled: Boolean(activeScheduleId),
  });

  const markSheet = markSheetQuery.data;

  useEffect(() => {
    const next: Record<string, MarkDraft> = {};
    for (const row of markSheet?.entries ?? []) {
      next[row.student.id] = {
        writtenMarks: String(row.mark?.writtenMarks ?? 0),
        mcqMarks: String(row.mark?.mcqMarks ?? 0),
        practicalMarks: String(row.mark?.practicalMarks ?? 0),
        isAbsent: Boolean(row.mark?.isAbsent),
      };
    }
    setDrafts(next);
  }, [markSheet?.schedule.id, markSheet?.entries]);

  async function handleSyncDrafts() {
    setSyncingDrafts(true);
    try {
      const result = await syncOfflineDrafts('exam-marks', (item) =>
        apiRequest(item.endpoint, {
          method: item.method,
          body: JSON.stringify(item.payload),
        }),
      );
      refreshPendingCount();
      if (result.synced > 0) {
        await markSheetQuery.refetch();
        showToast({
          message: t('Synced {{count}} offline draft(s).', { count: result.synced }),
          type: 'success',
        });
      }
      if (result.failed > 0) {
        showToast({
          message: t('{{count}} draft(s) still waiting to sync.', {
            count: result.failed,
          }),
          type: 'error',
        });
      }
    } finally {
      setSyncingDrafts(false);
    }
  }

  async function saveMarks(submitForApproval = false) {
    if (!markSheet || !activeScheduleId) return;
    const entries = markSheet.entries.map((row) => {
      const draft = drafts[row.student.id] ?? {
        writtenMarks: '0',
        mcqMarks: '0',
        practicalMarks: '0',
        isAbsent: false,
      };
      return {
        studentId: row.student.id,
        writtenMarks: draft.isAbsent ? 0 : Math.max(0, Number(draft.writtenMarks) || 0),
        mcqMarks: draft.isAbsent ? 0 : Math.max(0, Number(draft.mcqMarks) || 0),
        practicalMarks: draft.isAbsent ? 0 : Math.max(0, Number(draft.practicalMarks) || 0),
        isAbsent: draft.isAbsent,
      };
    });
    const endpoint = apiEndpoint.staffOps.examMarks(activeScheduleId);
    const payload = { entries, submitForApproval };
    setSaving(true);
    try {
      await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      showToast({
        message: submitForApproval
          ? t('Marks submitted for approval.')
          : t('Exam marks saved successfully.'),
        type: 'success',
      });
      await markSheetQuery.refetch();
    } catch (err) {
      if (isLikelyNetworkError(err)) {
        await saveOfflineDraft({
          id: `marks-${activeScheduleId}-${submitForApproval ? 'sub' : 'draft'}`,
          kind: 'exam-marks',
          label: `${activeScheduleId} (${submitForApproval ? 'Submit' : 'Draft'})`,
          endpoint,
          method: 'POST',
          payload,
        });
        refreshPendingCount();
        showToast({
          message: t('Offline — saved locally. Tap Sync Now when back online.'),
          type: 'info',
        });
      } else {
        showToast({
          message: err instanceof Error ? err.message : t('Could not save exam marks.'),
          type: 'error',
        });
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Exams & Marks"
        subtitle="Create exams, schedules & enter marks"
        onBackPress={() => goBack(userType)}
        rightSlot={
          canManageExams ? (
            <Pressable
              onPress={() => setComposerMode((m) => (m === 'exam' ? null : 'exam'))}
              accessibilityRole="button"
              accessibilityLabel={t('Create Examination')}
              className="h-10 w-10 items-center justify-center rounded-full bg-primary"
            >
              <Plus size={18} color="#ffffff" />
            </Pressable>
          ) : null
        }
      />
      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={markSheetQuery.isFetching && !markSheetQuery.isLoading}
            onRefresh={() => void markSheetQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <Tabs
          items={[
            { value: 'marks', label: 'Mark Sheet' },
            { value: 'merit', label: 'Merit List' },
          ]}
          value={sectionTab}
          onChange={setSectionTab}
          accessibilityLabel="Exam marks and merit list"
        />

        <OfflineDraftBanner
          count={pendingCount}
          syncing={syncingDrafts}
          onSync={() => void handleSyncDrafts()}
        />

        {composerMode ? (
          <TeacherExamComposer
            mode={composerMode}
            activeExam={exams.find((e) => e.id === activeExamId) ?? null}
            slots={slotsQuery.data ?? []}
            onClose={() => setComposerMode(null)}
            onExamCreated={async (examId) => {
              setComposerMode(null);
              await examsQuery.refetch();
              if (examId) setSelectedExamId(examId);
            }}
            onScheduleCreated={async () => {
              setComposerMode(null);
              await schedulesQuery.refetch();
            }}
          />
        ) : null}

        {examsQuery.isLoading ? (
          <EmptyState loading />
        ) : examsQuery.isError ? (
          <EmptyState
            error={examsQuery.error?.message ?? t('Could not load examinations.')}
            onRetry={() => void examsQuery.refetch()}
          />
        ) : !exams.length ? (
          <EmptyState emptyText="No examinations configured yet." />
        ) : (
          <>
            <View className="gap-1.5">
              <Text className="px-1 text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                {t('Examination')}
              </Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View className="flex-row gap-2">
                  {exams.map((exam) => {
                    const active = exam.id === activeExamId;
                    return (
                      <Pressable
                        key={exam.id}
                        onPress={() => {
                          setSelectedExamId(exam.id);
                          setSelectedScheduleId(null);
                        }}
                        className={`rounded-full border px-3.5 py-1.5 ${
                          active
                            ? 'border-primary bg-primary'
                            : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                          }`}
                        >
                          {exam.name}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {sectionTab === 'merit' ? (
              <TeacherExamMeritPanel examId={activeExamId} />
            ) : (
            <>
            <View className="gap-1.5">
              <View className="flex-row items-center justify-between px-1">
                <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                  {t('Subject schedule')}
                </Text>
                {canManageExams && activeExamId ? (
                  <Pressable
                    onPress={() =>
                      setComposerMode((m) => (m === 'schedule' ? null : 'schedule'))
                    }
                    className="flex-row items-center gap-1"
                  >
                    <CalendarPlus size={13} color={PORTAL_COLORS.primary} />
                    <Text className="text-[11px] font-bold text-primary">
                      {t('Add Schedule')}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              {schedules.length ? (
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View className="flex-row gap-2">
                    {schedules.map((sch) => {
                      const active = sch.id === activeScheduleId;
                      return (
                        <Pressable
                          key={sch.id}
                          onPress={() => setSelectedScheduleId(sch.id)}
                          className={`rounded-full border px-3.5 py-1.5 ${
                            active
                              ? 'border-primary bg-primary'
                              : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                          }`}
                        >
                          <Text
                            className={`text-xs font-semibold ${
                              active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                            }`}
                          >
                            {sch.schoolSubject?.name ?? t('Subject')} · {sch.schoolClass?.name ?? ''}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              ) : (
                <EmptyState emptyText="No exam schedules added for this examination." />
              )}
            </View>

            {markSheetQuery.isLoading ? (
              <EmptyState loading />
            ) : markSheetQuery.isError ? (
              <EmptyState
                error={markSheetQuery.error?.message ?? t('Could not load mark sheet.')}
                onRetry={() => void markSheetQuery.refetch()}
              />
            ) : markSheet ? (
              <>
                <AppCard className="flex-row items-center justify-between gap-2 py-3">
                  <Text className="text-xs font-semibold text-navy dark:text-slate-200">
                    {t('Max')}: W {markSheet.schedule.writtenMax} · M {markSheet.schedule.mcqMax} · P {markSheet.schedule.practicalMax}
                  </Text>
                  <StatusBadge
                    label={markSheet.schedule.isPublished ? 'Published' : 'Draft'}
                    tone={markSheet.schedule.isPublished ? 'success' : 'warning'}
                  />
                </AppCard>

                {markSheet.entries.map((row) => {
                  const draft = drafts[row.student.id] ?? {
                    writtenMarks: '0',
                    mcqMarks: '0',
                    practicalMarks: '0',
                    isAbsent: false,
                  };
                  return (
                    <AppCard key={row.student.id} className="gap-2.5 py-3">
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-1">
                          <Text className="text-sm font-bold text-navy dark:text-slate-100">
                            {row.student.firstName} {row.student.lastName}
                          </Text>
                          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                            ID: {row.student.admissionNumber}
                          </Text>
                        </View>
                        <Pressable
                          onPress={() =>
                            setDrafts((p) => ({
                              ...p,
                              [row.student.id]: { ...draft, isAbsent: !draft.isAbsent },
                            }))
                          }
                          className={`rounded-full border px-3 py-1 ${
                            draft.isAbsent
                              ? 'border-rose-600 bg-rose-600'
                              : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                          }`}
                        >
                          <Text
                            className={`text-[10.5px] font-bold ${
                              draft.isAbsent ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                            }`}
                          >
                            {t('Absent')}
                          </Text>
                        </Pressable>
                      </View>
                      {!draft.isAbsent ? (
                        <View className="flex-row gap-2">
                          <View className="flex-1 gap-1">
                            <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">
                              {t('Written')} (/{markSheet.schedule.writtenMax})
                            </Text>
                            <TextInput
                              value={draft.writtenMarks}
                              onChangeText={(txt) =>
                                setDrafts((p) => ({
                                  ...p,
                                  [row.student.id]: { ...draft, writtenMarks: txt },
                                }))
                              }
                              keyboardType="numeric"
                              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                            />
                          </View>
                          <View className="flex-1 gap-1">
                            <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">
                              {t('MCQ')} (/{markSheet.schedule.mcqMax})
                            </Text>
                            <TextInput
                              value={draft.mcqMarks}
                              onChangeText={(txt) =>
                                setDrafts((p) => ({
                                  ...p,
                                  [row.student.id]: { ...draft, mcqMarks: txt },
                                }))
                              }
                              keyboardType="numeric"
                              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                            />
                          </View>
                          <View className="flex-1 gap-1">
                            <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">
                              {t('Practical')} (/{markSheet.schedule.practicalMax})
                            </Text>
                            <TextInput
                              value={draft.practicalMarks}
                              onChangeText={(txt) =>
                                setDrafts((p) => ({
                                  ...p,
                                  [row.student.id]: { ...draft, practicalMarks: txt },
                                }))
                              }
                              keyboardType="numeric"
                              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                            />
                          </View>
                        </View>
                      ) : null}
                    </AppCard>
                  );
                })}

                <View className="flex-row gap-2.5">
                  <Pressable
                    disabled={saving || markSheet.schedule.isPublished || !markSheet.entries.length}
                    onPress={() => void saveMarks(false)}
                    className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl border border-primary/30 bg-primary-soft py-3.5 ${
                      saving || markSheet.schedule.isPublished || !markSheet.entries.length
                        ? 'opacity-45'
                        : 'active:opacity-85'
                    }`}
                  >
                    <Save size={15} color={PORTAL_COLORS.primary} />
                    <Text className="text-xs font-bold text-primary">
                      {t('Save Draft')}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={saving || markSheet.schedule.isPublished || !markSheet.entries.length}
                    onPress={() => void saveMarks(true)}
                    className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl py-3.5 ${
                      saving || markSheet.schedule.isPublished || !markSheet.entries.length
                        ? 'bg-primary/45'
                        : 'bg-primary active:opacity-85'
                    }`}
                  >
                    {saving ? (
                      <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                      <>
                        <Send size={14} color="#ffffff" />
                        <Text className="text-xs font-bold text-white">
                          {markSheet.schedule.isPublished
                            ? t('Results Published')
                            : t('Submit for Approval')}
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>
              </>
            ) : null}
            </>
            )}
          </>
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
