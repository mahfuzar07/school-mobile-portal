import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import { CalendarDays, Clock, MapPin, UserRound, XCircle } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/tabs';
import { usePortalPtmBookings, usePortalPtmSlots } from '@/hooks/use-portal-data';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatShortDate } from '@/lib/formatters';
import { groupPtmSlotsByDate } from '@/lib/phase-c-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';
import type { PtmPortalSlot } from '@/types/portal';

export default function PtmScreen({ embedded = false }: { embedded?: boolean }) {
  const { t } = useTranslation();
  const userType = useAuthStore((s) => s.user?.type);
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);

  const [tab, setTab] = useState<'slots' | 'bookings'>('slots');
  const [bookingSlotId, setBookingSlotId] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const slotsQuery = usePortalPtmSlots();
  const bookingsQuery = usePortalPtmBookings();
  const groupedSlots = useMemo(
    () => groupPtmSlotsByDate(slotsQuery.data ?? []),
    [slotsQuery.data],
  );
  const activeQuery = tab === 'slots' ? slotsQuery : bookingsQuery;

  async function handleBook(slot: PtmPortalSlot) {
    setBusyId(slot.id);
    try {
      await apiRequest(apiEndpoint.portal.ptmBookings, {
        method: 'POST',
        body: JSON.stringify({
          slotId: slot.id,
          studentId: selectedStudentId ?? undefined,
          topic: topic.trim() || undefined,
        }),
      });
      setBookingSlotId(null);
      setTopic('');
      showToast({ message: t('PTM slot booked successfully.'), type: 'success' });
      await Promise.all([slotsQuery.refetch(), bookingsQuery.refetch()]);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not book PTM slot.'),
        type: 'error',
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancel(bookingId: string) {
    setBusyId(bookingId);
    try {
      await apiRequest(
        apiEndpoint.portal.cancelPtmBooking(bookingId, selectedStudentId),
        {
          method: 'POST',
          body: JSON.stringify({}),
        },
      );
      showToast({ message: t('PTM booking cancelled.'), type: 'success' });
      await Promise.all([slotsQuery.refetch(), bookingsQuery.refetch()]);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not cancel booking.'),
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
          title="PTM Meetings"
          onBackPress={() => goBack(userType)}
        />
      ) : null}
      <View className="px-5 pt-3">
        <Tabs
          items={[
            { value: 'slots', label: 'Available Slots' },
            { value: 'bookings', label: 'My Bookings' },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel="PTM sections"
        />
      </View>
      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={activeQuery.isFetching && !activeQuery.isLoading}
            onRefresh={() => {
              void slotsQuery.refetch();
              void bookingsQuery.refetch();
            }}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {activeQuery.isLoading ? (
          <EmptyState loading />
        ) : activeQuery.isError ? (
          <EmptyState
            error={activeQuery.error?.message ?? t('Could not load PTM data.')}
            onRetry={() => void activeQuery.refetch()}
          />
        ) : tab === 'slots' ? (
          groupedSlots.length ? (
            groupedSlots.map(({ date, items }) => (
              <View key={date} className="gap-2">
                <View className="flex-row items-center gap-1.5 px-1">
                  <CalendarDays size={13} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-bold uppercase tracking-wider text-navy-muted dark:text-slate-400">
                    {formatShortDate(date, getAppLocale()) ?? date}
                  </Text>
                </View>
                {items.map((slot) => {
                  const teacherName = `${slot.teacher.firstName} ${slot.teacher.lastName ?? ''}`.trim();
                  const openComposer = bookingSlotId === slot.id;
                  return (
                    <AppCard key={slot.id} className="gap-2.5 py-3.5">
                      <View className="flex-row items-start justify-between gap-2">
                        <View className="flex-1 gap-1">
                          <View className="flex-row items-center gap-1.5">
                            <UserRound size={14} color={PORTAL_COLORS.primary} />
                            <Text className="text-sm font-bold text-navy dark:text-slate-100">
                              {teacherName}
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
                        <StatusBadge
                          label={slot.isMine ? 'BOOKED BY YOU' : slot.isBooked ? 'BOOKED' : 'OPEN'}
                          tone={slot.isMine ? 'info' : slot.isBooked ? 'neutral' : 'success'}
                        />
                      </View>
                      {slot.notes ? (
                        <Text className="text-xs text-navy-muted dark:text-slate-300">
                          {slot.notes}
                        </Text>
                      ) : null}
                      {!slot.isBooked ? (
                        openComposer ? (
                          <View className="gap-2 pt-1">
                            <TextInput
                              value={topic}
                              onChangeText={setTopic}
                              placeholder={t('Discussion topic (optional)')}
                              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                            />
                            <View className="flex-row gap-2">
                              <Pressable
                                onPress={() => {
                                  setBookingSlotId(null);
                                  setTopic('');
                                }}
                                className="flex-1 items-center rounded-xl border border-canvas-border py-2.5 dark:border-white/10"
                              >
                                <Text className="text-xs font-semibold text-navy-muted dark:text-slate-300">
                                  {t('Cancel')}
                                </Text>
                              </Pressable>
                              <Pressable
                                disabled={busyId === slot.id}
                                onPress={() => void handleBook(slot)}
                                className="flex-1 items-center rounded-xl bg-primary py-2.5 active:opacity-85"
                              >
                                {busyId === slot.id ? (
                                  <ActivityIndicator color="#ffffff" size="small" />
                                ) : (
                                  <Text className="text-xs font-bold text-white">
                                    {t('Confirm Booking')}
                                  </Text>
                                )}
                              </Pressable>
                            </View>
                          </View>
                        ) : (
                          <Pressable
                            onPress={() => setBookingSlotId(slot.id)}
                            className="items-center rounded-xl bg-primary py-2.5 active:opacity-85"
                          >
                            <Text className="text-xs font-bold text-white">
                              {t('Book Slot')}
                            </Text>
                          </Pressable>
                        )
                      ) : null}
                    </AppCard>
                  );
                })}
              </View>
            ))
          ) : (
            <EmptyState emptyText="No upcoming PTM slots published yet." />
          )
        ) : (bookingsQuery.data ?? []).length ? (
          (bookingsQuery.data ?? []).map((booking) => {
            const teacherName = `${booking.slot.teacher.firstName} ${booking.slot.teacher.lastName ?? ''}`.trim();
            return (
              <AppCard key={booking.id} className="gap-2.5 py-3.5">
                <View className="flex-row items-start justify-between gap-2">
                  <View className="flex-1 gap-0.5">
                    <Text className="text-sm font-bold text-navy dark:text-slate-100">
                      {teacherName}
                    </Text>
                    <Text className="text-xs text-navy-muted dark:text-slate-400">
                      {formatShortDate(booking.slot.meetingDate, getAppLocale())} ·{' '}
                      {booking.slot.startTime} – {booking.slot.endTime}
                    </Text>
                    {booking.slot.location ? (
                      <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                        {booking.slot.location}
                      </Text>
                    ) : null}
                  </View>
                  <StatusBadge
                    label={booking.status}
                    tone={
                      booking.status === 'CONFIRMED'
                        ? 'info'
                        : booking.status === 'COMPLETED'
                          ? 'success'
                          : 'neutral'
                    }
                  />
                </View>
                {booking.topic ? (
                  <Text className="text-xs text-navy dark:text-slate-200">
                    {t('Topic')}: {booking.topic}
                  </Text>
                ) : null}
                {booking.teacherNotes ? (
                  <Text className="rounded-xl bg-emerald-500/10 px-3 py-2 text-xs text-emerald-800 dark:text-emerald-300">
                    {t('Teacher note')}: {booking.teacherNotes}
                  </Text>
                ) : null}
                {booking.status === 'CONFIRMED' ? (
                  <Pressable
                    disabled={busyId === booking.id}
                    onPress={() => void handleCancel(booking.id)}
                    className="flex-row items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2.5 active:opacity-80"
                  >
                    <XCircle size={14} color="#e11d48" />
                    <Text className="text-xs font-bold text-rose-600 dark:text-rose-400">
                      {t('Cancel Booking')}
                    </Text>
                  </Pressable>
                ) : null}
              </AppCard>
            );
          })
        ) : (
          <EmptyState emptyText="You have not booked any PTM slots yet." />
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
