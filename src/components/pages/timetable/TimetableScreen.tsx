import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { CalendarDays, Clock, MapPin, UserRound } from 'lucide-react-native';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePortalTimetable } from '@/hooks/use-portal-data';
import { getNextTodaySlot } from '@/lib/formatters';
import { DAY_ORDER, groupTimetableByDay } from '@/lib/portal-helpers';
import { getDayEnumFromDate } from '@/lib/teacher-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { CARD_SHADOW, MODULE_ACCENTS } from '@/theme/designSystem';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalTimetableSlot } from '@/types/portal';

const RAIL_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#0ea5e9', '#8b5cf6', '#f43f5e'];

export default function TimetableScreen() {
  const { t } = useTranslation();
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const { data: slots = [], isLoading, isFetching, error, refetch } =
    usePortalTimetable();
  const today = getDayEnumFromDate(new Date());
  const [selectedDay, setSelectedDay] = useState<'ALL' | PortalTimetableSlot['dayOfWeek']>(
    'ALL',
  );

  const todayCount = useMemo(
    () => slots.filter((slot) => slot.dayOfWeek === today).length,
    [slots, today],
  );
  const nextInfo = useMemo(() => getNextTodaySlot(slots), [slots]);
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
        onBackPress={() => goBack(userType)}
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 16 }}
        showsVerticalScrollIndicator={false}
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

            {/* Horizontal Day Pills with Activity Dots */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 px-5"
            >
              <View className="flex-row gap-2">
                {(['ALL', ...DAY_ORDER] as const).map((day) => {
                  const active = selectedDay === day;
                  const hasClasses = day === 'ALL' || daysWithSlots.includes(day);
                  const isToday = day === today;
                  const label = day === 'ALL' ? t('All days') : t(day);
                  return (
                    <AnimatedPressable
                      key={day}
                      onPress={() => setSelectedDay(day)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      scaleTo={0.95}
                      className={`min-h-10 items-center justify-center gap-1 rounded-2xl border px-3.5 py-2 ${
                        active
                          ? 'border-[#c2410c] bg-[#c2410c] dark:border-primary dark:bg-primary'
                          : isToday
                            ? 'border-[#c2410c]/40 bg-primary-soft dark:border-primary/40 dark:bg-primary/15'
                            : 'border-canvas-border bg-white dark:border-white/12 dark:bg-[#182034]'
                      }`}
                    >
                      <Text
                        className={`text-xs font-bold ${
                          active
                            ? 'text-white'
                            : isToday
                              ? 'text-[#c2410c] dark:text-primary'
                              : 'text-navy-muted dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </Text>
                      {day !== 'ALL' ? (
                        <View
                          className={`h-1.5 w-1.5 rounded-full ${
                            active
                              ? 'bg-white'
                              : hasClasses
                                ? 'bg-indigo-500'
                                : 'bg-transparent'
                          }`}
                        />
                      ) : null}
                    </AnimatedPressable>
                  );
                })}
              </View>
            </ScrollView>

            {/* Vertical Timeline Agenda */}
            {groups.length ? (
              groups.map((group) => {
                const isToday = group.day === today;
                return (
                  <View key={group.day} className="gap-3">
                    <View className="flex-row items-center gap-2 px-1">
                      <Text className="text-xs font-bold uppercase tracking-wider text-navy dark:text-slate-200">
                        {t(group.day)}
                      </Text>
                      {isToday ? <StatusBadge label="Today" tone="warning" /> : null}
                      <Text className="ml-auto text-[11px] font-medium text-navy-muted dark:text-slate-400">
                        {group.slots.length} {t('periods')}
                      </Text>
                    </View>

                    <View className="gap-0">
                      {group.slots.map((slot, index) => {
                        const isLast = index === group.slots.length - 1;
                        const railColor = RAIL_COLORS[index % RAIL_COLORS.length];
                        const isHighlighted = nextInfo?.slot.id === slot.id;
                        return (
                          <View key={slot.id} className="flex-row gap-3">
                            {/* Left Time Column */}
                            <View className="w-[46px] items-end pt-3">
                              <Text className="text-xs font-bold text-navy dark:text-slate-100">
                                {slot.startTime.slice(0, 5)}
                              </Text>
                              <Text className="mt-0.5 text-[10px] font-medium text-navy-muted dark:text-slate-500">
                                {slot.endTime.slice(0, 5)}
                              </Text>
                            </View>

                            {/* Timeline Rail */}
                            <View className="items-center">
                              {isHighlighted ? (
                                <View className="mt-3 h-5 w-5 items-center justify-center rounded-full bg-primary/20">
                                  <View className="h-3 w-3 rounded-full border-2 border-white bg-primary dark:border-navy-dark" />
                                </View>
                              ) : (
                                <View
                                  className="mt-4 h-3 w-3 rounded-full border-2 border-white dark:border-navy-dark"
                                  style={{ backgroundColor: railColor }}
                                />
                              )}
                              {!isLast ? (
                                <View
                                  className="w-[2px] flex-1 bg-canvas-border dark:bg-white/12"
                                  style={{ marginTop: 4, marginBottom: -12 }}
                                />
                              ) : null}
                            </View>

                            {/* Event Card */}
                            <View
                              className={`mb-3 flex-1 overflow-hidden rounded-[22px] border p-3.5 ${
                                isHighlighted
                                  ? 'border-primary/50 bg-primary-soft/60 dark:border-primary/50 dark:bg-primary/15'
                                  : 'border-canvas-border bg-white dark:border-white/12 dark:bg-[#182034]'
                              }`}
                              style={CARD_SHADOW.subtle}
                            >
                              <View
                                className="absolute bottom-3 left-0 top-3 w-1 rounded-r-full"
                                style={{ backgroundColor: isHighlighted ? PORTAL_COLORS.primary : railColor }}
                              />
                              <View className="pl-1.5">
                                <View className="flex-row items-center justify-between gap-2">
                                  <Text
                                    numberOfLines={1}
                                    className="flex-1 text-sm font-bold text-navy dark:text-slate-100"
                                  >
                                    {slot.schoolSubject.name}
                                  </Text>
                                  {isHighlighted ? (
                                    <StatusBadge
                                      label={nextInfo?.isOngoing ? 'Ongoing now' : 'Up next'}
                                      tone="warning"
                                    />
                                  ) : slot.schoolSubject.code ? (
                                    <View className={`rounded-lg px-2 py-0.5 ${MODULE_ACCENTS.indigo.badgeBg}`}>
                                      <Text className={`text-[10px] font-bold ${MODULE_ACCENTS.indigo.badgeText}`}>
                                        {slot.schoolSubject.code}
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>

                                <View className="mt-2 flex-row flex-wrap items-center gap-x-3 gap-y-1">
                                  {slot.teacher ? (
                                    <View className="flex-row items-center gap-1">
                                      <UserRound size={12} color={PORTAL_COLORS.navyMuted} />
                                      <Text className="text-[11px] font-medium text-navy-muted dark:text-slate-400">
                                        {[slot.teacher.firstName, slot.teacher.lastName]
                                          .filter(Boolean)
                                          .join(' ')}
                                      </Text>
                                    </View>
                                  ) : null}
                                  {slot.schoolRoom ? (
                                    <View className="flex-row items-center gap-1">
                                      <MapPin size={12} color={PORTAL_COLORS.navyMuted} />
                                      <Text className="text-[11px] font-medium text-navy-muted dark:text-slate-400">
                                        {slot.schoolRoom.name}
                                        {slot.schoolRoom.code ? ` (${slot.schoolRoom.code})` : ''}
                                      </Text>
                                    </View>
                                  ) : null}
                                </View>
                              </View>
                            </View>
                          </View>
                        );
                      })}
                    </View>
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
