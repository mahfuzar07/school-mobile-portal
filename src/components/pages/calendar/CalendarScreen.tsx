import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Clock } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useThemeStore } from '@/stores/useThemeStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PublicSchoolNotice } from '@/types/portal';
import { getAppLocale } from '@/i18n';

const FILTERS = ['All', 'Events', 'Notices'] as const;

export default function CalendarScreen() {
  const { t, i18n } = useTranslation();
  const weekdays = useMemo(
    () => Array.from({ length: 7 }, (_, index) =>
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
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const openModal = useLayoutStore((s) => s.openModal);

  const {
    data: notices = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAppData<PublicSchoolNotice, 'array'>({
    key: 'portal-published-notices',
    api: apiEndpoint.portal.notices,
    responseType: 'array',
  });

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
    const days = new Map<number, Set<PublicSchoolNotice['type']>>();
    for (const item of notices) {
      const raw = item.startsAt ?? item.publishedAt;
      if (!raw) continue;
      const dt = new Date(raw);
      if (dt.getFullYear() === year && dt.getMonth() === month) {
        const current = days.get(dt.getDate()) ?? new Set<PublicSchoolNotice['type']>();
        current.add(item.type);
        days.set(dt.getDate(), current);
      }
    }
    return days;
  }, [notices, year, month]);

  const filteredEvents = useMemo(() => {
    let base = notices;
    if (filter === 'Events') base = notices.filter((notice) => notice.type === 'EVENT');
    else if (filter === 'Notices') base = notices.filter((notice) => notice.type === 'NOTICE');
    if (selectedDayNumber !== null) {
      base = base.filter((notice) => {
        const raw = notice.startsAt ?? notice.publishedAt;
        if (!raw) return false;
        const dt = new Date(raw);
        return (
          dt.getFullYear() === year &&
          dt.getMonth() === month &&
          dt.getDate() === selectedDayNumber
        );
      });
    }
    return base;
  }, [notices, filter, selectedDayNumber, year, month]);

  const today = new Date();
  const isCurrentMonth =
    today.getFullYear() === year && today.getMonth() === month;

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Calendar"
        subtitle="Manage your academic schedule & events"
        onBackPress={() => goBack(userType)}
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 24, gap: 16 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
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
              onRetry={() => void refetch()}
            />
          ) : filteredEvents.length ? (
            filteredEvents.map((item) => (
              <Pressable
                key={item.id}
                onPress={() =>
                  openModal({ modalType: 'notice-detail', modalData: item })
                }
              >
                <AppCard className="flex-row items-center gap-3 py-3.5">
                  <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft dark:bg-white/10">
                    {item.type === 'EVENT' ? <CalendarDays size={19} color={PORTAL_COLORS.primary} /> : <Bell size={18} color={PORTAL_COLORS.primary} />}
                  </View>
                  <View className="flex-1 gap-1">
                    <Text className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                      {t(item.type === 'EVENT' ? 'School event' : 'Notice')}
                    </Text>
                    <Text numberOfLines={1} className="text-sm font-semibold text-navy dark:text-slate-100">
                      {item.title}
                    </Text>
                    {item.startsAt || item.publishedAt ? (
                      <View className="flex-row items-center gap-1">
                        <Clock size={12} color={PORTAL_COLORS.navyMuted} />
                        <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                          {new Date(
                            item.startsAt ?? item.publishedAt ?? '',
                          ).toLocaleDateString(getAppLocale())}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </AppCard>
              </Pressable>
            ))
          ) : (
            <EmptyState emptyText="No events scheduled for this filter." />
          )}
        </View>
      </ScrollView>
    </View>
  );
}
