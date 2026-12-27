import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import { CalendarDays, Check, Clock, MapPin, Plus, Trash2, X } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatShortDate } from '@/lib/formatters';
import { formatYmd } from '@/lib/teacher-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';
import type { PtmStaffSlot } from '@/types/portal';

export default function TeacherPtmScreen({ embedded = false }: { embedded?: boolean }) {
  const { t } = useTranslation();
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);

  const [formOpen, setFormOpen] = useState(false);
  const [meetingDate, setMeetingDate] = useState(formatYmd(new Date()));
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('10:20');
  const [location, setLocation] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const slotsQuery = useAppData<PtmStaffSlot, 'array'>({
    key: ['teacher-ptm-slots'],
    api: apiEndpoint.staffOps.ptmSlots,
    responseType: 'array',
  });

  async function handleCreateSlot() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(meetingDate.trim())) {
      showToast({ message: t('Use YYYY-MM-DD date format.'), type: 'error' });
      return;
    }
    if (!/^\d{2}:\d{2}$/.test(startTime.trim()) || !/^\d{2}:\d{2}$/.test(endTime.trim())) {
      showToast({ message: t('Use HH:mm time format.'), type: 'error' });
      return;
    }
    setSaving(true);
    try {
      await apiRequest(apiEndpoint.staffOps.ptmSlots, {
        method: 'POST',
        body: JSON.stringify({
          meetingDate: meetingDate.trim(),
          startTime: startTime.trim(),
          endTime: endTime.trim(),
          location: location.trim() || undefined,
          notes: notes.trim() || undefined,
        }),
      });
      setFormOpen(false);
      setLocation('');
      setNotes('');
      showToast({ message: t('PTM slot created.'), type: 'success' });
      await slotsQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not create PTM slot.'),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSlot(slotId: string) {
    setBusyId(slotId);
    try {
      await apiRequest(apiEndpoint.staffOps.ptmSlot(slotId), { method: 'DELETE' });
      showToast({ message: t('PTM slot deleted.'), type: 'success' });
      await slotsQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not delete slot.'),
        type: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateBooking(
    bookingId: string,
    status: 'COMPLETED' | 'CANCELLED',
  ) {
    setBusyId(bookingId);
    try {
      await apiRequest(apiEndpoint.staffOps.ptmBooking(bookingId), {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast({ message: t('Booking status updated.'), type: 'success' });
      await slotsQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not update booking.'),
        type: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      {!embedded ? (
        <ScreenHeader
          title="PTM Schedule"
          onBackPress={() => goBack(userType)}
        />
      ) : null}
      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={slotsQuery.isFetching && !slotsQuery.isLoading}
            onRefresh={() => void slotsQuery.refetch()}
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
              <Text className="text-xs font-bold text-white">{t('Schedule PTM')}</Text>
            </>
          )}
        </Pressable>

        {formOpen ? (
          <AppCard className="gap-3">
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {t('New PTM Slot')}
            </Text>
            <TextInput
              value={meetingDate}
              onChangeText={setMeetingDate}
              placeholder="YYYY-MM-DD"
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <View className="flex-row gap-2">
              <TextInput
                value={startTime}
                onChangeText={setStartTime}
                placeholder="10:00"
                className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
              <TextInput
                value={endTime}
                onChangeText={setEndTime}
                placeholder="10:20"
                className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <TextInput
              value={location}
              onChangeText={setLocation}
              placeholder={t('Room or meeting link (optional)')}
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <TextInput
              value={notes}
              onChangeText={setNotes}
              placeholder={t('Notes (optional)')}
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <Pressable
              disabled={saving}
              onPress={() => void handleCreateSlot()}
              className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Plus size={15} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">{t('Publish Slot')}</Text>
                </>
              )}
            </Pressable>
          </AppCard>
        ) : null}

        {slotsQuery.isLoading ? (
          <EmptyState loading />
        ) : slotsQuery.isError ? (
          <EmptyState
            error={slotsQuery.error?.message ?? t('Could not load PTM slots.')}
            onRetry={() => void slotsQuery.refetch()}
          />
        ) : (slotsQuery.data ?? []).length ? (
          (slotsQuery.data ?? []).map((slot) => {
            const activeBooking = slot.bookings.find((b) => b.status === 'CONFIRMED');
            return (
              <AppCard key={slot.id} className="gap-2.5 py-3.5">
                <View className="flex-row items-start justify-between gap-2">
                  <View className="flex-1 gap-1">
                    <View className="flex-row items-center gap-1.5">
                      <CalendarDays size={13} color={PORTAL_COLORS.primary} />
                      <Text className="text-sm font-bold text-navy dark:text-slate-100">
                        {formatShortDate(slot.meetingDate, getAppLocale())}
                      </Text>
                    </View>
                    <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                      <View className="flex-row items-center gap-1">
                        <Clock size={12} color={PORTAL_COLORS.navyMuted} />
                        <Text className="text-xs text-navy-muted dark:text-slate-400">
                          {slot.startTime} – {slot.endTime}
                        </Text>
                      </View>
                      {slot.location ? (
                        <View className="flex-row items-center gap-1">
                          <MapPin size={12} color={PORTAL_COLORS.navyMuted} />
                          <Text className="text-xs text-navy-muted dark:text-slate-400">
                            {slot.location}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                  {!activeBooking ? (
                    <Pressable
                      disabled={busyId === slot.id}
                      onPress={() => void handleDeleteSlot(slot.id)}
                      className="h-9 w-9 items-center justify-center rounded-full bg-rose-500/10"
                    >
                      <Trash2 size={14} color="#e11d48" />
                    </Pressable>
                  ) : (
                    <StatusBadge label="BOOKED" tone="info" />
                  )}
                </View>

                {activeBooking ? (
                  <View className="gap-2 rounded-xl bg-canvas p-3 dark:bg-white/5">
                    <Text className="text-xs font-bold text-navy dark:text-slate-100">
                      {activeBooking.student.firstName} {activeBooking.student.lastName} · ID:{' '}
                      {activeBooking.student.admissionNumber}
                    </Text>
                    {activeBooking.topic ? (
                      <Text className="text-[11px] text-navy-muted dark:text-slate-300">
                        {t('Topic')}: {activeBooking.topic}
                      </Text>
                    ) : null}
                    <View className="flex-row gap-2">
                      <Pressable
                        disabled={busyId === activeBooking.id}
                        onPress={() => void handleUpdateBooking(activeBooking.id, 'COMPLETED')}
                        className="flex-1 flex-row items-center justify-center gap-1 rounded-lg bg-emerald-600 py-2"
                      >
                        <Check size={13} color="#ffffff" />
                        <Text className="text-[11px] font-bold text-white">{t('Complete')}</Text>
                      </Pressable>
                      <Pressable
                        disabled={busyId === activeBooking.id}
                        onPress={() => void handleUpdateBooking(activeBooking.id, 'CANCELLED')}
                        className="flex-1 flex-row items-center justify-center gap-1 rounded-lg bg-rose-600 py-2"
                      >
                        <X size={13} color="#ffffff" />
                        <Text className="text-[11px] font-bold text-white">{t('Cancel')}</Text>
                      </Pressable>
                    </View>
                  </View>
                ) : (
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {t('Open for parent booking')}
                  </Text>
                )}
              </AppCard>
            );
          })
        ) : (
          <EmptyState emptyText="No PTM slots created yet." />
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
