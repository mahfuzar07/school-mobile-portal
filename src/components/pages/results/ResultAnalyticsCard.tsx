import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';
import { TrendingUp } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { computeResultAnalytics } from '@/lib/advanced-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalExamResult } from '@/types/portal';

export function ResultAnalyticsCard({ results }: { results: PortalExamResult[] }) {
  const { t } = useTranslation();
  const analytics = useMemo(() => computeResultAnalytics(results), [results]);

  if (!analytics.trend.length) return null;

  const width = 280;
  const height = 96;
  const barGap = 12;
  const count = analytics.trend.length;
  const barWidth = Math.max(20, Math.min(38, (width - barGap * (count - 1)) / count));
  const totalWidth = count * barWidth + (count - 1) * barGap;
  const offsetX = Math.max(0, (width - totalWidth) / 2);

  return (
    <AppCard className="gap-3">
      <View className="flex-row items-center justify-between">
        <View className="flex-row items-center gap-2">
          <TrendingUp size={16} color={PORTAL_COLORS.primary} />
          <Text className="text-xs font-bold uppercase tracking-wider text-navy dark:text-slate-100">
            {t('GPA Trend & Insights')}
          </Text>
        </View>
        {analytics.avgGpa !== null ? (
          <StatusBadge label={`${t('Avg')} ${analytics.avgGpa.toFixed(2)}`} tone="info" />
        ) : null}
      </View>

      <View className="items-center rounded-2xl bg-canvas py-3 dark:bg-white/5">
        <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
          {analytics.trend.map((pt, idx) => {
            const pct = Math.max(0.08, Math.min(1, pt.gpa / 5));
            const barH = Math.round(pct * 56);
            const x = offsetX + idx * (barWidth + barGap);
            const y = 68 - barH;
            return (
              <React.Fragment key={`${pt.label}-${idx}`}>
                <Rect
                  x={x}
                  y={y}
                  width={barWidth}
                  height={barH}
                  rx={6}
                  fill={PORTAL_COLORS.primary}
                />
                <SvgText
                  x={x + barWidth / 2}
                  y={y - 5}
                  fontSize={9}
                  fontWeight="700"
                  fill={PORTAL_COLORS.navy}
                  textAnchor="middle"
                >
                  {pt.gpa.toFixed(1)}
                </SvgText>
                <SvgText
                  x={x + barWidth / 2}
                  y={84}
                  fontSize={8.5}
                  fill="#64748b"
                  textAnchor="middle"
                >
                  {pt.label}
                </SvgText>
              </React.Fragment>
            );
          })}
        </Svg>
      </View>

      {analytics.strongSubjects.length > 0 ? (
        <View className="gap-1.5">
          <Text className="text-[10.5px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            {t('Strong subjects')}
          </Text>
          <View className="flex-row flex-wrap gap-1.5">
            {analytics.strongSubjects.map((s) => (
              <StatusBadge key={s.name} label={`${s.name} (${s.avgPct}%)`} tone="success" />
            ))}
          </View>
        </View>
      ) : null}

      {analytics.needsFocusSubjects.length > 0 ? (
        <View className="gap-1.5">
          <Text className="text-[10.5px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-300">
            {t('Needs focus')}
          </Text>
          <View className="flex-row flex-wrap gap-1.5">
            {analytics.needsFocusSubjects.map((s) => (
              <StatusBadge key={s.name} label={`${s.name} (${s.avgPct}%)`} tone="danger" />
            ))}
          </View>
        </View>
      ) : null}
    </AppCard>
  );
}
