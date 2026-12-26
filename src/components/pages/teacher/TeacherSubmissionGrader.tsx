import React, { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  RefreshControl,
  View,
} from 'react-native';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { KeyboardAwareFlatList, KeyboardAwareView } from '@/components/ui/keyboard';
import { CheckCircle2, ExternalLink } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatShortDate } from '@/lib/formatters';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import type { TeacherHomeworkItem, TeacherHomeworkSubmission } from '@/types/portal';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';

interface TeacherSubmissionGraderProps {
  assignment: TeacherHomeworkItem;
  onBack: () => void;
}

function TeacherSubmissionGraderComponent({
  assignment,
  onBack,
}: TeacherSubmissionGraderProps) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);
  const locale = getAppLocale();

  const [marksMap, setMarksMap] = useState<Record<string, string>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, string>>({});
  const [gradingId, setGradingId] = useState<string | null>(null);

  const submissionsQuery = useAppData<TeacherHomeworkSubmission, 'array'>({
    key: ['teacher-homework-submissions', assignment.id],
    api: apiEndpoint.staffOps.homeworkSubmissions(assignment.id),
    responseType: 'array',
  });

  const handleGrade = useCallback(
    async (sub: TeacherHomeworkSubmission) => {
      const rawMark =
        marksMap[sub.id] ?? (sub.marksAwarded != null ? String(sub.marksAwarded) : '');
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
    },
    [feedbackMap, marksMap, showToast, submissionsQuery, t],
  );

  const submissions = submissionsQuery.data ?? [];

  const renderSubmission = useCallback(
    ({ item: sub }: { item: TeacherHomeworkSubmission }) => {
      const markVal =
        marksMap[sub.id] ?? (sub.marksAwarded != null ? String(sub.marksAwarded) : '');
      const fbVal = feedbackMap[sub.id] ?? sub.feedback ?? '';
      return (
        <AppCard className="gap-2.5">
          <View className="flex-row items-center justify-between gap-2">
            <View className="flex-1">
              <Text className="text-sm font-bold text-navy dark:text-slate-100">
                {sub.student.firstName} {sub.student.lastName}
              </Text>
              <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                ID: {sub.student.admissionNumber} · {formatShortDate(sub.submittedAt, locale) ?? ''}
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
              accessibilityRole="link"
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
              placeholder={assignment.maxMarks ? `/${assignment.maxMarks}` : t('Marks')}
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
            accessibilityRole="button"
            className="min-h-11 flex-row items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5 active:opacity-85"
          >
            {gradingId === sub.id ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <>
                <CheckCircle2 size={14} color="#ffffff" />
                <Text className="text-xs font-bold text-white">{t('Save Grade')}</Text>
              </>
            )}
          </Pressable>
        </AppCard>
      );
    },
    [assignment.maxMarks, feedbackMap, gradingId, handleGrade, locale, marksMap, t],
  );

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={assignment.title}
        subtitle={`${assignment.schoolSubject?.name ?? ''} · ${t('Submissions')}`}
        onBackPress={onBack}
      />
      {submissionsQuery.isLoading ? (
        <View className="flex-1 px-5 pt-4">
          <EmptyState loading />
        </View>
      ) : submissionsQuery.isError ? (
        <View className="flex-1 px-5 pt-4">
          <EmptyState
            error={submissionsQuery.error?.message ?? t('Could not load submissions.')}
            onRetry={() => void submissionsQuery.refetch()}
          />
        </View>
      ) : (
        <KeyboardAwareFlatList
          data={submissions}
          keyExtractor={(item) => item.id}
          renderItem={renderSubmission}
          className="flex-1"
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 12 }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          ListEmptyComponent={
            <EmptyState emptyText="No student submissions received yet." />
          }
          refreshControl={
            <RefreshControl
              refreshing={submissionsQuery.isFetching && !submissionsQuery.isLoading}
              onRefresh={() => void submissionsQuery.refetch()}
              tintColor={PORTAL_COLORS.primary}
            />
          }
        />
      )}
    </KeyboardAwareView>
  );
}

export const TeacherSubmissionGrader = React.memo(TeacherSubmissionGraderComponent);
