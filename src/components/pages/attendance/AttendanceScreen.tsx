import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { CalendarCheck, Clock } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePortalAttendance } from '@/hooks/use-portal-data';
import { attendanceBreakdown } from '@/lib/portal-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalAttendanceRecord } from '@/types/portal';
import { getAppLocale } from '@/i18n';

const FILTERS = ['ALL', 'PRESENT', 'LATE', 'ABSENT', 'EXCUSED'] as const;
type AttendanceFilter = (typeof FILTERS)[number];

const STATUS_META: Record<
  PortalAttendanceRecord['status'],
  { bg: string; text: string; tone: 'success' | 'warning' | 'danger' | 'info' }
> = {
  PRESENT: {
    bg: 'bg-emerald-500/12',
    text: 'text-emerald-700 dark:text-emerald-300',
    tone: 'success',
  },
  LATE: {
    bg: 'bg-amber-500/12',
    text: 'text-amber-700 dark:text-amber-300',
    tone: 'warning',
  },
  ABSENT: {
    bg: 'bg-rose-500/12',
    text: 'text-rose-700 dark:text-rose-300',
    tone: 'danger',
  },
  EXCUSED: {
    bg: 'bg-sky-500/12',
    text: 'text-sky-700 dark:text-sky-300',
    tone: 'info',
  },
};

function parseDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatRecordTime(value: string | null) {
  if (!value) return null;
  const clock = value.match(/^(\d{1,2}:\d{2})/);
  if (clock) return clock[1];
  const date = parseDate(value);
  if (!date) return value;
  return date.toLocaleTimeString(getAppLocale(), {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AttendanceScreen() {
  const { t } = useTranslation();
  const { data: records = [], isLoading, isFetching, error, refetch } =
    usePortalAttendance();
  const [filter, setFilter] = useState<AttendanceFilter>('ALL');

  const summary = useMemo(() => attendanceBreakdown(records), [records]);
  const counts: Record<AttendanceFilter, number> = {
    ALL: records.length,
    PRESENT: summary.present,
    LATE: summary.late,
    ABSENT: summary.absent,
    EXCUSED: summary.excused,
  };

  const filtered = useMemo(
    () =>
      filter === 'ALL'
        ? records
        : records.filter((record) => record.status === filter),
    [records, filter],
  );

  const grouped = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; label: string; records: PortalAttendanceRecord[] }
    >();
    for (const record of filtered) {
      const date = parseDate(record.attendanceDate);
      const key = date
        ? `${date.getFullYear()}-${date.getMonth()}`
        : 'unknown';
      let group = groups.get(key);
      if (!group) {
        group = {
          key,
          label: date
            ? date.toLocaleDateString(getAppLocale(), {
                month: 'long',
                year: 'numeric',
              })
            : t('Earlier'),
          records: [],
        };
        groups.set(key, group);
      }
      group.records.push(record);
    }
    return [...groups.values()];
  }, [filtered, t]);

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Attendance"
        subtitle="Daily attendance, punctuality & notes"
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
            <AppCard className="gap-4">
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1">
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                    {t('Overall attendance')}
                  </Text>
                  <View className="mt-1 flex-row items-end gap-2">
                    <Text className="text-4xl font-extrabold tracking-tight text-navy dark:text-slate-100">
                      {summary.percentage}%
                    </Text>
                    <Text className="mb-1.5 text-xs font-medium text-navy-muted dark:text-slate-400">
                      {summary.attended}/{summary.total} {t('days present')}
                    </Text>
                  </View>
                </View>
                <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                  <CalendarCheck size={26} color={PORTAL_COLORS.primary} />
                </View>
              </View>
              <ProgressBar
                label="Attendance rate"
                valueText={`${summary.percentage}%`}
                percent={summary.percentage}
              />
              <View className="flex-row gap-2">
                <MetricTile compact label="Present" value={String(summary.present)} tone="success" />
                <MetricTile compact label="Late" value={String(summary.late)} tone="warning" />
                <MetricTile compact label="Absent" value={String(summary.absent)} tone="danger" />
                <MetricTile compact label="Excused" value={String(summary.excused)} tone="info" />
              </View>
            </AppCard>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="-mx-5 px-5"
            >
              <View className="flex-row gap-2">
                {FILTERS.map((key) => {
                  const active = filter === key;
                  const label = key === 'ALL' ? t('All') : t(key);
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setFilter(key)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      className={`flex-row items-center gap-1.5 rounded-full border px-3.5 py-1.5 ${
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
                      <View
                        className={`rounded-full px-1.5 py-0.5 ${
                          active ? 'bg-white/20' : 'bg-primary/10 dark:bg-white/10'
                        }`}
                      >
                        <Text
                          className={`text-[10px] font-bold ${
                            active ? 'text-white' : 'text-primary'
                          }`}
                        >
                          {counts[key]}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            {grouped.length ? (
              grouped.map((group) => (
                <View key={group.key} className="gap-2.5">
                  <Text className="px-1 text-xs font-bold uppercase tracking-wider text-navy-muted dark:text-slate-400">
                    {group.label}
                  </Text>
                  {group.records.map((record) => {
                    const date = parseDate(record.attendanceDate);
                    const meta = STATUS_META[record.status];
                    const inTime = formatRecordTime(record.checkInAt);
                    const outTime = formatRecordTime(record.checkOutAt);
                    const dayLabel = date
                      ? date.toLocaleDateString(getAppLocale(), { weekday: 'short' })
                      : '';
                    return (
                      <AppCard key={record.id} className="flex-row items-center gap-3 py-3">
                        <View
                          className={`h-12 w-12 items-center justify-center rounded-2xl ${meta.bg}`}
                        >
                          <Text className={`text-base font-extrabold ${meta.text}`}>
                            {date ? date.getDate() : '—'}
                          </Text>
                          <Text className={`text-[9px] font-bold uppercase ${meta.text}`}>
                            {dayLabel}
                          </Text>
                        </View>
                        <View className="flex-1 gap-1.5">
                          <View className="flex-row items-center justify-between gap-2">
                            <Text numberOfLines={1} className="flex-1 text-sm font-bold text-navy dark:text-slate-100">
                              {date
                                ? date.toLocaleDateString(getAppLocale(), {
                                    weekday: 'long',
                                    day: 'numeric',
                                    month: 'short',
                                  })
                                : record.attendanceDate}
                            </Text>
                            <StatusBadge label={record.status} tone={meta.tone} />
                          </View>
                          <View className="flex-row flex-wrap items-center gap-x-3 gap-y-1">
                            {inTime || outTime ? (
                              <View className="flex-row items-center gap-1">
                                <Clock size={11} color={PORTAL_COLORS.navyMuted} />
                                <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                                  {t('In')} {inTime ?? '—'} · {t('Out')} {outTime ?? '—'}
                                </Text>
                              </View>
                            ) : null}
                            {record.isLate ? (
                              <Text className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                {t('Late arrival')}
                              </Text>
                            ) : null}
                            {record.isEarlyLeave ? (
                              <Text className="text-[11px] font-semibold text-amber-600 dark:text-amber-400">
                                {t('Early leave')}
                              </Text>
                            ) : null}
                            {record.isMissingPunch ? (
                              <Text className="text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                {t('Missing punch')}
                              </Text>
                            ) : null}
                          </View>
                          {record.note ? (
                            <Text className="text-[11px] leading-4 text-navy-muted dark:text-slate-400">
                              {record.note}
                            </Text>
                          ) : null}
                        </View>
                      </AppCard>
                    );
                  })}
                </View>
              ))
            ) : (
              <EmptyState
                emptyText={
                  records.length
                    ? 'No attendance records match this filter.'
                    : 'No attendance records yet.'
                }
              />
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}
