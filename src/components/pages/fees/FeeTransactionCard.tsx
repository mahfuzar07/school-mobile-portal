import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, Share, View } from 'react-native';
import { CreditCard, ReceiptText, Share2 } from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { AppCard } from '@/components/ui/AppCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatAppNumber, getAppLocale } from '@/i18n';
import {
  formatTransactionReceiptShareText,
  type FeeTransactionItem,
} from '@/lib/fee-helpers';
import { formatDateTime, formatMoneyBdt } from '@/lib/formatters';
import { PORTAL_COLORS } from '@/theme/tokens';

interface FeeTransactionCardProps {
  transaction: FeeTransactionItem;
  studentName: string;
  schoolName: string;
}

export const FeeTransactionCard = React.memo(function FeeTransactionCard({
  transaction,
  studentName,
  schoolName,
}: FeeTransactionCardProps) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const money = (v: number) => formatMoneyBdt(v, formatAppNumber);
  const paidDate = formatDateTime(transaction.receivedAt, locale) ?? transaction.receivedAt;

  return (
    <AppCard className="gap-3">
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 flex-row items-start gap-2.5">
          <View
            className={`mt-0.5 h-10 w-10 items-center justify-center rounded-2xl ${
              transaction.isOnline ? 'bg-sky-500/12' : 'bg-emerald-500/12'
            }`}
          >
            {transaction.isOnline ? (
              <CreditCard size={18} color={PORTAL_COLORS.sky} />
            ) : (
              <ReceiptText size={18} color={PORTAL_COLORS.emerald} />
            )}
          </View>
          <View className="flex-1">
            <Text numberOfLines={1} className="text-sm font-bold text-navy dark:text-slate-100">
              #{transaction.receiptNumber}
            </Text>
            <Text numberOfLines={1} className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
              {paidDate}
            </Text>
          </View>
        </View>

        <View className="items-end gap-1">
          <Text className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
            {money(transaction.amount)}
          </Text>
          <StatusBadge
            label={transaction.isOnline ? 'Online' : 'Manual'}
            tone={transaction.isOnline ? 'info' : 'success'}
          />
        </View>
      </View>

      <View className="gap-1.5 rounded-2xl bg-canvas p-3 dark:bg-white/5">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
            {t('Invoice')}
          </Text>
          <Text numberOfLines={1} className="text-[11px] font-semibold text-navy dark:text-slate-100">
            {transaction.invoiceNumber} · {transaction.academicSessionName}
          </Text>
        </View>

        <View className="flex-row items-center justify-between gap-2">
          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
            {t('Payment Method')}
          </Text>
          <Text numberOfLines={1} className="text-[11px] font-semibold text-navy dark:text-slate-100">
            {transaction.paymentMethodLabel}
          </Text>
        </View>

        {transaction.transactionRef ? (
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[11px] text-navy-muted dark:text-slate-400">
              {t('Transaction ID')}
            </Text>
            <Text
              numberOfLines={1}
              selectable
              className="max-w-[60%] text-[11px] font-bold text-navy dark:text-slate-100"
            >
              {transaction.transactionRef}
            </Text>
          </View>
        ) : null}

        {transaction.feeHeads.length > 0 ? (
          <View className="flex-row items-start justify-between gap-2 border-t border-canvas-border pt-1.5 dark:border-white/10">
            <Text className="text-[11px] text-navy-muted dark:text-slate-400">
              {t('Fee Heads')}
            </Text>
            <Text
              numberOfLines={2}
              className="max-w-[65%] text-right text-[11px] font-medium text-navy dark:text-slate-200"
            >
              {transaction.feeHeads.join(', ')}
            </Text>
          </View>
        ) : null}
      </View>

      <View className="flex-row items-center justify-between">
        <Text numberOfLines={1} className="flex-1 text-[11px] text-navy-muted dark:text-slate-400">
          {transaction.schoolClassName}
        </Text>
        <Pressable
          onPress={() =>
            void Share.share({
              message: formatTransactionReceiptShareText(
                transaction,
                studentName,
                schoolName,
              ),
            }).catch(() => undefined)
          }
          accessibilityRole="button"
          accessibilityLabel={t('Share Receipt')}
          hitSlop={4}
          className="min-h-10 flex-row items-center gap-1.5 rounded-full bg-emerald-500/12 px-3.5 py-2 active:opacity-80"
        >
          <Share2 size={13} color={PORTAL_COLORS.emerald} />
          <Text className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
            {t('Share Receipt')}
          </Text>
        </Pressable>
      </View>
    </AppCard>
  );
});
