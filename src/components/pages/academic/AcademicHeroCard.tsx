import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ArrowUpRight, Bus, Clock, Sparkles } from 'lucide-react-native';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { GradientCard } from '@/components/ui/GradientCard';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { NextClassSlotInfo } from '@/lib/formatters';
import type { PortalTimetableSlot, PortalTransportAssignment } from '@/types/portal';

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
  isParent?: boolean;
  dueFeesLabel?: string | null;
  onOpenFees?: () => void;
  attendanceSubtext?: string | null;
  transport?: PortalTransportAssignment | null;
  onOpenTransport?: () => void;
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
  isParent = false,
  dueFeesLabel = null,
  onOpenFees,
  attendanceSubtext = null,
  transport = null,
  onOpenTransport,
}: AcademicHeroCardProps) {
  const { t } = useTranslation();

  const vehicleNumber = transport?.route.vehicle?.vehicleNumber?.trim();
  const busEyebrow = vehicleNumber
    ? `${t('Next Bus')} · ${vehicleNumber}`
    : t('Next Bus');
  const busTitle = transport
    ? [transport.stop.name, transport.route.name].filter(Boolean).join(' · ')
    : '';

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
          <View className="max-w-[140px] shrink-0 rounded-full border border-white/15 bg-white/12 px-2.5 py-1">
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
            {isParent && dueFeesLabel !== null ? (
              <Pressable
                disabled={!onOpenFees}
                onPress={onOpenFees}
                accessibilityRole={onOpenFees ? 'button' : undefined}
                className="flex-1 rounded-2xl border border-white/12 bg-white/10 px-3 py-2.5 active:opacity-80"
              >
                <Text className="text-[9.5px] font-semibold uppercase tracking-wider text-slate-300">
                  {t('Due Fees')}
                </Text>
                <Text
                  numberOfLines={1}
                  style={{ fontVariant: ['tabular-nums'] }}
                  className="mt-0.5 text-lg font-bold text-orange-300"
                >
                  {dueFeesLabel}
                </Text>
              </Pressable>
            ) : (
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
            )}
          </View>
          <Text numberOfLines={1} className="text-[11px] font-medium text-slate-200">
            {attendanceSubtext
              ? attendanceSubtext
              : totalDays > 0
                ? `${attendedDays}/${totalDays} ${t('days attended')}`
                : t('No attendance records yet.')}
          </Text>
        </View>
      </View>

      {/* Live Up-Next Class & Conditional Next Bus Spotlight Bars */}
      <View className="mt-4 gap-2">
        <AnimatedPressable
          onPress={onOpenTimetable}
          accessibilityRole="button"
          scaleTo={0.985}
          className="flex-row items-center gap-3 rounded-2xl border border-white/14 bg-white/8 px-3.5 py-2.5"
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

        {transport ? (
          <AnimatedPressable
            disabled={!onOpenTransport}
            onPress={onOpenTransport}
            accessibilityRole={onOpenTransport ? 'button' : undefined}
            accessibilityLabel={t('Next Bus')}
            scaleTo={0.985}
            className="flex-row items-center gap-3 rounded-2xl border border-white/14 bg-white/8 px-3.5 py-2.5"
          >
            <View className="h-9 w-9 items-center justify-center rounded-xl border border-emerald-400/35 bg-emerald-500/15">
              <Bus size={16} color="#6ee7b7" />
            </View>
            <View className="flex-1">
              <Text numberOfLines={1} className="text-[9.5px] font-bold uppercase tracking-widest text-emerald-300">
                {busEyebrow}
              </Text>
              <Text numberOfLines={1} className="mt-0.5 text-xs font-bold text-white">
                {busTitle}
              </Text>
            </View>
            <View className="h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[#ea580c] bg-orange-500/15">
              <ArrowUpRight size={15} color="#fb923c" />
            </View>
          </AnimatedPressable>
        ) : null}
      </View>
    </GradientCard>
  );
}

export const AcademicHeroCard = React.memo(AcademicHeroCardComponent);
