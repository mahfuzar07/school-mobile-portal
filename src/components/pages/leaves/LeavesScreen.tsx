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
import { CalendarDays, Plus, Send, X } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePortalLeaves } from '@/hooks/use-portal-data';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatShortDate, toneForLeaveStatus } from '@/lib/formatters';
import { formatYmd, isValidYmd, shiftYmd } from '@/lib/teacher-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';

const CATEGORIES = ['SICK', 'CASUAL', 'FAMILY', 'EMERGENCY', 'OTHER'] as const;

export default function LeavesScreen() {
  const { t } = useTranslation();
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);
  const { data: leaves = [], isLoading, isFetching, error, refetch } = usePortalLeaves();

  const [formOpen, setFormOpen] = useState(false);
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('SICK');
  const [startsOn, setStartsOn] = useState(() => formatYmd(new Date()));
  const [endsOn, setEndsOn] = useState(() => formatYmd(new Date()));
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const counts = useMemo(
    () => ({
      total: leaves.length,
      approved: leaves.filter((l) => l.status === 'APPROVED').length,
      pending: leaves.filter((l) => l.status === 'PENDING').length,
    }),
    [leaves],
  );

  async function submitLeave() {
    if (!isValidYmd(startsOn) || !isValidYmd(endsOn)) {
      showToast({ message: t('Enter valid dates in YYYY-MM-DD format.'), type: 'error' });
      return;
    }
    if (endsOn < startsOn) {
      showToast({ message: t('End date cannot be before start date.'), type: 'error' });
      return;
    }
    if (reason.trim().length < 3) {
      showToast({ message: t('Please provide a reason for leave.'), type: 'error' });
      return;
    }
    setSubmitting(true);
    try {
      const qs = selectedStudentId
        ? `?studentId=${encodeURIComponent(selectedStudentId)}`
        : '';
      await apiRequest(`${apiEndpoint.portal.leaves}${qs}`, {
        method: 'POST',
        body: JSON.stringify({ category, startsOn, endsOn, reason: reason.trim() }),
      });
      showToast({ message: t('Leave request submitted.'), type: 'success' });
      setReason('');
      setFormOpen(false);
      await refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Unable to submit leave request.'),
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Leave Requests"
        onBackPress={() => goBack(userType)}
      />

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 14 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <Pressable
          onPress={() => setFormOpen(true)}
          accessibilityRole="button"
          className="flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3 active:opacity-85"
        >
          <Plus size={16} color="#ffffff" />
          <Text className="text-xs font-bold text-white">{t('Apply for Leave')}</Text>
        </Pressable>

        <View className="flex-row gap-2">
          <MetricTile compact label="Total" value={String(counts.total)} />
          <MetricTile compact label="Approved" value={String(counts.approved)} tone="success" />
          <MetricTile compact label="Pending" value={String(counts.pending)} tone="warning" />
        </View>

        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        ) : leaves.length ? (
          leaves.map((item) => (
            <AppCard key={item.id} className="gap-2">
              <View className="flex-row items-center justify-between gap-2">
                <View className="flex-row items-center gap-1.5">
                  <CalendarDays size={14} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {formatShortDate(item.startsOn, getAppLocale())} – {formatShortDate(item.endsOn, getAppLocale())}
                  </Text>
                </View>
                <StatusBadge label={item.status} tone={toneForLeaveStatus(item.status)} />
              </View>
              <Text className="text-[11px] font-semibold text-primary">
                {t(item.category)} · {item.totalDays} {t(item.totalDays === 1 ? 'day' : 'days')}
              </Text>
              <Text className="text-xs leading-5 text-navy-muted dark:text-slate-300">
                {item.reason}
              </Text>
              {item.reviewNote ? (
                <View className="rounded-xl bg-canvas p-2.5 dark:bg-white/5">
                  <Text className="text-[11px] text-navy-muted dark:text-slate-300">
                    {t('School note')}: {item.reviewNote}
                  </Text>
                </View>
              ) : null}
            </AppCard>
          ))
        ) : (
          <EmptyState emptyText="No leave requests submitted yet." />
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
              <View className="gap-1.5">
                <Text className="text-[11px] font-semibold text-navy-muted dark:text-slate-400">
                  {t('Category')}
                </Text>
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
              </View>

              <View className="flex-row gap-2">
                <View className="flex-1 gap-1">
                  <Text className="text-[11px] font-semibold text-navy-muted dark:text-slate-400">
                    {t('From date')}
                  </Text>
                  <TextInput
                    value={startsOn}
                    onChangeText={setStartsOn}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                  />
                </View>
                <View className="flex-1 gap-1">
                  <Text className="text-[11px] font-semibold text-navy-muted dark:text-slate-400">
                    {t('To date')}
                  </Text>
                  <TextInput
                    value={endsOn}
                    onChangeText={setEndsOn}
                    placeholder="YYYY-MM-DD"
                    placeholderTextColor="#94a3b8"
                    className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                  />
                </View>
              </View>

              <View className="flex-row gap-2">
                {[
                  { label: 'Today', start: formatYmd(new Date()), end: formatYmd(new Date()) },
                  {
                    label: 'Tomorrow',
                    start: shiftYmd(formatYmd(new Date()), 1),
                    end: shiftYmd(formatYmd(new Date()), 1),
                  },
                  {
                    label: '3 days',
                    start: formatYmd(new Date()),
                    end: shiftYmd(formatYmd(new Date()), 2),
                  },
                ].map((preset) => (
                  <Pressable
                    key={preset.label}
                    onPress={() => {
                      setStartsOn(preset.start);
                      setEndsOn(preset.end);
                    }}
                    className="rounded-lg bg-primary-soft px-2.5 py-1.5 dark:bg-white/10"
                  >
                    <Text className="text-[10.5px] font-semibold text-primary">
                      {t(preset.label)}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <View className="gap-1">
                <Text className="text-[11px] font-semibold text-navy-muted dark:text-slate-400">
                  {t('Reason')}
                </Text>
                <TextInput
                  value={reason}
                  onChangeText={setReason}
                  placeholder={t('Briefly explain the reason for leave...')}
                  placeholderTextColor="#94a3b8"
                  multiline
                  textAlignVertical="top"
                  className="min-h-[88px] rounded-2xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                />
              </View>

              <Pressable
                disabled={submitting}
                onPress={() => void submitLeave()}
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
