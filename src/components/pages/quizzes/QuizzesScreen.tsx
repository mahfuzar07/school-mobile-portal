import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  View,
} from 'react-native';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import {
  Award,
  Check,
  ChevronRight,
  ClipboardCheck,
  Clock,
  ListChecks,
  Send,
  Timer,
  Trophy,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePortalQuizzes } from '@/hooks/use-portal-data';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  getQuizMaxScore,
  parseQuizOptions,
} from '@/lib/portal-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalQuiz, PortalQuizQuestion } from '@/types/portal';
import { getAppLocale } from '@/i18n';

function questionKey(question: PortalQuizQuestion) {
  return question.questionBankItemId ?? question.questionItem.id;
}

function questionMarks(question: PortalQuizQuestion) {
  return Number(question.marksOverride ?? question.questionItem.marks ?? 0);
}

function percentOf(value: string | number, max: string | number) {
  const total = Number(max);
  if (!total) return 0;
  return Math.max(0, Math.min(100, Math.round((Number(value) / total) * 100)));
}

export default function QuizzesScreen() {
  const { t } = useTranslation();
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);
  const { data: quizzes = [], isLoading, isFetching, error, refetch } =
    usePortalQuizzes();
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const activeQuiz = activeQuizId
    ? quizzes.find((quiz) => quiz.id === activeQuizId) ?? null
    : null;

  const stats = useMemo(() => {
    const attempted = quizzes.filter((quiz) => quiz.attempts?.[0]?.submittedAt);
    const avg = attempted.length
      ? Math.round(
          attempted.reduce(
            (sum, quiz) =>
              sum +
              percentOf(
                quiz.attempts[0].scoreObtained,
                quiz.attempts[0].maxScore,
              ),
            0,
          ) / attempted.length,
        )
      : 0;
    return {
      total: quizzes.length,
      attempted: attempted.length,
      pending: quizzes.length - attempted.length,
      avg,
    };
  }, [quizzes]);

  function openQuiz(quiz: PortalQuiz) {
    setActiveQuizId(quiz.id);
    setAnswers({});
  }

  async function submitQuiz(quiz: PortalQuiz) {
    if (submitting) return;
    setSubmitting(true);
    try {
      const qs = selectedStudentId
        ? `?studentId=${encodeURIComponent(selectedStudentId)}`
        : '';
      await apiRequest(`${apiEndpoint.portal.attemptQuiz(quiz.id)}${qs}`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });
      showToast({ message: t('Quiz submitted successfully.'), type: 'success' });
      await refetch();
    } catch (err) {
      showToast({
        message:
          err instanceof Error ? err.message : t('Unable to submit quiz.'),
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  // ---------------------------------------------------------------------
  // Active quiz runner / result
  // ---------------------------------------------------------------------
  if (activeQuiz) {
    const attempt = activeQuiz.attempts?.[0];
    const questions = [...activeQuiz.questions].sort(
      (a, b) => a.sortOrder - b.sortOrder,
    );
    const maxScore = getQuizMaxScore(activeQuiz);
    const answeredCount = questions.filter((question) =>
      (answers[questionKey(question)] ?? '').trim(),
    ).length;
    const allAnswered = questions.length > 0 && answeredCount === questions.length;
    const answeredPct = questions.length
      ? Math.round((answeredCount / questions.length) * 100)
      : 0;
    const resultPct = attempt
      ? percentOf(attempt.scoreObtained, attempt.maxScore)
      : 0;

    return (
      <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
        <ScreenHeader
          title={activeQuiz.title}
          subtitle={`${activeQuiz.schoolSubject.name} · ${activeQuiz.durationMinutes} ${t('minutes')}`}
          onBackPress={() => {
            setActiveQuizId(null);
            setAnswers({});
          }}
        />

        <KeyboardAwareScrollView
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 30, gap: 14 }}
          keyboardShouldPersistTaps="handled"
        >
          {attempt?.submittedAt ? (
            <AppCard className="items-center gap-3 py-6">
              <View className="h-16 w-16 items-center justify-center rounded-3xl bg-emerald-500/12">
                <Trophy size={30} color={PORTAL_COLORS.emerald} />
              </View>
              <Text className="text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                {t('Quiz submitted')}
              </Text>
              <Text className="text-4xl font-bold tracking-tight text-navy dark:text-slate-100">
                {resultPct}%
              </Text>
              <Text className="text-sm font-semibold text-navy-muted dark:text-slate-300">
                {t('Score')}: {Number(attempt.scoreObtained)} /{' '}
                {Number(attempt.maxScore)}
              </Text>
              <ProgressBar
                label="Your score"
                valueText={`${resultPct}%`}
                percent={resultPct}
                barClassName={resultPct >= 50 ? 'bg-emerald-500' : 'bg-rose-500'}
              />
              <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                {t('Submitted on')}{' '}
                {new Date(attempt.submittedAt).toLocaleString(getAppLocale(), {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </Text>
              <Pressable
                onPress={() => {
                  setActiveQuizId(null);
                  setAnswers({});
                }}
                className="mt-2 w-full items-center rounded-2xl bg-primary py-3 active:opacity-85"
              >
                <Text className="text-sm font-bold text-white">
                  {t('Back to Quizzes')}
                </Text>
              </Pressable>
            </AppCard>
          ) : (
            <>
              <AppCard className="gap-3">
                <View className="flex-row items-center justify-between gap-3">
                  <View className="flex-1">
                    <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                      {t('Quiz progress')}
                    </Text>
                    <Text className="mt-1 text-lg font-bold text-navy dark:text-slate-100">
                      {answeredCount}/{questions.length} {t('answered')}
                    </Text>
                  </View>
                  <View className="flex-row items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 dark:bg-white/5">
                    <Timer size={13} color={PORTAL_COLORS.primary} />
                    <Text className="text-[11px] font-semibold text-primary-text dark:text-primary">
                      {activeQuiz.durationMinutes} {t('min')}
                    </Text>
                  </View>
                </View>
                <ProgressBar
                  label="Completion"
                  valueText={`${answeredPct}%`}
                  percent={answeredPct}
                />
                {activeQuiz.instructions ? (
                  <Text className="rounded-2xl bg-canvas p-3 text-xs leading-5 text-navy-muted dark:bg-white/5 dark:text-slate-300">
                    {activeQuiz.instructions}
                  </Text>
                ) : null}
              </AppCard>

              {questions.length ? (
                questions.map((question, index) => {
                  const key = questionKey(question);
                  const selected = answers[key] ?? '';
                  const options = parseQuizOptions(
                    question.questionItem.optionsJson,
                  );
                  return (
                    <AppCard key={question.id} className="gap-3">
                      <View className="flex-row items-start justify-between gap-3">
                        <Text className="flex-1 text-sm font-bold leading-5 text-navy dark:text-slate-100">
                          {index + 1}. {question.questionItem.questionText}
                        </Text>
                        <View className="rounded-full bg-primary-soft px-2.5 py-1 dark:bg-white/5">
                          <Text className="text-[10px] font-bold text-primary">
                            {questionMarks(question)} {t('marks')}
                          </Text>
                        </View>
                      </View>

                      {options.length ? (
                        <View className="gap-2">
                          {options.map((option, optionIndex) => {
                            const active = selected === option;
                            return (
                              <Pressable
                                key={`${question.id}-${optionIndex}`}
                                onPress={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [key]: option,
                                  }))
                                }
                                accessibilityRole="radio"
                                accessibilityState={{ selected: active }}
                                className={`flex-row items-center gap-2.5 rounded-2xl border px-3 py-2.5 ${
                                  active
                                    ? 'border-primary bg-primary-soft dark:bg-primary/10'
                                    : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                                }`}
                              >
                                <View
                                  className={`h-5 w-5 items-center justify-center rounded-full border ${
                                    active
                                      ? 'border-primary bg-primary'
                                      : 'border-slate-300 dark:border-slate-600'
                                  }`}
                                >
                                  {active ? (
                                    <Check size={12} color="#ffffff" strokeWidth={3} />
                                  ) : null}
                                </View>
                                <Text className="flex-1 text-xs font-medium text-navy dark:text-slate-200">
                                  {String.fromCharCode(65 + optionIndex)}.{' '}
                                  {option}
                                </Text>
                              </Pressable>
                            );
                          })}
                        </View>
                      ) : (
                        <TextInput
                          value={selected}
                          onChangeText={(txt) =>
                            setAnswers((prev) => ({ ...prev, [key]: txt }))
                          }
                          placeholder={t('Type your answer')}
                          placeholderTextColor="#94a3b8"
                          className="rounded-2xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                        />
                      )}
                    </AppCard>
                  );
                })
              ) : (
                <EmptyState emptyText="This quiz has no questions yet." />
              )}

              <View className="gap-2">
                <Pressable
                  disabled={!allAnswered || submitting}
                  onPress={() => void submitQuiz(activeQuiz)}
                  accessibilityRole="button"
                  accessibilityLabel={t('Submit Quiz')}
                  className={`flex-row items-center justify-center gap-2 rounded-2xl py-3.5 ${
                    allAnswered && !submitting
                      ? 'bg-primary active:opacity-85'
                      : 'bg-primary/40'
                  }`}
                >
                  <Send size={15} color="#ffffff" />
                  <Text className="text-sm font-bold text-white">
                    {submitting ? t('Submitting…') : t('Submit Quiz')}
                  </Text>
                </Pressable>
                {!allAnswered ? (
                  <Text className="text-center text-[11px] text-navy-muted dark:text-slate-400">
                    {t('Answer all questions before submitting.')}
                  </Text>
                ) : (
                  <Text className="text-center text-[11px] text-navy-muted dark:text-slate-400">
                    {t('Total marks')}: {maxScore}
                  </Text>
                )}
              </View>
            </>
          )}
        </KeyboardAwareScrollView>
      </KeyboardAwareView>
    );
  }

  // ---------------------------------------------------------------------
  // Quiz list
  // ---------------------------------------------------------------------
  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Quizzes"
        subtitle="Online quizzes with instant scores"
        onBackPress={() => goBack(userType)}
      />

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 26, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        ) : quizzes.length ? (
          <>
            <View className="flex-row gap-2.5">
              <MetricTile
                label="Available"
                value={String(stats.total)}
                hint="Published quizzes"
                Icon={ListChecks}
              />
              <MetricTile
                label="Attempted"
                value={String(stats.attempted)}
                hint="Submitted by you"
                Icon={ClipboardCheck}
                tone="success"
              />
              <MetricTile
                label="Average"
                value={stats.attempted ? `${stats.avg}%` : '—'}
                hint="Score across quizzes"
                Icon={Award}
                tone="info"
              />
            </View>

            {quizzes.map((quiz) => {
              const attempt = quiz.attempts?.[0];
              const attempted = Boolean(attempt?.submittedAt);
              const quizPct = attempt
                ? percentOf(attempt.scoreObtained, attempt.maxScore)
                : 0;
              const totalMarks = getQuizMaxScore(quiz);
              return (
                <Pressable
                  key={quiz.id}
                  onPress={() => openQuiz(quiz)}
                  accessibilityRole="button"
                  accessibilityLabel={`${quiz.title} · ${t(attempted ? 'View Result' : 'Start Quiz')}`}
                >
                  <AppCard className="gap-2.5">
                    <View className="flex-row items-start justify-between gap-2">
                      <View className="rounded-full bg-sky-500/10 px-2.5 py-1">
                        <Text className="text-[11px] font-bold text-sky-700 dark:text-sky-300">
                          {quiz.schoolSubject.name}
                        </Text>
                      </View>
                      <StatusBadge
                        label={attempted ? 'Submitted' : 'Open'}
                        tone={attempted ? 'success' : 'warning'}
                      />
                    </View>
                    <Text className="text-sm font-bold text-navy dark:text-slate-100">
                      {quiz.title}
                    </Text>
                    {quiz.instructions ? (
                      <Text
                        numberOfLines={2}
                        className="text-xs leading-5 text-navy-muted dark:text-slate-400"
                      >
                        {quiz.instructions}
                      </Text>
                    ) : null}
                    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                      <View className="flex-row items-center gap-1">
                        <ListChecks size={12} color={PORTAL_COLORS.navyMuted} />
                        <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                          {quiz.questions.length} {t('questions')}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1">
                        <Clock size={12} color={PORTAL_COLORS.navyMuted} />
                        <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                          {quiz.durationMinutes} {t('min')}
                        </Text>
                      </View>
                      <View className="flex-row items-center gap-1">
                        <Award size={12} color={PORTAL_COLORS.navyMuted} />
                        <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                          {totalMarks} {t('marks')}
                        </Text>
                      </View>
                    </View>
                    {attempted && attempt ? (
                      <View className="gap-1.5 rounded-2xl bg-emerald-500/10 p-3">
                        <View className="flex-row items-center justify-between">
                          <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            {t('Score')}: {Number(attempt.scoreObtained)}/
                            {Number(attempt.maxScore)}
                          </Text>
                          <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            {quizPct}%
                          </Text>
                        </View>
                        <ProgressBar
                          label="Result"
                          valueText={`${quizPct}%`}
                          percent={quizPct}
                          barClassName="bg-emerald-500"
                        />
                      </View>
                    ) : null}
                    <View className="flex-row items-center justify-end gap-0.5">
                      <Text className="text-xs font-semibold text-primary">
                        {attempted ? t('View Result') : t('Start Quiz')}
                      </Text>
                      <ChevronRight size={14} color={PORTAL_COLORS.primary} />
                    </View>
                  </AppCard>
                </Pressable>
              );
            })}
          </>
        ) : (
          <EmptyState emptyText="No quizzes published for your class yet." />
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
