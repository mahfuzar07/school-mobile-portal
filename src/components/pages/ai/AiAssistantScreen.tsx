import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { Send, Sparkles, TrendingUp } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/tabs';
import { getAppLocale } from '@/i18n';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  AiProgressInsightResponse,
  AiTutorResponse,
  TeacherAiAssistantResponse,
} from '@/types/portal';

export default function AiAssistantScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);
  const isStaff = user?.type === 'TEACHER' || user?.type === 'ADMIN';
  const lang = getAppLocale().startsWith('bn') ? 'bn' : 'en';

  const [studentTab, setStudentTab] = useState<'tutor' | 'insight'>('tutor');
  const [teacherMode, setTeacherMode] = useState<'QUIZ' | 'LESSON_PLAN'>('QUIZ');
  const [subject, setSubject] = useState('');
  const [className, setClassName] = useState('');
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);

  const [tutorAnswer, setTutorAnswer] = useState<AiTutorResponse | null>(null);
  const [insight, setInsight] = useState<AiProgressInsightResponse | null>(null);
  const [teacherOutput, setTeacherOutput] =
    useState<TeacherAiAssistantResponse | null>(null);

  async function askTutor() {
    if (question.trim().length < 3) {
      showToast({ message: t('Ask a question first.'), type: 'error' });
      return;
    }
    setBusy(true);
    try {
      const qs = selectedStudentId
        ? `?studentId=${encodeURIComponent(selectedStudentId)}`
        : '';
      const res = await apiRequest<AiTutorResponse>(
        `${apiEndpoint.portal.aiTutor}${qs}`,
        {
          method: 'POST',
          body: JSON.stringify({
            question: question.trim(),
            subject: subject.trim() || undefined,
            language: lang,
          }),
        },
      );
      setTutorAnswer(res);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('AI request failed.'),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  }

  async function loadInsight() {
    setBusy(true);
    try {
      const qs = selectedStudentId
        ? `?studentId=${encodeURIComponent(selectedStudentId)}`
        : '';
      const res = await apiRequest<AiProgressInsightResponse>(
        `${apiEndpoint.portal.aiProgressInsight}${qs}`,
        {
          method: 'POST',
          body: JSON.stringify({ language: lang }),
        },
      );
      setInsight(res);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not generate insight.'),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  }

  async function runTeacher() {
    if (!subject.trim() || !className.trim() || !question.trim()) {
      showToast({
        message: t('Enter class, subject, and topic first.'),
        type: 'error',
      });
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest<TeacherAiAssistantResponse>(
        apiEndpoint.staffOps.teacherAiAssistant,
        {
          method: 'POST',
          body: JSON.stringify({
            mode: teacherMode,
            subjectName: subject.trim(),
            className: className.trim(),
            topic: question.trim(),
            language: lang,
          }),
        },
      );
      setTeacherOutput(res);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('AI request failed.'),
        type: 'error',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={isStaff ? 'AI Teaching Assistant' : 'AI Study Assistant'}
        subtitle={
          isStaff
            ? 'Draft quizzes & lesson plans in seconds'
            : 'Study tutor & personalized progress insights'
        }
        onBackPress={() => goBack(user?.type)}
      />

      <View className="px-5 pt-3">
        {isStaff ? (
          <Tabs
            items={[
              { value: 'QUIZ', label: 'MCQ Quiz Generator' },
              { value: 'LESSON_PLAN', label: 'Lesson Plan Draft' },
            ]}
            value={teacherMode}
            onChange={(m) => {
              setTeacherMode(m);
              setTeacherOutput(null);
            }}
          />
        ) : (
          <Tabs
            items={[
              { value: 'tutor', label: 'Study Tutor' },
              { value: 'insight', label: 'Progress Insight' },
            ]}
            value={studentTab}
            onChange={setStudentTab}
          />
        )}
      </View>

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 32, gap: 14 }}
        keyboardShouldPersistTaps="handled"
      >
        {isStaff ? (
          <>
            <AppCard className="gap-3">
              <View className="flex-row gap-2">
                <TextInput
                  value={className}
                  onChangeText={setClassName}
                  placeholder={t('Class (e.g. Class 9)')}
                  className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                />
                <TextInput
                  value={subject}
                  onChangeText={setSubject}
                  placeholder={t('Subject')}
                  className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                />
              </View>
              <TextInput
                value={question}
                onChangeText={setQuestion}
                placeholder={t('Chapter or topic name')}
                className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <Pressable
                disabled={busy}
                onPress={() => void runTeacher()}
                className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
              >
                {busy ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Sparkles size={15} color="#ffffff" />
                    <Text className="text-xs font-bold text-white">
                      {t(teacherMode === 'QUIZ' ? 'Generate MCQs' : 'Draft Lesson Plan')}
                    </Text>
                  </>
                )}
              </Pressable>
            </AppCard>
            {teacherOutput ? (
              <AppCard className="gap-2">
                <StatusBadge
                  label={teacherOutput.configured ? 'AI Generated' : 'Setup Needed'}
                  tone={teacherOutput.configured ? 'success' : 'warning'}
                />
                <Text selectable className="text-xs leading-5 text-navy dark:text-slate-100">
                  {teacherOutput.content}
                </Text>
              </AppCard>
            ) : null}
          </>
        ) : studentTab === 'tutor' ? (
          <>
            <AppCard className="gap-3">
              <TextInput
                value={subject}
                onChangeText={setSubject}
                placeholder={t('Subject (optional, e.g. Mathematics)')}
                className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <TextInput
                value={question}
                onChangeText={setQuestion}
                placeholder={t('Ask anything from your syllabus...')}
                multiline
                className="min-h-24 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <Pressable
                disabled={busy}
                onPress={() => void askTutor()}
                className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
              >
                {busy ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Send size={14} color="#ffffff" />
                    <Text className="text-xs font-bold text-white">{t('Ask AI Tutor')}</Text>
                  </>
                )}
              </Pressable>
            </AppCard>
            {tutorAnswer ? (
              <AppCard className="gap-2">
                <StatusBadge
                  label={tutorAnswer.configured ? 'AI Tutor' : 'Setup Needed'}
                  tone={tutorAnswer.configured ? 'success' : 'warning'}
                />
                <Text selectable className="text-xs leading-5 text-navy dark:text-slate-100">
                  {tutorAnswer.answer}
                </Text>
              </AppCard>
            ) : null}
          </>
        ) : (
          <>
            <AppCard className="items-center gap-3 py-5">
              <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft dark:bg-white/10">
                <TrendingUp size={22} color={PORTAL_COLORS.primary} />
              </View>
              <Text className="text-center text-sm font-bold text-navy dark:text-slate-100">
                {t('Generate Progress Insight')}
              </Text>
              <Text className="text-center text-xs text-navy-muted dark:text-slate-400">
                {t('Analyze attendance, GPA, strong subjects & areas to improve.')}
              </Text>
              <Pressable
                disabled={busy}
                onPress={() => void loadInsight()}
                className="mt-1 flex-row items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 active:opacity-85"
              >
                {busy ? (
                  <ActivityIndicator color="#ffffff" size="small" />
                ) : (
                  <>
                    <Sparkles size={14} color="#ffffff" />
                    <Text className="text-xs font-bold text-white">{t('Analyze Now')}</Text>
                  </>
                )}
              </Pressable>
            </AppCard>
            {insight ? (
              <AppCard className="gap-3">
                <View className="flex-row items-center justify-between">
                  <Text className="text-xs font-bold uppercase tracking-wider text-navy dark:text-slate-100">
                    {t('Summary')}
                  </Text>
                  <StatusBadge
                    label={insight.aiEnhanced ? 'AI Enhanced' : 'Live Metrics'}
                    tone={insight.aiEnhanced ? 'success' : 'info'}
                  />
                </View>
                <Text selectable className="text-xs leading-5 text-navy dark:text-slate-100">
                  {insight.summary}
                </Text>
                {insight.metrics.strongSubjects.length ? (
                  <View className="flex-row flex-wrap gap-1.5">
                    {insight.metrics.strongSubjects.map((s) => (
                      <StatusBadge key={s.name} label={`${s.name} ${s.avgPct}%`} tone="success" />
                    ))}
                  </View>
                ) : null}
                {insight.metrics.needsFocusSubjects.length ? (
                  <View className="flex-row flex-wrap gap-1.5">
                    {insight.metrics.needsFocusSubjects.map((s) => (
                      <StatusBadge key={s.name} label={`${s.name} ${s.avgPct}%`} tone="danger" />
                    ))}
                  </View>
                ) : null}
              </AppCard>
            ) : null}
          </>
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
