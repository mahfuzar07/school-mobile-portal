import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { BookOpen, CalendarDays, Plus, X } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { deriveTeacherSubjectOptions, formatYmd } from '@/lib/teacher-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { TeacherLessonPlan, TeacherTimetableSlot } from '@/types/portal';

const PLAN_STATUSES = ['PLANNED', 'IN_PROGRESS', 'COMPLETED'] as const;

interface AcademicSessionOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

export default function TeacherLessonPlansScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);
  const teacherProfileId = user?.teacherProfile?.id;

  const [formOpen, setFormOpen] = useState(false);
  const [pairKey, setPairKey] = useState('');
  const [title, setTitle] = useState('');
  const [objectives, setObjectives] = useState('');
  const [activities, setActivities] = useState('');
  const [homeworkNote, setHomeworkNote] = useState('');
  const [lessonDate, setLessonDate] = useState(() => formatYmd(new Date()));
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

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
  const selectedSubject =
    subjectOptions.find((o) => o.key === pairKey) ?? subjectOptions[0] ?? null;

  const plansQuery = useAppData<TeacherLessonPlan, 'array'>({
    key: ['teacher-lesson-plans', activeSession?.id],
    api: apiEndpoint.staffOps.lessonPlans,
    queryParams: activeSession ? { academicSessionId: activeSession.id } : undefined,
    responseType: 'array',
    enabled: Boolean(activeSession),
  });

  async function handleCreate() {
    if (!activeSession?.id || !selectedSubject) {
      showToast({ message: t('No assigned class/subject found.'), type: 'error' });
      return;
    }
    if (title.trim().length < 2) {
      showToast({ message: t('Enter a title first.'), type: 'error' });
      return;
    }
    setSaving(true);
    try {
      await apiRequest(apiEndpoint.staffOps.lessonPlans, {
        method: 'POST',
        body: JSON.stringify({
          academicSessionId: activeSession.id,
          schoolClassId: selectedSubject.schoolClassId,
          schoolSubjectId: selectedSubject.schoolSubjectId,
          teacherId: teacherProfileId || undefined,
          lessonDate: lessonDate.trim() || undefined,
          title: title.trim(),
          objectives: objectives.trim() || undefined,
          activities: activities.trim() || undefined,
          homeworkNote: homeworkNote.trim() || undefined,
        }),
      });
      showToast({ message: t('Lesson plan created.'), type: 'success' });
      setTitle('');
      setObjectives('');
      setActivities('');
      setHomeworkNote('');
      setFormOpen(false);
      await plansQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not create lesson plan.'),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(id: string, status: (typeof PLAN_STATUSES)[number]) {
    setUpdatingId(id);
    try {
      await apiRequest(apiEndpoint.staffOps.lessonPlanStatus(id), {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await plansQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not update status.'),
        type: 'error',
      });
    } finally {
      setUpdatingId(null);
    }
  }

  const plans = plansQuery.data ?? [];

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Lesson Plans"
        onBackPress={() => goBack(user?.type)}
      />

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={plansQuery.isFetching && !plansQuery.isLoading}
            onRefresh={() => void plansQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <Pressable
          onPress={() => setFormOpen((o) => !o)}
          accessibilityRole="button"
          className={`flex-row items-center justify-center gap-2 rounded-2xl py-3 active:opacity-85 ${
            formOpen
              ? 'border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
              : 'bg-primary'
          }`}
        >
          {formOpen ? (
            <>
              <X size={16} color={PORTAL_COLORS.navyMuted} />
              <Text className="text-xs font-bold text-navy-muted dark:text-slate-300">
                {t('Close Form')}
              </Text>
            </>
          ) : (
            <>
              <Plus size={16} color="#ffffff" />
              <Text className="text-xs font-bold text-white">{t('New Lesson Plan')}</Text>
            </>
          )}
        </Pressable>

        {formOpen ? (
          <AppCard className="gap-3">
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {t('New Lesson Plan')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-1.5">
                {subjectOptions.map((opt) => {
                  const active = opt.key === selectedSubject?.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setPairKey(opt.key)}
                      className={`rounded-full border px-3 py-1.5 ${
                        active
                          ? 'border-primary bg-primary'
                          : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold ${
                          active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={t('Lesson topic / title')}
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <TextInput
              value={lessonDate}
              onChangeText={setLessonDate}
              placeholder="YYYY-MM-DD"
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <TextInput
              value={objectives}
              onChangeText={setObjectives}
              placeholder={t('Learning objectives (optional)')}
              multiline
              className="min-h-14 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <TextInput
              value={activities}
              onChangeText={setActivities}
              placeholder={t('Class activities (optional)')}
              multiline
              className="min-h-14 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <TextInput
              value={homeworkNote}
              onChangeText={setHomeworkNote}
              placeholder={t('Homework note (optional)')}
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <Pressable
              disabled={saving}
              onPress={() => void handleCreate()}
              className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Plus size={15} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">{t('Save Lesson Plan')}</Text>
                </>
              )}
            </Pressable>
          </AppCard>
        ) : null}

        {plansQuery.isLoading ? (
          <EmptyState loading />
        ) : plansQuery.isError ? (
          <EmptyState
            error={plansQuery.error?.message ?? t('Could not load lesson plans.')}
            onRetry={() => void plansQuery.refetch()}
          />
        ) : plans.length ? (
          plans.map((plan) => (
            <AppCard key={plan.id} className="gap-2.5 py-3.5">
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1 gap-1">
                  <View className="flex-row items-center gap-1.5">
                    <BookOpen size={14} color={PORTAL_COLORS.primary} />
                    <Text className="text-sm font-bold text-navy dark:text-slate-100">
                      {plan.title}
                    </Text>
                  </View>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {[plan.schoolSubject?.name, plan.schoolClass?.name].filter(Boolean).join(' · ')}
                  </Text>
                  {plan.lessonDate ? (
                    <View className="flex-row items-center gap-1">
                      <CalendarDays size={11} color={PORTAL_COLORS.navyMuted} />
                      <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                        {String(plan.lessonDate).slice(0, 10)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <StatusBadge
                  label={plan.status}
                  tone={
                    plan.status === 'COMPLETED'
                      ? 'success'
                      : plan.status === 'IN_PROGRESS'
                        ? 'warning'
                        : 'info'
                  }
                />
              </View>
              {plan.objectives ? (
                <Text className="text-xs text-navy-muted dark:text-slate-300">
                  {plan.objectives}
                </Text>
              ) : null}
              <View className="flex-row gap-1.5 border-t border-canvas-border pt-2 dark:border-white/10">
                {PLAN_STATUSES.map((st) => {
                  const active = plan.status === st;
                  return (
                    <Pressable
                      key={st}
                      disabled={updatingId === plan.id || active}
                      onPress={() => void updateStatus(plan.id, st)}
                      className={`flex-1 items-center rounded-xl border py-1.5 ${
                        active
                          ? 'border-primary bg-primary'
                          : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-bold ${
                          active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </AppCard>
          ))
        ) : (
          <EmptyState emptyText="No lesson plans created yet." />
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
