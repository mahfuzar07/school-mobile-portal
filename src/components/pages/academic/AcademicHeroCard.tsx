import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ArrowUpRight, Clock, Sparkles } from 'lucide-react-native';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { GradientCard } from '@/components/ui/GradientCard';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { NextClassSlotInfo } from '@/lib/formatters';
import type { PortalTimetableSlot } from '@/types/portal';

interface AcademicHeroCardProps {
  classLabel: string | null;
  attendancePercent: number;
  attendedDays: number;
  totalDays: number;
  latestGpa: string;
  latestGrade: string | null;
  pendingTasks: number;
  nextClass: NextClassSlotInfo<PortalTimetableSlot> | null;
  onOpenTimetable: () => void;
  onOpenAttendance: () => void;
  onOpenResults?: () => void;
  onOpenPending?: () => void;
}

function AcademicHeroCardComponent({
  classLabel,
  attendancePercent,
  attendedDays,
  totalDays,
  latestGpa,
  latestGrade,
  pendingTasks,
  nextClass,
  onOpenTimetable,
  onOpenAttendance,
  onOpenResults,
  onOpenPending,
}: AcademicHeroCardProps) {
  const { t } = useTranslation();

  return (
    <GradientCard variant="heroNavy" className="p-5">
      {/* Top row: eyebrow + class pill */}
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-1.5">
          <Sparkles size={13} color={PORTAL_COLORS.primaryLight} />
          <Text className="text-[10px] font-bold uppercase tracking-widest text-orange-300">
            {t('Academic Overview')}
          </Text>
        </View>
        {classLabel ? (
          <View className="max-w-[130px] shrink-0 rounded-full border border-white/15 bg-white/12 px-2.5 py-1">
            <Text numberOfLines={1} className="text-[10.5px] font-semibold text-white">
              {classLabel}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Main row: SVG Attendance Ring + KPI stack */}
      <View className="mt-4 flex-row items-center gap-4">
        <AnimatedPressable
          onPress={onOpenAttendance}
          accessibilityRole="button"
          accessibilityLabel={t('Attendance')}
          scaleTo={0.95}
        >
          <ProgressRing
            percent={totalDays > 0 ? attendancePercent : 0}
            size={88}
            strokeWidth={7.5}
            trackColor="rgba(251, 146, 60, 0.26)"
            fillColor={attendancePercent >= 75 ? PORTAL_COLORS.emerald : '#fb923c'}
            label={totalDays > 0 ? `${attendancePercent}%` : '0%'}
            sublabel={t('Attend')}
          />
        </AnimatedPressable>

        <View className="flex-1 gap-2.5">
          <View className="flex-row gap-2">
            <Pressable
              disabled={!onOpenResults}
              onPress={onOpenResults}
              accessibilityRole={onOpenResults ? 'button' : undefined}
              className="flex-1 rounded-2xl border border-white/12 bg-white/10 px-3 py-2.5 active:opacity-80"
            >
              <Text className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-300">
                {t('Latest GPA')}
              </Text>
              <View className="mt-0.5 flex-row items-baseline gap-1.5">
                <Text
                  style={{ fontVariant: ['tabular-nums'] }}
                  className="text-lg font-bold text-white"
                >
                  {latestGpa}
                </Text>
                {latestGrade ? (
                  <Text className="text-[10.5px] font-bold text-emerald-300">
                    {latestGrade}
                  </Text>
                ) : null}
              </View>
            </Pressable>
            <Pressable
              disabled={!onOpenPending}
              onPress={onOpenPending}
              accessibilityRole={onOpenPending ? 'button' : undefined}
              className="flex-1 rounded-2xl border border-white/12 bg-white/10 px-3 py-2.5 active:opacity-80"
            >
              <Text className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-300">
                {t('Pending')}
              </Text>
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="mt-0.5 text-lg font-bold text-orange-300"
              >
                {pendingTasks}
              </Text>
            </Pressable>
          </View>
          <Text className="text-[11px] font-medium text-slate-200">
            {totalDays > 0
              ? `${attendedDays}/${totalDays} ${t('days attended')}`
              : t('No attendance records yet.')}
          </Text>
        </View>
      </View>

      {/* Live Up-Next Class Spotlight Bar */}
      <AnimatedPressable
        onPress={onOpenTimetable}
        accessibilityRole="button"
        scaleTo={0.985}
        className="mt-4 flex-row items-center gap-3 rounded-2xl border border-white/14 bg-white/8 px-3.5 py-2.5"
      >
        <View className="h-9 w-9 items-center justify-center rounded-xl border border-orange-400/35 bg-orange-500/15">
          <Clock size={16} color="#fb923c" />
        </View>
        <View className="flex-1">
          <Text className="text-[9.5px] font-bold uppercase tracking-widest text-orange-300">
            {nextClass
              ? nextClass.isOngoing
                ? t('Ongoing now')
                : t('Up next')
              : t("Today's Routine")}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 text-xs font-bold text-white">
            {nextClass
              ? `${nextClass.slot.schoolSubject.name} · ${nextClass.slot.startTime.slice(0, 5)}–${nextClass.slot.endTime.slice(0, 5)}`
              : t('No more classes today')}
          </Text>
        </View>
        <View className="h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#ea580c] bg-orange-500/15">
          <ArrowUpRight size={15} color="#fb923c" />
        </View>
      </AnimatedPressable>
    </GradientCard>
  );
}

export const AcademicHeroCard = React.memo(AcademicHeroCardComponent);
