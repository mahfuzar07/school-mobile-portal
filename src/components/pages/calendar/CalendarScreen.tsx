import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Clock, Palmtree, Paperclip } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { DocumentAttachmentCard } from '@/components/ui/DocumentAttachmentCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { getDocumentTypeMeta } from '@/lib/document-helpers';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { usePortalCalendar } from '@/hooks/use-portal-data';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalCalendarEvent, PublicSchoolNotice } from '@/types/portal';
import { getAppLocale } from '@/i18n';

const FILTERS = ['All', 'Holidays', 'Events', 'Notices'] as const;
type CalendarKind = 'HOLIDAY' | 'EVENT' | 'NOTICE';

interface UnifiedCalendarItem {
  id: string;
  title: string;
  description: string | null;
  kind: CalendarKind;
  startsAt: string | null;
  endsAt: string | null;
  eventType?: string;
  affectsAttendance?: boolean;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
  notice?: PublicSchoolNotice;
}

export default function CalendarScreen({ embedded = false }: { embedded?: boolean }) {
  const { t, i18n } = useTranslation();
  const weekdays = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) =>
        new Intl.DateTimeFormat(getAppLocale(), { weekday: 'short' }).format(
          new Date(2024, 0, 7 + index),
        ),
      ),
    [i18n.resolvedLanguage],
  );
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All');
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedDayNumber, setSelectedDayNumber] = useState<number | null>(null);
  const isDark = useThemeStore((s) => s.isDark);
  const userType = useAuthStore((s) => s.user?.type);
  const isTeacher = userType === 'TEACHER';
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const openModal = useLayoutStore((s) => s.openModal);

  const noticesQuery = useAppData<PublicSchoolNotice, 'array'>({
    key: 'portal-published-notices',
    api: apiEndpoint.portal.notices,
    responseType: 'array',
  });

  const portalCalendarQuery = usePortalCalendar();
  const teacherCalendarQuery = useAppData<PortalCalendarEvent, 'array'>({
    key: ['teacher-school-calendar'],
    api: apiEndpoint.staffOps.calendar,
    responseType: 'array',
    enabled: isTeacher,
    staleTime: 2 * 60 * 1000,
  });

  const activeCalendarQuery = isTeacher ? teacherCalendarQuery : portalCalendarQuery;
  const calendarEvents = useMemo(
    () => activeCalendarQuery.data ?? [],
    [activeCalendarQuery.data],
  );
  const notices = useMemo(() => noticesQuery.data ?? [], [noticesQuery.data]);

  const items = useMemo<UnifiedCalendarItem[]>(() => {
    const fromCalendar: UnifiedCalendarItem[] = calendarEvents.map((ev) => ({
      id: `cal:${ev.id}`,
      title: ev.title,
      description: ev.description,
      kind: ev.isHoliday || ev.eventType === 'HOLIDAY' || ev.eventType === 'VACATION'
        ? 'HOLIDAY'
        : 'EVENT',
      startsAt: ev.startsOn,
      endsAt: ev.endsOn,
      eventType: ev.eventType,
      affectsAttendance: ev.affectsAttendance,
      attachmentUrl: ev.attachmentUrl,
      attachmentName: ev.attachmentName,
      attachmentMimeType: ev.attachmentMimeType,
      attachmentSizeBytes: ev.attachmentSizeBytes,
    }));
    const fromNotices: UnifiedCalendarItem[] = notices.map((notice) => ({
      id: `notice:${notice.id}`,
      title: notice.title,
      description: notice.content,
      kind: notice.type === 'EVENT' ? 'EVENT' : 'NOTICE',
      startsAt: notice.startsAt ?? notice.publishedAt,
      endsAt: notice.endsAt,
      attachmentUrl: notice.attachmentUrl,
      attachmentName: notice.attachmentName,
      attachmentMimeType: notice.attachmentMimeType,
      attachmentSizeBytes: notice.attachmentSizeBytes,
      notice,
    }));
    return [...fromCalendar, ...fromNotices].sort((a, b) => {
      const ta = a.startsAt ? new Date(a.startsAt).getTime() : 0;
      const tb = b.startsAt ? new Date(b.startsAt).getTime() : 0;
      return tb - ta;
    });
  }, [calendarEvents, notices]);

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString(getAppLocale(), {
    month: 'long',
    year: 'numeric',
  });

  const daysGrid = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Array<number | null> = [];
    for (let i = 0; i < firstDay; i += 1) cells.push(null);
    for (let d = 1; d <= totalDays; d += 1) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [year, month]);

  const eventDays = useMemo(() => {
    const days = new Map<number, Set<CalendarKind>>();
    for (const item of items) {
      if (!item.startsAt) continue;
      const start = new Date(item.startsAt);
      const end = item.endsAt ? new Date(item.endsAt) : start;
      if (Number.isNaN(start.getTime())) continue;
      const safeEnd = Number.isNaN(end.getTime()) ? start : end;
      const monthStart = new Date(year, month, 1);
      const monthEnd = new Date(year, month + 1, 0);
      if (safeEnd < monthStart || start > monthEnd) continue;
      const fromDay = start < monthStart ? 1 : start.getDate();
      const toDay = safeEnd > monthEnd ? monthEnd.getDate() : safeEnd.getDate();
      for (let d = fromDay; d <= toDay; d += 1) {
        const current = days.get(d) ?? new Set<CalendarKind>();
        current.add(item.kind);
        days.set(d, current);
      }
    }
    return days;
  }, [items, year, month]);

  const filteredEvents = useMemo(() => {
    let base = items;
    if (filter === 'Holidays') base = items.filter((item) => item.kind === 'HOLIDAY');
    else if (filter === 'Events') base = items.filter((item) => item.kind === 'EVENT');
    else if (filter === 'Notices') base = items.filter((item) => item.kind === 'NOTICE');
    if (selectedDayNumber !== null) {
      const target = new Date(year, month, selectedDayNumber);
      base = base.filter((item) => {
        if (!item.startsAt) return false;
        const start = new Date(item.startsAt);
        const end = item.endsAt ? new Date(item.endsAt) : start;
        const startDay = new Date(start.getFullYear(), start.getMonth(), start.getDate());
        const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
        return target >= startDay && target <= endDay;
      });
    }
    return base;
  }, [items, filter, selectedDayNumber, year, month]);

  const isLoading = noticesQuery.isLoading && activeCalendarQuery.isLoading;
  const isFetching = noticesQuery.isFetching || activeCalendarQuery.isFetching;
  const error = noticesQuery.error && activeCalendarQuery.error ? noticesQuery.error : null;

  const refetchAll = async () => {
    await Promise.all([noticesQuery.refetch(), activeCalendarQuery.refetch()]);
  };

  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === year && today.getMonth() === month;

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      {!embedded ? (
        <ScreenHeader
          title="Calendar"
          onBackPress={() => goBack(userType)}
        />
      ) : null}

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 24, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetchAll()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View className="flex-row gap-2">
            {FILTERS.map((tab) => {
              const active = filter === tab;
              return (
                <Pressable
                  key={tab}
                  onPress={() => setFilter(tab)}
                  className={`rounded-full border px-4 py-1.5 ${
                    active
                      ? 'border-primary bg-primary'
                      : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                    }`}
                  >
                    {t(tab)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>

        <AppCard className="gap-3">
          <View className="flex-row items-center justify-between">
            <Pressable
              onPress={() => {
                setSelectedDayNumber(null);
                setCursor(new Date(year, month - 1, 1));
              }}
              className="h-8 w-8 items-center justify-center rounded-full bg-primary-soft dark:bg-white/10"
            >
              <ChevronLeft size={16} color={isDark ? '#e8edf5' : PORTAL_COLORS.navy} />
            </Pressable>
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {monthLabel}
            </Text>
            <Pressable
              onPress={() => {
                setSelectedDayNumber(null);
                setCursor(new Date(year, month + 1, 1));
              }}
              className="h-8 w-8 items-center justify-center rounded-full bg-primary-soft dark:bg-white/10"
            >
              <ChevronRight size={16} color={isDark ? '#e8edf5' : PORTAL_COLORS.navy} />
            </Pressable>
          </View>

          <View className="flex-row">
            {weekdays.map((day, index) => (
              <Text
                key={`${day}-${index}`}
                className="flex-1 text-center text-[11px] font-semibold text-navy-muted dark:text-slate-400"
              >
                {day}
              </Text>
            ))}
          </View>

          <View className="flex-row flex-wrap">
            {daysGrid.map((day, idx) => {
              const isToday = isCurrentMonth && day === today.getDate();
              const markers = day === null ? undefined : eventDays.get(day);
              return (
                <View
                  key={`${idx}-${day ?? 'empty'}`}
                  className="items-center py-1.5"
                  style={{ width: `${100 / 7}%` }}
                >
                  {day !== null ? (
                    <Pressable
                      onPress={() =>
                        setSelectedDayNumber((prev) => (prev === day ? null : day))
                      }
                      className={`h-8 w-8 items-center justify-center rounded-full ${
                        selectedDayNumber === day
                          ? 'bg-primary'
                          : isToday
                            ? 'border border-primary bg-primary-soft dark:bg-primary/20'
                            : ''
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          selectedDayNumber === day
                            ? 'text-white'
                            : isToday
                              ? 'text-primary'
                              : markers?.has('HOLIDAY')
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-navy dark:text-slate-200'
                        }`}
                      >
                        {day}
                      </Text>
                    </Pressable>
                  ) : (
                    <View className="h-8 w-8" />
                  )}
                  <View className="mt-0.5 h-1.5 flex-row items-center gap-0.5">
                    {markers?.has('HOLIDAY') ? <View className="h-1.5 w-1.5 rounded-full bg-rose-500" /> : null}
                    {markers?.has('EVENT') ? <View className="h-1.5 w-1.5 rounded-full bg-primary" /> : null}
                    {markers?.has('NOTICE') ? <View className="h-1.5 w-1.5 rounded-full bg-sky-500" /> : null}
                    {!markers?.size ? <View className="h-1.5 w-1.5 rounded-full bg-transparent" /> : null}
                  </View>
                </View>
              );
            })}
          </View>
        </AppCard>

        <View className="gap-2.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {selectedDayNumber !== null
                ? t('Events on {{date}}', {
                    date: new Date(year, month, selectedDayNumber).toLocaleDateString(
                      getAppLocale(),
                      { day: 'numeric', month: 'short' },
                    ),
                  })
                : t('Upcoming Events')}
            </Text>
            {selectedDayNumber !== null ? (
              <Pressable onPress={() => setSelectedDayNumber(null)}>
                <Text className="text-xs font-semibold text-primary">
                  {t('Show all')}
                </Text>
              </Pressable>
            ) : null}
          </View>
          {isLoading || error ? (
            <EmptyState
              loading={isLoading}
              error={error?.message ?? null}
              onRetry={() => void refetchAll()}
            />
          ) : filteredEvents.length ? (
            filteredEvents.map((item) => {
              const cardContent = (
                <AppCard className="gap-3 py-3.5">
                  <View className="flex-row items-center gap-3">
                    <View
                      className={`h-11 w-11 items-center justify-center rounded-2xl ${
                        item.kind === 'HOLIDAY'
                          ? 'bg-rose-500/12'
                          : 'bg-primary-soft dark:bg-white/10'
                      }`}
                    >
                      {item.kind === 'HOLIDAY' ? (
                        <Palmtree size={19} color="#e11d48" />
                      ) : item.kind === 'EVENT' ? (
                        <CalendarDays size={19} color={PORTAL_COLORS.primary} />
                      ) : (
                        <Bell size={18} color={PORTAL_COLORS.primary} />
                      )}
                    </View>
                    <View className="flex-1 gap-1">
                      <View className="flex-row items-center gap-1.5">
                        <Text
                          className={`text-[10px] font-semibold uppercase tracking-wider ${
                            item.kind === 'HOLIDAY' ? 'text-rose-600 dark:text-rose-400' : 'text-primary'
                          }`}
                        >
                          {t(
                            item.kind === 'HOLIDAY'
                              ? 'Holiday'
                              : item.kind === 'EVENT'
                                ? 'School event'
                                : 'Notice',
                          )}
                        </Text>
                        {item.kind === 'HOLIDAY' ? (
                          <StatusBadge label="Off day" tone="danger" />
                        ) : null}
                        {item.notice && item.attachmentUrl ? (
                          <View className="flex-row items-center gap-1 rounded-full bg-primary-soft px-2 py-0.5 dark:bg-white/10">
                            <Paperclip size={10} color={PORTAL_COLORS.primary} />
                            <Text className="text-[9.5px] font-semibold text-primary">
                              {getDocumentTypeMeta(item.attachmentName, item.attachmentMimeType).extLabel}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <Text numberOfLines={1} className="text-sm font-semibold text-navy dark:text-slate-100">
                        {item.title}
                      </Text>
                      {item.description && !item.notice ? (
                        <Text numberOfLines={2} className="text-[11px] text-navy-muted dark:text-slate-400">
                          {item.description}
                        </Text>
                      ) : null}
                      {item.startsAt ? (
                        <View className="flex-row items-center gap-1">
                          <Clock size={12} color={PORTAL_COLORS.navyMuted} />
                          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                            {new Date(item.startsAt).toLocaleDateString(getAppLocale())}
                            {item.endsAt && item.endsAt.slice(0, 10) !== item.startsAt.slice(0, 10)
                              ? ` – ${new Date(item.endsAt).toLocaleDateString(getAppLocale())}`
                              : ''}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>

                  {!item.notice && item.attachmentUrl ? (
                    <DocumentAttachmentCard
                      url={item.attachmentUrl}
                      fileName={item.attachmentName}
                      mimeType={item.attachmentMimeType}
                      fileSizeBytes={item.attachmentSizeBytes}
                    />
                  ) : null}
                </AppCard>
              );

              if (item.notice) {
                return (
                  <Pressable
                    key={item.id}
                    onPress={() =>
                      openModal({ modalType: 'notice-detail', modalData: item.notice })
                    }
                  >
                    {cardContent}
                  </Pressable>
                );
              }
              return <View key={item.id}>{cardContent}</View>;
            })
          ) : (
            <EmptyState emptyText="No events scheduled for this filter." />
          )}
        </View>
      </ScrollView>
    </View>
  );
}
