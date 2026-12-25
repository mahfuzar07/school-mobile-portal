import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { CalendarDays, Clock, MapPin, UserRound } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePortalTimetable } from '@/hooks/use-portal-data';
import {
  DAY_ORDER,
  groupTimetableByDay,
} from '@/lib/portal-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalTimetableSlot } from '@/types/portal';

const TODAY_BY_JS_DAY: PortalTimetableSlot['dayOfWeek'][] = [
  'SUNDAY',
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
];

export default function TimetableScreen() {
  const { t } = useTranslation();
  const { data: slots = [], isLoading, isFetching, error, refetch } =
    usePortalTimetable();
  const [selectedDay, setSelectedDay] = useState<'ALL' | PortalTimetableSlot['dayOfWeek']>('ALL');

  const today = TODAY_BY_JS_DAY[new Date().getDay()] ?? 'SUNDAY';
  const todayCount = useMemo(
    () => slots.filter((slot) => slot.dayOfWeek === today).length,
    [slots, today],
  );
  const groups = useMemo(() => {
    const source =
      selectedDay === 'ALL'
        ? slots
        : slots.filter((slot) => slot.dayOfWeek === selectedDay);
    return groupTimetableByDay(source);
  }, [slots, selectedDay]);

  const daysWithSlots = useMemo(
    () => DAY_ORDER.filter((day) => slots.some((slot) => slot.dayOfWeek === day)),
    [slots],
  );

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Class Routine"
        subtitle="Weekly timetable for your active section"
      />

      <ScrollView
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
        ) : (
          <>
            <View className="flex-row gap-2.5">
              <MetricTile
                label="Weekly classes"
                value={String(slots.length)}
                hint="Active section"
                Icon={CalendarDays}
              />
              <MetricTile
                label="Today"
                value={String(todayCount)}
                hint={t(today)}
                Icon={Clock}
                tone="info"
              />
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 px-5"
            >
              <View className="flex-row gap-2">
                {(['ALL', ...daysWithSlots] as const).map((day) => {
                  const active = selectedDay === day;
                  const label = day === 'ALL' ? t('All days') : t(day);
                  return (
                    <Pressable
                      key={day}
                      onPress={() => setSelectedDay(day)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`rounded-full border px-3.5 py-1.5 ${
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
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            {groups.length ? (
              groups.map((group) => {
                const isToday = group.day === today;
                return (
                  <View key={group.day} className="gap-2.5">
                    <View className="flex-row items-center gap-2 px-1">
                      <Text className="text-xs font-bold uppercase tracking-wider text-navy-muted dark:text-slate-400">
                        {t(group.day)}
                      </Text>
                      {isToday ? (
                        <StatusBadge label="Today" tone="warning" />
                      ) : null}
                      <Text className="ml-auto text-[11px] text-navy-muted dark:text-slate-500">
                        {group.slots.length} {t('periods')}
                      </Text>
                    </View>
                    {group.slots.map((slot) => (
                      <AppCard
                        key={slot.id}
                        className={`flex-row gap-3 py-3 ${
                          isToday ? 'border-primary/40' : ''
                        }`}
                      >
                        <View className="w-[60px] items-center rounded-2xl bg-primary-soft px-2 py-2.5 dark:bg-primary/10">
                          <Text className="text-sm font-extrabold text-primary-text dark:text-primary">
                            {slot.startTime.slice(0, 5)}
                          </Text>
                          <Text className="mt-0.5 text-[10px] font-medium text-navy-muted dark:text-slate-400">
                            {slot.endTime.slice(0, 5)}
                          </Text>
                        </View>
                        <View className="flex-1 gap-1.5">
                          <View className="flex-row items-center justify-between gap-2">
                            <Text
                              numberOfLines={1}
                              className="flex-1 text-sm font-bold text-navy dark:text-slate-100"
                            >
                              {slot.schoolSubject.name}
                            </Text>
                            {slot.schoolSubject.code ? (
                              <View className="rounded-lg bg-primary/10 px-2 py-0.5">
                                <Text className="text-[10px] font-bold text-primary">
                                  {slot.schoolSubject.code}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                            {slot.teacher ? (
                              <View className="flex-row items-center gap-1">
                                <UserRound size={12} color={PORTAL_COLORS.navyMuted} />
                                <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                                  {[slot.teacher.firstName, slot.teacher.lastName]
                                    .filter(Boolean)
                                    .join(' ')}
                                </Text>
                              </View>
                            ) : null}
                            {slot.schoolRoom ? (
                              <View className="flex-row items-center gap-1">
                                <MapPin size={12} color={PORTAL_COLORS.navyMuted} />
                                <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                                  {slot.schoolRoom.name}
                                  {slot.schoolRoom.code ? ` (${slot.schoolRoom.code})` : ''}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                        </View>
                      </AppCard>
                    ))}
                  </View>
                );
              })
            ) : (
              <EmptyState
                emptyText={
                  slots.length
                    ? 'No classes scheduled for this day.'
                    : 'No class routine has been published for your section yet.'
                }
              />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
