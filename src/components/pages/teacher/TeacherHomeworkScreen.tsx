import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  ExternalLink,
  Plus,
  Send,
  X,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  deriveTeacherSubjectOptions,
  formatYmd,
  isValidYmd,
  shiftYmd,
} from '@/lib/teacher-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import type {
  TeacherHomeworkItem,
  TeacherHomeworkSubmission,
  TeacherTimetableSlot,
} from '@/types/portal';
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
  const showToast = useLayoutStore((s) => s.showToast);
  const teacherProfileId = user?.teacherProfile?.id;

  const [formOpen, setFormOpen] = useState(false);
  const [selectedAssignment, setSelectedAssignment] = useState<TeacherHomeworkItem | null>(null);
  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(() => shiftYmd(formatYmd(new Date()), 2));
  const [maxMarks, setMaxMarks] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [creating, setCreating] = useState(false);

  const [marksMap, setMarksMap] = useState<Record<string, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [gradingId, setGradingId] = useState<string | null>(null);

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
  const selectedOption =
    subjectOptions.find((opt) => opt.key === selectedSubjectKey) ??
    subjectOptions[0] ??
    null;

  const homeworkQuery = useAppData<TeacherHomeworkItem, 'array'>({
    key: ['teacher-homework-list', activeSession?.id],
    api: apiEndpoint.staffOps.homework,
    queryParams: activeSession ? { academicSessionId: activeSession.id } : undefined,
    responseType: 'array',
    enabled: Boolean(activeSession),
  });

  const submissionsQuery = useAppData<TeacherHomeworkSubmission, 'array'>({
    key: ['teacher-homework-submissions', selectedAssignment?.id],
    api: selectedAssignment
      ? apiEndpoint.staffOps.homeworkSubmissions(selectedAssignment.id)
      : apiEndpoint.staffOps.homework,
    responseType: 'array',
    enabled: Boolean(selectedAssignment),
  });

  async function handleCreate() {
    if (!activeSession || !selectedOption) {
      showToast({ message: t('Select an assigned class & subject first.'), type: 'error' });
      return;
    }
    if (!title.trim() || !instructions.trim()) {
      showToast({ message: t('Title and instructions are required.'), type: 'error' });
      return;
    }
    if (!isValidYmd(dueDate)) {
      showToast({ message: t('Enter due date in YYYY-MM-DD format.'), type: 'error' });
      return;
    }
    const parsedMax = maxMarks.trim() ? Number(maxMarks.trim()) : undefined;
    if (parsedMax !== undefined && (!Number.isInteger(parsedMax) || parsedMax < 1)) {
      showToast({ message: t('Max marks must be a positive whole number.'), type: 'error' });
      return;
    }
    setCreating(true);
    try {
      await apiRequest(apiEndpoint.staffOps.homework, {
        method: 'POST',
        body: JSON.stringify({
          academicSessionId: selectedOption.academicSessionId ?? activeSession.id,
          schoolClassId: selectedOption.schoolClassId,
          classSectionId: selectedOption.classSectionId,
          schoolSubjectId: selectedOption.schoolSubjectId,
          teacherId: teacherProfileId,
          title: title.trim(),
          instructions: instructions.trim(),
          dueDate,
          ...(parsedMax ? { maxMarks: parsedMax } : {}),
          ...(attachmentUrl.trim() ? { attachmentUrl: attachmentUrl.trim() } : {}),
        }),
      });
      showToast({ message: t('Homework assigned successfully.'), type: 'success' });
      setTitle('');
      setInstructions('');
      setMaxMarks('');
      setAttachmentUrl('');
      setFormOpen(false);
      await homeworkQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not create homework.'),
        type: 'error',
      });
    } finally {
      setCreating(false);
    }
  }

  async function handleGrade(sub: TeacherHomeworkSubmission) {
    const rawMark = marksMap[sub.id] ?? (sub.marksAwarded != null ? String(sub.marksAwarded) : '');
    const feedback = feedbackMap[sub.id] ?? sub.feedback ?? '';
    const parsedMark = rawMark.trim() ? Number(rawMark.trim()) : undefined;
    if (parsedMark !== undefined && (!Number.isFinite(parsedMark) || parsedMark < 0)) {
      showToast({ message: t('Enter a valid mark value.'), type: 'error' });
      return;
    }
    setGradingId(sub.id);
    try {
      await apiRequest(apiEndpoint.staffOps.gradeSubmission(sub.id), {
        method: 'PATCH',
        body: JSON.stringify({
          ...(parsedMark !== undefined ? { marksAwarded: Math.round(parsedMark) } : {}),
          ...(feedback.trim() ? { feedback: feedback.trim() } : {}),
        }),
      });
      showToast({ message: t('Submission graded.'), type: 'success' });
      await submissionsQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not grade submission.'),
        type: 'error',
      });
    } finally {
      setGradingId(null);
    }
  }

  if (selectedAssignment) {
    const submissions = submissionsQuery.data ?? [];
    return (
      <View className="flex-1 bg-canvas dark:bg-navy-dark">
        <ScreenHeader
          title={selectedAssignment.title}
          subtitle={`${selectedAssignment.schoolSubject?.name ?? ''} · ${t('Submissions')}`}
          onBackPress={() => setSelectedAssignment(null)}
        />
        <ScrollView
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 28, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={submissionsQuery.isFetching && !submissionsQuery.isLoading}
              onRefresh={() => void submissionsQuery.refetch()}
              tintColor={PORTAL_COLORS.primary}
            />
          }
        >
          {submissionsQuery.isLoading ? (
            <EmptyState loading />
          ) : submissionsQuery.isError ? (
            <EmptyState
              error={submissionsQuery.error?.message ?? t('Could not load submissions.')}
              onRetry={() => void submissionsQuery.refetch()}
            />
          ) : submissions.length ? (
            submissions.map((sub) => {
              const markVal =
                marksMap[sub.id] ?? (sub.marksAwarded != null ? String(sub.marksAwarded) : '');
              const fbVal = feedbackMap[sub.id] ?? sub.feedback ?? '';
              return (
                <AppCard key={sub.id} className="gap-2.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-navy dark:text-slate-100">
                        {sub.student.firstName} {sub.student.lastName}
                      </Text>
                      <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                        ID: {sub.student.admissionNumber} ·{' '}
                        {new Date(sub.submittedAt).toLocaleDateString(getAppLocale(), {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </Text>
                    </View>
                    <StatusBadge
                      label={sub.marksAwarded != null ? `Graded: ${sub.marksAwarded}` : 'Submitted'}
                      tone={sub.marksAwarded != null ? 'success' : 'warning'}
                    />
                  </View>
                  {sub.submissionText ? (
                    <Text className="rounded-xl bg-canvas p-3 text-xs leading-5 text-navy dark:bg-white/5 dark:text-slate-200">
                      {sub.submissionText}
                    </Text>
                  ) : null}
                  {sub.attachmentUrl ? (
                    <Pressable
                      onPress={() => {
                        if (sub.attachmentUrl) void Linking.openURL(sub.attachmentUrl);
                      }}
                      className="flex-row items-center gap-1.5 self-start rounded-xl bg-primary-soft px-2.5 py-1.5 dark:bg-white/5"
                    >
                      <ExternalLink size={12} color={PORTAL_COLORS.primary} />
                      <Text className="text-[11px] font-semibold text-primary">
                        {t('Open attachment')}
                      </Text>
                    </Pressable>
                  ) : null}
                  <View className="flex-row gap-2 pt-1">
                    <TextInput
                      value={markVal}
                      onChangeText={(txt) => setMarksMap((p) => ({ ...p, [sub.id]: txt }))}
                      keyboardType="numeric"
                      placeholder={
                        selectedAssignment.maxMarks
                          ? `/${selectedAssignment.maxMarks}`
                          : t('Marks')
                      }
                      placeholderTextColor="#94a3b8"
                      className="w-24 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                    />
                    <TextInput
                      value={fbVal}
                      onChangeText={(txt) => setFeedbackMap((p) => ({ ...p, [sub.id]: txt }))}
                      placeholder={t('Feedback note...')}
                      placeholderTextColor="#94a3b8"
                      className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                    />
                  </View>
                  <Pressable
                    disabled={gradingId === sub.id}
                    onPress={() => void handleGrade(sub)}
                    className="flex-row items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 active:opacity-85"
                  >
                    {gradingId === sub.id ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <>
                        <CheckCircle2 size={14} color="#ffffff" />
                        <Text className="text-xs font-bold text-white">
                          {t('Save Grade')}
                        </Text>
                      </>
                    )}
                  </Pressable>
                </AppCard>
              );
            })
          ) : (
            <EmptyState emptyText="No student submissions received yet." />
          )}
        </ScrollView>
      </View>
    );
  }

  const homeworkList = homeworkQuery.data ?? [];

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Homework & Grading"
        subtitle="Create assignments & review submissions"
        rightSlot={
          <Pressable
            onPress={() => setFormOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityLabel={t(formOpen ? 'Close homework form' : 'Create homework')}
            className="h-10 w-10 items-center justify-center rounded-full bg-primary"
          >
            {formOpen ? <X size={18} color="#ffffff" /> : <Plus size={18} color="#ffffff" />}
          </Pressable>
        }
      />
      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={homeworkQuery.isFetching && !homeworkQuery.isLoading}
            onRefresh={() => void homeworkQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {formOpen ? (
          <AppCard className="gap-3">
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {t('Assign New Homework')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-1.5">
                {subjectOptions.map((opt) => {
                  const active = opt.key === selectedOption?.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setSelectedSubjectKey(opt.key)}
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
            {!subjectOptions.length ? (
              <Text className="text-[11px] text-rose-600 dark:text-rose-400">
                {t('No class/subject assignments found in your timetable.')}
              </Text>
            ) : null}
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={t('Homework title')}
              placeholderTextColor="#94a3b8"
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <TextInput
              value={instructions}
              onChangeText={setInstructions}
              placeholder={t('Instructions for students...')}
              placeholderTextColor="#94a3b8"
              multiline
              textAlignVertical="top"
              className="min-h-[76px] rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <View className="flex-row gap-2">
              <TextInput
                value={dueDate}
                onChangeText={setDueDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94a3b8"
                className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <TextInput
                value={maxMarks}
                onChangeText={setMaxMarks}
                keyboardType="numeric"
                placeholder={t('Max marks (opt)')}
                placeholderTextColor="#94a3b8"
                className="w-32 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <TextInput
              value={attachmentUrl}
              onChangeText={setAttachmentUrl}
              placeholder={t('Attachment URL (optional)')}
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <Pressable
              disabled={creating || !subjectOptions.length}
              onPress={() => void handleCreate()}
              className={`flex-row items-center justify-center gap-1.5 rounded-2xl py-3 ${
                creating || !subjectOptions.length ? 'bg-primary/45' : 'bg-primary active:opacity-85'
              }`}
            >
              {creating ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <Send size={14} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">
                    {t('Publish Homework')}
                  </Text>
                </>
              )}
            </Pressable>
          </AppCard>
        ) : (
          <Pressable
            onPress={() => setFormOpen(true)}
            className="flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3 active:opacity-85"
          >
            <Plus size={16} color="#ffffff" />
            <Text className="text-xs font-bold text-white">
              {t('Assign New Homework')}
            </Text>
          </Pressable>
        )}

        {homeworkQuery.isLoading ? (
          <EmptyState loading />
        ) : homeworkQuery.isError ? (
          <EmptyState
            error={homeworkQuery.error?.message ?? t('Could not load homework list.')}
            onRetry={() => void homeworkQuery.refetch()}
          />
        ) : homeworkList.length ? (
          homeworkList.map((hw) => (
            <Pressable
              key={hw.id}
              onPress={() => setSelectedAssignment(hw)}
              accessibilityRole="button"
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
                      {t('Due')}{' '}
                      {new Date(hw.dueDate).toLocaleDateString(getAppLocale(), {
                        day: 'numeric',
                        month: 'short',
                      })}
                    </Text>
                  </View>
                </View>
                <Text className="text-sm font-bold text-navy dark:text-slate-100">
                  {hw.title}
                </Text>
                <Text numberOfLines={2} className="text-xs leading-5 text-navy-muted dark:text-slate-400">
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
          ))
        ) : (
          <EmptyState emptyText="No homework assignments created yet." />
        )}
      </ScrollView>
    </View>
  );
}
