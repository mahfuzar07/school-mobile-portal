import React from 'react';
import { useTranslation } from 'react-i18next';
import { Image, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ArrowRight } from 'lucide-react-native';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { GradientCard } from '@/components/ui/GradientCard';
import type { NextClassSlotInfo } from '@/lib/formatters';
import type { PortalHomeworkItem, PortalTimetableSlot } from '@/types/portal';

interface HomeSpotlightCardProps {
  isParent: boolean;
  nextClass: NextClassSlotInfo<PortalTimetableSlot> | null;
  nextHomework: PortalHomeworkItem | null;
  secondaryLabel?: string;
  onViewSchedule: () => void;
  onOpenAcademic: () => void;
  onOpenHomework: () => void;
}

function HomeSpotlightCardComponent({
  isParent,
  nextClass,
  nextHomework,
  secondaryLabel = 'Academics',
  onViewSchedule,
  onOpenAcademic,
  onOpenHomework,
}: HomeSpotlightCardProps) {
  const { t } = useTranslation();

  const showingClass = Boolean(nextClass);
  const spotlightTitle = nextClass
    ? nextClass.slot.schoolSubject.name
    : nextHomework
      ? nextHomework.title
      : isParent
        ? t('Stay Connected')
        : t('Ready to Learn?');
  const spotlightMeta = nextClass
    ? `${nextClass.slot.startTime.slice(0, 5)}–${nextClass.slot.endTime.slice(0, 5)}${
        nextClass.slot.schoolRoom ? ` · ${nextClass.slot.schoolRoom.name}` : ''
      }`
    : nextHomework
      ? `${nextHomework.schoolSubject.name}`
      : isParent
        ? t("Monitor your child's attendance, homework, results, leave requests, and fees in one place.")
        : t('Track attendance, homework, exam results, and fee invoices in one place.');

  const isLive = Boolean(nextClass?.isOngoing);

  return (
    <GradientCard variant="spotlightNavy" className="p-4">
      <View className="flex-row items-center gap-2">
        <View className="flex-1 gap-1">
          <View className="flex-row items-center gap-1.5 self-start rounded-full border border-white/15 bg-white/12 px-2.5 py-1">
            <View
              className={`h-2 w-2 rounded-full ${
                isLive ? 'bg-emerald-400' : 'bg-orange-400'
              }`}
            />
            <Text className="text-[9.5px] font-bold uppercase tracking-widest text-slate-100">
              {nextClass
                ? nextClass.isOngoing
                  ? t('Ongoing now')
                  : t('Up next')
                : nextHomework
                  ? t('Homework')
                  : isParent
                    ? t('Parent dashboard')
                    : t('Student dashboard')}
            </Text>
          </View>

          <Text
            numberOfLines={2}
            className="mt-1 text-xl font-bold tracking-tight text-white"
          >
            {spotlightTitle}
          </Text>
          <Text
            numberOfLines={2}
            className="text-[11.5px] leading-4 text-slate-200"
          >
            {spotlightMeta}
          </Text>
        </View>

        <Image
          source={require('../../../../assets/images/hero-academic-3d.png')}
          resizeMode="contain"
          className="h-[100px] w-[100px] rounded-2xl"
          accessibilityLabel={t('Academic Hub')}
        />
      </View>

      <View className="mt-3 flex-row gap-2">
        <AnimatedPressable
          onPress={showingClass ? onViewSchedule : nextHomework ? onOpenHomework : onViewSchedule}
          accessibilityRole="button"
          scaleTo={0.96}
          className="flex-row items-center gap-1.5 rounded-xl bg-[#ea580c] px-3.5 py-2.5"
        >
          <Text numberOfLines={1} className="text-xs font-bold text-white">
            {showingClass
              ? t('View Schedule')
              : nextHomework
                ? t('Open homework')
                : t('View Schedule')}
          </Text>
          <ArrowRight size={13} color="#ffffff" />
        </AnimatedPressable>
        <AnimatedPressable
          onPress={onOpenAcademic}
          accessibilityRole="button"
          scaleTo={0.96}
          className="rounded-xl border border-white/20 bg-white/12 px-3.5 py-2.5"
        >
          <Text numberOfLines={1} className="text-xs font-bold text-white">
            {t(secondaryLabel)}
          </Text>
        </AnimatedPressable>
      </View>
    </GradientCard>
  );
}

export const HomeSpotlightCard = React.memo(HomeSpotlightCardComponent);
