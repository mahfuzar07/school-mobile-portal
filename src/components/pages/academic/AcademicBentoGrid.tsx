import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import {
  Award,
  BookOpen,
  ChevronRight,
  ClipboardList,
  Clock,
  Timer,
} from 'lucide-react-native';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { SectionHeading } from '@/components/ui/SectionHeading';
import {
  ACADEMIC_RECORD_ROUTES,
  STUDENT_MODULES,
} from '@/config/modules.config';
import { CARD_SHADOW, MODULE_ACCENTS } from '@/theme/designSystem';
import { useThemeStore } from '@/stores/useThemeStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { AppRoute } from '@/stores/useMobileNavigationStore';

interface AcademicBentoGridProps {
  homeworkTotal: number;
  homeworkPending: number;
  homeworkDonePct: number;
  latestGpa: string;
  latestGrade: string | null;
  upcomingExamsCount?: number;
  quizzesOpen: number;
  todayClassesCount: number;
  materialsEnabled: boolean;
  onNavigate: (route: AppRoute) => void;
}

function AcademicBentoGridComponent({
  homeworkTotal,
  homeworkPending,
  homeworkDonePct,
  latestGpa,
  latestGrade,
  upcomingExamsCount = 0,
  quizzesOpen,
  todayClassesCount,
  materialsEnabled,
  onNavigate,
}: AcademicBentoGridProps) {
  const { t } = useTranslation();
  const isDark = useThemeStore((s) => s.isDark);
  const cardShadow = isDark ? CARD_SHADOW.darkSubtle : CARD_SHADOW.subtle;

  const recordModules = STUDENT_MODULES.filter((m) =>
    ACADEMIC_RECORD_ROUTES.includes(m.route),
  );

  return (
    <View className="gap-5">
      {/* Learning & Performance — Balanced 2×2 Bento Grid */}
      <View className="gap-2.5">
        <SectionHeading
          title="Learning & Performance"
          subtitle="Jump straight into your school work"
        />

        {/* Row 1: Homework + Exam Results */}
        <View className="flex-row gap-3">
          <AnimatedPressable
            onPress={() => onNavigate('homework')}
            accessibilityRole="button"
            accessibilityLabel={t('Homework')}
            className="flex-1"
          >
            <View
              className="gap-3 rounded-[20px] border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-[#182034]"
              style={cardShadow}
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className={`h-10 w-10 items-center justify-center rounded-2xl ${MODULE_ACCENTS.amber.iconBg}`}>
                  <ClipboardList size={20} color={MODULE_ACCENTS.amber.iconColor} strokeWidth={2.2} />
                </View>
                <View className={`rounded-full px-2.5 py-0.5 ${homeworkPending > 0 ? MODULE_ACCENTS.amber.badgeBg : MODULE_ACCENTS.emerald.badgeBg}`}>
                  <Text className={`text-[10px] font-bold ${homeworkPending > 0 ? MODULE_ACCENTS.amber.badgeText : MODULE_ACCENTS.emerald.badgeText}`}>
                    {homeworkPending > 0 ? `${homeworkPending} ${t('due')}` : t('All done')}
                  </Text>
                </View>
              </View>
              <View className="gap-0.5">
                <Text numberOfLines={1} className="text-[14px] font-bold text-navy dark:text-slate-100">
                  {t('Homework')}
                </Text>
                <Text numberOfLines={1} className="text-[11px] text-navy-muted dark:text-slate-400">
                  {homeworkTotal > 0 ? `${homeworkDonePct}% ${t('completed')}` : t('No tasks yet')}
                </Text>
              </View>
              <View className="h-1.5 w-full overflow-hidden rounded-full bg-amber-500/15">
                <View
                  className="h-full rounded-full bg-amber-500"
                  style={{ width: `${homeworkTotal > 0 ? homeworkDonePct : 0}%` }}
                />
              </View>
            </View>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => onNavigate('results')}
            accessibilityRole="button"
            accessibilityLabel={t('Exam Results')}
            className="flex-1"
          >
            <View
              className="flex-1 justify-between gap-3 rounded-[20px] border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-[#182034]"
              style={cardShadow}
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className={`h-10 w-10 items-center justify-center rounded-2xl ${MODULE_ACCENTS.orange.iconBg}`}>
                  <Award size={20} color={MODULE_ACCENTS.orange.iconColor} strokeWidth={2.2} />
                </View>
                <View className={`rounded-full px-2.5 py-0.5 ${MODULE_ACCENTS.orange.badgeBg}`}>
                  <Text className={`text-[10px] font-bold ${MODULE_ACCENTS.orange.badgeText}`}>
                    {upcomingExamsCount > 0
                      ? `${upcomingExamsCount} ${t('upcoming')}`
                      : latestGrade ?? t('View')}
                  </Text>
                </View>
              </View>
              <View className="gap-0.5">
                <Text numberOfLines={1} className="text-[14px] font-bold text-navy dark:text-slate-100">
                  {t('Exams & Results')}
                </Text>
                <Text numberOfLines={1} className="text-[11px] text-navy-muted dark:text-slate-400">
                  {latestGpa !== '—' ? `${t('GPA')} ${latestGpa}` : t('Routines & marksheet')}
                </Text>
              </View>
              <View className="h-1.5" />
            </View>
          </AnimatedPressable>
        </View>

        {/* Row 2: Quizzes + Class Routine */}
        <View className="flex-row gap-3">
          <AnimatedPressable
            onPress={() => onNavigate('quizzes')}
            accessibilityRole="button"
            accessibilityLabel={t('Quizzes')}
            className="flex-1"
          >
            <View
              className="gap-3 rounded-[20px] border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-[#182034]"
              style={cardShadow}
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className={`h-10 w-10 items-center justify-center rounded-2xl ${MODULE_ACCENTS.violet.iconBg}`}>
                  <Timer size={20} color={MODULE_ACCENTS.violet.iconColor} strokeWidth={2.2} />
                </View>
                <View className={`rounded-full px-2.5 py-0.5 ${MODULE_ACCENTS.violet.badgeBg}`}>
                  <Text className={`text-[10px] font-bold ${MODULE_ACCENTS.violet.badgeText}`}>
                    {quizzesOpen > 0 ? `${quizzesOpen} ${t('open')}` : t('View')}
                  </Text>
                </View>
              </View>
              <View className="gap-0.5">
                <Text numberOfLines={1} className="text-[14px] font-bold text-navy dark:text-slate-100">
                  {t('Quizzes')}
                </Text>
                <Text numberOfLines={1} className="text-[11px] text-navy-muted dark:text-slate-400">
                  {t('Practice & scores')}
                </Text>
              </View>
            </View>
          </AnimatedPressable>

          <AnimatedPressable
            onPress={() => onNavigate('timetable')}
            accessibilityRole="button"
            accessibilityLabel={t('Class Routine')}
            className="flex-1"
          >
            <View
              className="gap-3 rounded-[20px] border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-[#182034]"
              style={cardShadow}
            >
              <View className="flex-row items-center justify-between gap-2">
                <View className={`h-10 w-10 items-center justify-center rounded-2xl ${MODULE_ACCENTS.indigo.iconBg}`}>
                  <Clock size={20} color={MODULE_ACCENTS.indigo.iconColor} strokeWidth={2.2} />
                </View>
                <View className={`rounded-full px-2.5 py-0.5 ${MODULE_ACCENTS.indigo.badgeBg}`}>
                  <Text className={`text-[10px] font-bold ${MODULE_ACCENTS.indigo.badgeText}`}>
                    {todayClassesCount > 0 ? `${todayClassesCount} ${t('today')}` : t('View')}
                  </Text>
                </View>
              </View>
              <View className="gap-0.5">
                <Text numberOfLines={1} className="text-[14px] font-bold text-navy dark:text-slate-100">
                  {t('Class Routine')}
                </Text>
                <Text numberOfLines={1} className="text-[11px] text-navy-muted dark:text-slate-400">
                  {t('Weekly timetable')}
                </Text>
              </View>
            </View>
          </AnimatedPressable>
        </View>

        {/* Full-width Study Materials row */}
        {materialsEnabled ? (
          <AnimatedPressable
            onPress={() => onNavigate('learning')}
            accessibilityRole="button"
            accessibilityLabel={t('Study Materials')}
          >
            <View
              className="flex-row items-center gap-3.5 rounded-[20px] border border-canvas-border bg-white px-4 py-3.5 dark:border-white/10 dark:bg-[#182034]"
              style={cardShadow}
            >
              <View className={`h-10 w-10 items-center justify-center rounded-2xl ${MODULE_ACCENTS.cyan.iconBg}`}>
                <BookOpen size={20} color={MODULE_ACCENTS.cyan.iconColor} strokeWidth={2.2} />
              </View>
              <View className="flex-1">
                <Text numberOfLines={1} className="text-[14px] font-bold text-navy dark:text-slate-100">
                  {t('Study Materials & Syllabus')}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                  {t('Class notes, videos & syllabus progress')}
                </Text>
              </View>
              <ChevronRight size={17} color={PORTAL_COLORS.navyMuted} />
            </View>
          </AnimatedPressable>
        ) : null}
      </View>

      {/* Grouped Records & Requests Dock */}
      <View className="gap-2.5">
        <SectionHeading title="Records & Requests" />
        <View
          className="overflow-hidden rounded-[20px] border border-canvas-border bg-white dark:border-white/10 dark:bg-[#182034]"
          style={cardShadow}
        >
          {recordModules.map((mod, idx) => {
            const accent = MODULE_ACCENTS[mod.accent];
            const isLast = idx === recordModules.length - 1;
            return (
              <Pressable
                key={mod.route}
                onPress={() => onNavigate(mod.route)}
                accessibilityRole="button"
                accessibilityLabel={t(mod.label)}
                className={`min-h-[62px] flex-row items-center gap-3.5 px-4 py-3 active:bg-canvas dark:active:bg-white/5 ${
                  isLast ? '' : 'border-b border-canvas-border/80 dark:border-white/10'
                }`}
              >
                <View className={`h-10 w-10 items-center justify-center rounded-2xl ${accent.iconBg}`}>
                  <mod.Icon size={19} color={accent.iconColor} strokeWidth={2.2} />
                </View>
                <View className="flex-1">
                  <Text className="text-[13.5px] font-bold text-navy dark:text-slate-100">
                    {t(mod.label)}
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                    {t(mod.subtitle)}
                  </Text>
                </View>
                <ChevronRight size={16} color={PORTAL_COLORS.navyMuted} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export const AcademicBentoGrid = React.memo(AcademicBentoGridComponent);
