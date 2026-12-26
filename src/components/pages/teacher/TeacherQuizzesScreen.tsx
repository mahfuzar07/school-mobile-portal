import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import { Clock, Plus, Send, Timer, X } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { deriveTeacherSubjectOptions } from '@/lib/teacher-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { TeacherQuizItem, TeacherTimetableSlot } from '@/types/portal';

interface AcademicSessionOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

export default function TeacherQuizzesScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);
  const teacherProfileId = user?.teacherProfile?.id;

  const [formOpen, setFormOpen] = useState(false);
  const [selectedPairKey, setSelectedPairKey] = useState('');
  const [title, setTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('20');
  const [questionText, setQuestionText] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [correctAnswer, setCorrectAnswer] = useState('');
  const [publishNow, setPublishNow] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);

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
    subjectOptions.find((o) => o.key === selectedPairKey) ??
    subjectOptions[0] ??
    null;

  const quizzesQuery = useAppData<TeacherQuizItem, 'array'>({
    key: ['teacher-quizzes', activeSession?.id],
    api: apiEndpoint.staffOps.quizzes,
    queryParams: activeSession ? { academicSessionId: activeSession.id } : undefined,
    responseType: 'array',
    enabled: Boolean(activeSession),
  });

  async function handleCreateQuiz() {
    if (!activeSession?.id || !selectedSubject) {
      showToast({ message: t('No assigned class/subject found.'), type: 'error' });
      return;
    }
    const options = [optionA, optionB, optionC, optionD]
      .map((v) => v.trim())
      .filter(Boolean);
    if (title.trim().length < 2) {
      showToast({ message: t('Enter a quiz title.'), type: 'error' });
      return;
    }
    if (questionText.trim().length < 3 || options.length < 2 || !correctAnswer.trim()) {
      showToast({
        message: t('Add a question, at least 2 options, and the correct answer.'),
        type: 'error',
      });
      return;
    }
    setSaving(true);
    try {
      const q = await apiRequest<{ id: string }>(
        apiEndpoint.staffOps.questionBank,
        {
          method: 'POST',
          body: JSON.stringify({
            schoolClassId: selectedSubject.schoolClassId,
            schoolSubjectId: selectedSubject.schoolSubjectId,
            questionText: questionText.trim(),
            questionType: 'MCQ',
            options,
            correctAnswer: correctAnswer.trim(),
            marks: 1,
          }),
        },
      );
      const quiz = await apiRequest<{ id: string }>(
        apiEndpoint.staffOps.quizzes,
        {
          method: 'POST',
          body: JSON.stringify({
            academicSessionId: activeSession.id,
            schoolClassId: selectedSubject.schoolClassId,
            classSectionId: selectedSubject.classSectionId || undefined,
            schoolSubjectId: selectedSubject.schoolSubjectId,
            title: title.trim(),
            durationMinutes: Math.max(1, Number(durationMinutes) || 20),
            questionIds: [q.id],
          }),
        },
      );
      if (publishNow && quiz?.id) {
        await apiRequest(apiEndpoint.staffOps.publishQuiz(quiz.id), {
          method: 'POST',
        });
      }
      showToast({
        message: publishNow ? t('Quiz created and published.') : t('Quiz saved as draft.'),
        type: 'success',
      });
      setTitle('');
      setQuestionText('');
      setOptionA('');
      setOptionB('');
      setOptionC('');
      setOptionD('');
      setCorrectAnswer('');
      setFormOpen(false);
      await quizzesQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not create quiz.'),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function publishQuiz(quizId: string) {
    setPublishingId(quizId);
    try {
      await apiRequest(apiEndpoint.staffOps.publishQuiz(quizId), {
        method: 'POST',
      });
      showToast({ message: t('Quiz published to students.'), type: 'success' });
      await quizzesQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not publish quiz.'),
        type: 'error',
      });
    } finally {
      setPublishingId(null);
    }
  }

  const quizzes = quizzesQuery.data ?? [];

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Online Quizzes"
        onBackPress={() => goBack(user?.type)}
      />

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={quizzesQuery.isFetching && !quizzesQuery.isLoading}
            onRefresh={() => void quizzesQuery.refetch()}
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
              <Text className="text-xs font-bold text-white">{t('New Quiz')}</Text>
            </>
          )}
        </Pressable>

        {formOpen ? (
          <AppCard className="gap-3">
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {t('Create Online Quiz')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-1.5">
                {subjectOptions.map((opt) => {
                  const active = opt.key === selectedSubject?.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setSelectedPairKey(opt.key)}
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
            <View className="flex-row gap-2">
              <TextInput
                value={title}
                onChangeText={setTitle}
                placeholder={t('Quiz title')}
                className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <TextInput
                value={durationMinutes}
                onChangeText={setDurationMinutes}
                placeholder={t('Min')}
                keyboardType="numeric"
                className="w-20 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <TextInput
              value={questionText}
              onChangeText={setQuestionText}
              placeholder={t('First MCQ question')}
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <View className="flex-row gap-2">
              <TextInput
                value={optionA}
                onChangeText={setOptionA}
                placeholder={t('Option A')}
                className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <TextInput
                value={optionB}
                onChangeText={setOptionB}
                placeholder={t('Option B')}
                className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <View className="flex-row gap-2">
              <TextInput
                value={optionC}
                onChangeText={setOptionC}
                placeholder={t('Option C')}
                className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <TextInput
                value={optionD}
                onChangeText={setOptionD}
                placeholder={t('Option D')}
                className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <TextInput
              value={correctAnswer}
              onChangeText={setCorrectAnswer}
              placeholder={t('Correct answer (exact option text)')}
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <Pressable
              onPress={() => setPublishNow((v) => !v)}
              className="flex-row items-center gap-2 py-1"
            >
              <View
                className={`h-5 w-5 items-center justify-center rounded border ${
                  publishNow ? 'border-primary bg-primary' : 'border-canvas-border'
                }`}
              >
                {publishNow ? <Text className="text-[10px] font-bold text-white">✓</Text> : null}
              </View>
              <Text className="text-xs font-semibold text-navy dark:text-slate-200">
                {t('Publish immediately to students')}
              </Text>
            </Pressable>
            <Pressable
              disabled={saving}
              onPress={() => void handleCreateQuiz()}
              className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Plus size={15} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">{t('Create Quiz')}</Text>
                </>
              )}
            </Pressable>
          </AppCard>
        ) : null}

        {quizzesQuery.isLoading ? (
          <EmptyState loading />
        ) : quizzesQuery.isError ? (
          <EmptyState
            error={quizzesQuery.error?.message ?? t('Could not load quizzes.')}
            onRetry={() => void quizzesQuery.refetch()}
          />
        ) : quizzes.length ? (
          quizzes.map((quiz) => (
            <AppCard key={quiz.id} className="gap-2.5 py-3.5">
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1 gap-1">
                  <View className="flex-row items-center gap-1.5">
                    <Timer size={14} color={PORTAL_COLORS.primary} />
                    <Text className="text-sm font-bold text-navy dark:text-slate-100">
                      {quiz.title}
                    </Text>
                  </View>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {[quiz.schoolSubject?.name, quiz.schoolClass?.name]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                </View>
                <StatusBadge
                  label={quiz.isPublished ? 'Published' : 'Draft'}
                  tone={quiz.isPublished ? 'success' : 'warning'}
                />
              </View>
              <View className="flex-row items-center justify-between border-t border-canvas-border pt-2 dark:border-white/10">
                <View className="flex-row items-center gap-1.5">
                  <Clock size={12} color={PORTAL_COLORS.navyMuted} />
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {quiz.durationMinutes} {t('min')}
                    {quiz._count?.questions != null ? ` · ${quiz._count.questions} Q` : ''}
                  </Text>
                </View>
                {!quiz.isPublished ? (
                  <Pressable
                    disabled={publishingId === quiz.id}
                    onPress={() => void publishQuiz(quiz.id)}
                    className="flex-row items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 active:opacity-85"
                  >
                    {publishingId === quiz.id ? (
                      <ActivityIndicator color="#ffffff" size="small" />
                    ) : (
                      <>
                        <Send size={12} color="#ffffff" />
                        <Text className="text-[11px] font-bold text-white">
                          {t('Publish')}
                        </Text>
                      </>
                    )}
                  </Pressable>
                ) : null}
              </View>
            </AppCard>
          ))
        ) : (
          <EmptyState emptyText="No online quizzes created yet." />
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
