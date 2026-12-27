import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { CalendarDays, Check, Plus, Send, X } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/tabs';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatShortDate, toneForLeaveStatus } from '@/lib/formatters';
import { formatYmd, isValidYmd } from '@/lib/teacher-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import type { TeacherLeaveItem } from '@/types/portal';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';

const CATEGORIES = ['SICK', 'CASUAL', 'FAMILY', 'EMERGENCY', 'OTHER'] as const;

export default function TeacherLeavesScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const showToast = useLayoutStore((s) => s.showToast);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const [tab, setTab] = useState<'student' | 'mine'>('student');
  const [formOpen, setFormOpen] = useState(false);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('SICK');
  const [startsOn, setStartsOn] = useState(() => formatYmd(new Date()));
  const [endsOn, setEndsOn] = useState(() => formatYmd(new Date()));
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [reviewingId, setReviewingId] = useState<string | null>(null);

  const canApprove =
    user?.permissions?.includes('*') || user?.permissions?.includes('attendance:approve');

  const studentLeavesQuery = useAppData<TeacherLeaveItem, 'array'>({
    key: ['teacher-student-leaves'],
    api: apiEndpoint.staffOps.leaves,
    queryParams: { subjectType: 'STUDENT' },
    responseType: 'array',
  });

  const myLeavesQuery = useAppData<TeacherLeaveItem, 'array'>({
    key: ['teacher-my-leaves', user?.id],
    api: apiEndpoint.staffOps.leaves,
    queryParams: { subjectType: 'STAFF' },
    responseType: 'array',
  });

  const myLeaves = useMemo(
    () => (myLeavesQuery.data ?? []).filter((item) => item.employeeId === user?.id),
    [myLeavesQuery.data, user?.id],
  );

  async function submitMyLeave() {
    if (!user?.id) return;
    if (!isValidYmd(startsOn) || !isValidYmd(endsOn) || endsOn < startsOn) {
      showToast({ message: t('Enter a valid date range (YYYY-MM-DD).'), type: 'error' });
      return;
    }
    if (reason.trim().length < 3) {
      showToast({ message: t('Please provide a reason for leave.'), type: 'error' });
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest(apiEndpoint.staffOps.leaves, {
        method: 'POST',
        body: JSON.stringify({
          subjectType: 'STAFF',
          employeeId: user.id,
          category,
          startsOn,
          endsOn,
          reason: reason.trim(),
        }),
      });
      showToast({ message: t('Leave request submitted.'), type: 'success' });
      setReason('');
      setFormOpen(false);
      await myLeavesQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Unable to submit leave request.'),
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function reviewLeave(id: string, status: 'APPROVED' | 'REJECTED') {
    const reviewNote = (noteMap[id] ?? '').trim();
    if (status === 'REJECTED' && !reviewNote) {
      showToast({ message: t('Add a review note before rejecting.'), type: 'error' });
      return;
    }
    setReviewingId(id);
    try {
      await apiRequest(apiEndpoint.staffOps.reviewLeave(id), {
        method: 'POST',
        body: JSON.stringify({ status, ...(reviewNote ? { reviewNote } : {}) }),
      });
      showToast({
        message: status === 'APPROVED' ? t('Leave approved.') : t('Leave rejected.'),
        type: 'success',
      });
      await studentLeavesQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Unable to review leave.'),
        type: 'error',
      });
    } finally {
      setReviewingId(null);
    }
  }

  const activeQuery = tab === 'student' ? studentLeavesQuery : myLeavesQuery;

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Leave Requests"
        onBackPress={() => goBack(user?.type)}
      />

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={activeQuery.isFetching && !activeQuery.isLoading}
            onRefresh={() => void activeQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <Tabs
          items={[
            { value: 'student', label: 'Student Leaves' },
            { value: 'mine', label: 'My Leaves' },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel="Leave sections"
        />

        {tab === 'student' ? (
          studentLeavesQuery.isLoading ? (
            <EmptyState loading />
          ) : studentLeavesQuery.isError ? (
            <EmptyState
              error={studentLeavesQuery.error?.message ?? t('Could not load student leaves.')}
              onRetry={() => void studentLeavesQuery.refetch()}
            />
          ) : (studentLeavesQuery.data ?? []).length ? (
            (studentLeavesQuery.data ?? []).map((item) => (
              <AppCard key={item.id} className="gap-2.5">
                <View className="flex-row items-start justify-between gap-2">
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-navy dark:text-slate-100">
                      {item.student
                        ? `${item.student.firstName} ${item.student.lastName}`
                        : t('Student')}
                    </Text>
                    <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                      {item.student ? `ID: ${item.student.admissionNumber} · ` : ''}
                      {t(item.category)} · {item.totalDays} {t(item.totalDays === 1 ? 'day' : 'days')}
                    </Text>
                  </View>
                  <StatusBadge label={item.status} tone={toneForLeaveStatus(item.status)} />
                </View>
                <View className="flex-row items-center gap-1.5">
                  <CalendarDays size={13} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-semibold text-navy dark:text-slate-200">
                    {formatShortDate(item.startsOn, getAppLocale())} – {formatShortDate(item.endsOn, getAppLocale())}
                  </Text>
                </View>
                <Text className="text-xs leading-5 text-navy-muted dark:text-slate-300">
                  {item.reason}
                </Text>
                {item.reviewNote ? (
                  <Text className="rounded-xl bg-canvas p-2.5 text-[11px] text-navy-muted dark:bg-white/5 dark:text-slate-300">
                    {t('Note')}: {item.reviewNote}
                  </Text>
                ) : null}
                {item.status === 'PENDING' && canApprove ? (
                  <View className="gap-2 border-t border-canvas-border pt-2 dark:border-white/10">
                    <TextInput
                      value={noteMap[item.id] ?? ''}
                      onChangeText={(txt) => setNoteMap((p) => ({ ...p, [item.id]: txt }))}
                      placeholder={t('Review note (required for rejection)')}
                      placeholderTextColor="#94a3b8"
                      className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                    />
                    <View className="flex-row gap-2">
                      <Pressable
                        disabled={reviewingId === item.id}
                        onPress={() => void reviewLeave(item.id, 'APPROVED')}
                        className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5"
                      >
                        <Check size={14} color="#ffffff" />
                        <Text className="text-xs font-bold text-white">{t('Approve')}</Text>
                      </Pressable>
                      <Pressable
                        disabled={reviewingId === item.id}
                        onPress={() => void reviewLeave(item.id, 'REJECTED')}
                        className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2.5"
                      >
                        <X size={14} color="#ffffff" />
                        <Text className="text-xs font-bold text-white">{t('Reject')}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : null}
              </AppCard>
            ))
          ) : (
            <EmptyState emptyText="No student leave requests found." />
          )
        ) : (
          <>
            <Pressable
              onPress={() => setFormOpen(true)}
              accessibilityRole="button"
              className="flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3 active:opacity-85"
            >
              <Plus size={16} color="#ffffff" />
              <Text className="text-xs font-bold text-white">{t('Apply for Leave')}</Text>
            </Pressable>

            {myLeavesQuery.isLoading ? (
              <EmptyState loading />
            ) : myLeaves.length ? (
              myLeaves.map((item) => (
                <AppCard key={item.id} className="gap-2">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-xs font-bold text-navy dark:text-slate-100">
                      {formatShortDate(item.startsOn, getAppLocale())} – {formatShortDate(item.endsOn, getAppLocale())}
                    </Text>
                    <StatusBadge label={item.status} tone={toneForLeaveStatus(item.status)} />
                  </View>
                  <Text className="text-[11px] font-semibold text-primary">
                    {t(item.category)} · {item.totalDays} {t(item.totalDays === 1 ? 'day' : 'days')}
                  </Text>
                  <Text className="text-xs text-navy-muted dark:text-slate-300">
                    {item.reason}
                  </Text>
                </AppCard>
              ))
            ) : (
              <EmptyState emptyText="You have not submitted any leave requests." />
            )}
          </>
        )}
      </KeyboardAwareScrollView>

      <Modal
        visible={formOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          if (!submitting) setFormOpen(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end bg-black/50"
        >
          <Pressable
            className="flex-1"
            onPress={() => !submitting && setFormOpen(false)}
          />
          <View className="max-h-[88%] rounded-t-3xl border-t border-canvas-border bg-white pb-6 dark:border-white/10 dark:bg-navy-card">
            <View className="flex-row items-center justify-between border-b border-canvas-border px-5 py-4 dark:border-white/10">
              <Text className="text-base font-bold text-navy dark:text-slate-100">
                {t('Apply for Leave')}
              </Text>
              <Pressable
                disabled={submitting}
                onPress={() => setFormOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={t('Close Form')}
                className="h-9 w-9 items-center justify-center rounded-full bg-canvas active:opacity-80 dark:bg-white/10"
              >
                <X size={18} color={PORTAL_COLORS.navyMuted} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={{ padding: 20, gap: 14 }}
              keyboardShouldPersistTaps="handled"
            >
              <View className="flex-row flex-wrap gap-1.5">
                {CATEGORIES.map((cat) => {
                  const active = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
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
                        {t(cat)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              <View className="flex-row gap-2">
                <TextInput
                  value={startsOn}
                  onChangeText={setStartsOn}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94a3b8"
                  className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                />
                <TextInput
                  value={endsOn}
                  onChangeText={setEndsOn}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor="#94a3b8"
                  className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                />
              </View>
              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder={t('Reason for leave...')}
                placeholderTextColor="#94a3b8"
                multiline
                textAlignVertical="top"
                className="min-h-[88px] rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <Pressable
                disabled={submitting}
                onPress={() => void submitMyLeave()}
                className="flex-row items-center justify-center gap-1.5 rounded-2xl bg-primary py-3.5 active:opacity-85"
              >
                {submitting ? (
                  <ActivityIndicator color="#ffffff" />
                ) : (
                  <>
                    <Send size={14} color="#ffffff" />
                    <Text className="text-xs font-bold text-white">
                      {t('Submit Leave Request')}
                    </Text>
                  </>
                )}
              </Pressable>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </KeyboardAwareView>
  );
}
