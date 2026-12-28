import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { formatAppNumber } from '@/i18n';
import type { LinkedStudent, ParentChildSummary } from '@/types/portal';

interface ParentChildrenStripProps {
  linkedChildren: LinkedStudent[];
  summaries?: ParentChildSummary[];
  activeStudentId: string | null;
  onSelectChild: (studentId: string) => void;
}

export function ParentChildrenStrip({
  linkedChildren,
  summaries,
  activeStudentId,
  onSelectChild,
}: ParentChildrenStripProps) {
  const { t } = useTranslation();

  if (linkedChildren.length <= 1) return null;

  const summaryMap = new Map(
    (summaries ?? []).map((item) => [item.student.id, item]),
  );

  return (
    <View className="gap-2">
      <SectionHeading title="All Children Today" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
        <View className="flex-row gap-2.5">
          {linkedChildren.map(({ student, relation }) => {
            const summary = summaryMap.get(student.id);
            const active = student.id === activeStudentId;
            const statusLabel = summary?.todayStatus
              ? t(summary.todayStatus)
              : summary && summary.attendancePct !== null
                ? `${formatAppNumber(summary.attendancePct)}%`
                : '—';

            return (
              <Pressable
                key={student.id}
                onPress={() => onSelectChild(student.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`w-52 rounded-2xl border p-3 ${
                  active
                    ? 'border-primary bg-primary-soft dark:bg-primary/15'
                    : 'border-canvas-border bg-white dark:border-white/10 dark:bg-[#182034]'
                }`}
              >
                <Text numberOfLines={1} className="text-xs font-bold text-navy dark:text-slate-100">
                  {student.firstName} {student.lastName}
                </Text>
                <Text numberOfLines={1} className="mt-0.5 text-[10.5px] text-navy-muted dark:text-slate-400">
                  {summary?.classLabel ?? `${student.admissionNumber} · ${relation}`}
                </Text>
                <View className="mt-2 flex-row flex-wrap gap-1.5">
                  <Text className="rounded-full bg-emerald-500/12 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                    {statusLabel}
                  </Text>
                  <Text className="rounded-full bg-amber-500/12 px-2 py-0.5 text-[10px] font-bold text-amber-700 dark:text-amber-300">
                    HW: {summary ? formatAppNumber(summary.pendingHomeworkCount) : '—'}
                  </Text>
                  <Text className="rounded-full bg-sky-500/12 px-2 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                    {t('Due')}: {summary ? formatAppNumber(summary.openInvoiceCount) : '—'}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
