import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { FileText } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatAppNumber } from '@/i18n';
import { formatMoneyBdt } from '@/lib/formatters';
import type { FeeSessionGroup } from '@/lib/portal-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';

function MiniTotal({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: 'success' | 'danger';
}) {
  const { t } = useTranslation();
  const color =
    tone === 'success'
      ? 'text-emerald-700 dark:text-emerald-300'
      : tone === 'danger'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-navy dark:text-slate-100';
  return (
    <View className="flex-1 gap-0.5 rounded-2xl bg-canvas p-2.5 dark:bg-white/5">
      <Text className="text-[9.5px] font-semibold uppercase tracking-wider text-navy-muted dark:text-slate-400">
        {t(label)}
      </Text>
      <Text numberOfLines={1} className={`text-xs font-bold ${color}`}>
        {value}
      </Text>
    </View>
  );
}

export const FeeSessionSummaryCard = React.memo(function FeeSessionSummaryCard({
  group,
}: {
  group: FeeSessionGroup;
}) {
  const { t } = useTranslation();
  const money = (v: number) => formatMoneyBdt(v, formatAppNumber);

  return (
    <AppCard className="gap-3">
      <View className="flex-row items-center justify-between gap-3">
        <View className="flex-1 flex-row items-center gap-2.5">
          <View className="h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
            <FileText size={19} color={PORTAL_COLORS.primary} />
          </View>
          <View className="flex-1">
            <Text className="text-[9.5px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
              {t('Session')}
            </Text>
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {group.sessionName}
            </Text>
          </View>
        </View>
        <StatusBadge
          label={group.totals.balance > 0 ? 'Due' : 'Cleared'}
          tone={group.totals.balance > 0 ? 'warning' : 'success'}
        />
      </View>

      <View className="flex-row gap-2">
        <MiniTotal label="Billed" value={money(group.totals.billed)} />
        <MiniTotal label="Paid" value={money(group.totals.paid)} tone="success" />
        <MiniTotal
          label="Balance"
          value={money(group.totals.balance)}
          tone={group.totals.balance > 0 ? 'danger' : 'success'}
        />
      </View>

      {group.feeHeads.length ? (
        <View className="gap-2.5 rounded-2xl bg-canvas p-3 dark:bg-white/5">
          <View className="flex-row items-center gap-1.5">
            <View className="h-1.5 w-1.5 rounded-full bg-primary" />
            <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
              {t('Tuition & fee breakdown')}
            </Text>
          </View>
          {group.feeHeads.map((head) => {
            const share =
              group.totals.billed > 0
                ? Math.round((head.amount / group.totals.billed) * 100)
                : 0;
            const isTuition = /tuition/i.test(head.name);
            return (
              <View key={head.name} className="gap-1">
                <View className="flex-row items-center justify-between gap-2">
                  <Text
                    numberOfLines={1}
                    className={`flex-1 text-[11px] ${
                      isTuition
                        ? 'font-bold text-navy dark:text-slate-100'
                        : 'font-medium text-navy-muted dark:text-slate-300'
                    }`}
                  >
                    {head.name}
                  </Text>
                  <Text className="text-[11px] font-bold text-navy dark:text-slate-100">
                    {money(head.amount)}
                  </Text>
                </View>
                <View className="h-1.5 w-full overflow-hidden rounded-full bg-primary/10">
                  <View
                    className={`h-full rounded-full ${isTuition ? 'bg-primary' : 'bg-sky-500/70'}`}
                    style={{ width: `${Math.max(share, 2)}%` }}
                  />
                </View>
              </View>
            );
          })}
        </View>
      ) : null}
    </AppCard>
  );
});
