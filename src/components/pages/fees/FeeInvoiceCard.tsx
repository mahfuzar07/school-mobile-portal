import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, Share, View } from 'react-native';
import { CheckCircle2, CreditCard, Share2 } from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { AppCard } from '@/components/ui/AppCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatAppNumber, getAppLocale } from '@/i18n';
import { formatFeeReceiptShareText } from '@/lib/advanced-helpers';
import { getNearestInvoiceDueDate } from '@/lib/fee-helpers';
import {
  formatMoneyBdt,
  formatShortDate,
  toneForInvoiceStatus,
} from '@/lib/formatters';
import {
  getInvoiceAdjustmentTotal,
  getInvoiceTotals,
  isInvoicePayable,
} from '@/lib/portal-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalFeeInvoice } from '@/types/portal';

interface FeeInvoiceCardProps {
  invoice: PortalFeeInvoice;
  studentName: string;
  schoolName: string;
  isPaying: boolean;
  onPressPayNow: (invoice: PortalFeeInvoice) => void;
}

export const FeeInvoiceCard = React.memo(function FeeInvoiceCard({
  invoice,
  studentName,
  schoolName,
  isPaying,
  onPressPayNow,
}: FeeInvoiceCardProps) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const money = (v: number) => formatMoneyBdt(v, formatAppNumber);
  const totals = getInvoiceTotals(invoice);
  const adjustmentTotal = getInvoiceAdjustmentTotal(invoice);
  const payable = isInvoicePayable(invoice);
  const dueInfo = getNearestInvoiceDueDate(invoice);
  const issueDate = formatShortDate(invoice.issueDate ?? invoice.issuedAt, locale);

  return (
    <AppCard className="gap-3">
      <View className="flex-row items-start justify-between gap-2">
        <View className="flex-1">
          <Text className="text-sm font-bold text-navy dark:text-slate-100">
            {invoice.invoiceNumber}
          </Text>
          <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
            {invoice.academicSession.name} · {invoice.schoolClass.name}
            {issueDate ? ` · ${issueDate}` : ''}
          </Text>
        </View>
        <View className="items-end gap-1">
          <StatusBadge label={invoice.status} tone={toneForInvoiceStatus(invoice.status)} />
          {dueInfo?.isOverdue ? <StatusBadge label="Overdue" tone="danger" /> : null}
        </View>
      </View>

      {invoice.lines.length > 0 ? (
        <View className="gap-2 rounded-2xl bg-canvas p-3 dark:bg-white/5">
          <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t('Invoice Details')}
          </Text>
          {invoice.lines.map((line) => (
            <View key={line.id} className="flex-row items-center justify-between gap-2">
              <View className="flex-1">
                <Text
                  numberOfLines={1}
                  className="text-xs font-semibold text-navy dark:text-slate-200"
                >
                  {line.feeTypeName}
                </Text>
                <Text className="text-[10px] text-navy-muted dark:text-slate-400">
                  {t('Due')} {formatShortDate(line.dueDate, locale)}
                </Text>
              </View>
              <Text className="text-xs font-bold text-navy dark:text-slate-100">
                {money(Number(line.amount || 0))}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      <View className="gap-1.5 border-t border-canvas-border pt-2.5 dark:border-white/10">
        <View className="flex-row items-center justify-between">
          <Text className="text-[11px] text-navy-muted dark:text-slate-400">{t('Billed')}</Text>
          <Text className="text-xs font-semibold text-navy dark:text-slate-200">
            {money(totals.billed)}
          </Text>
        </View>
        {adjustmentTotal > 0 ? (
          <View className="flex-row items-center justify-between">
            <Text className="text-[11px] text-navy-muted dark:text-slate-400">
              {t('Waiver / Adjustment')}
            </Text>
            <Text className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              -{money(adjustmentTotal)}
            </Text>
          </View>
        ) : null}
        <View className="flex-row items-center justify-between">
          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
            {t('Paid')}
            {invoice.receipts.length ? ` (${invoice.receipts.length})` : ''}
          </Text>
          <Text className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {money(totals.paid)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between pt-0.5">
          <Text className="text-xs font-bold text-navy dark:text-slate-100">{t('Balance')}</Text>
          <Text
            className={`text-sm font-bold ${
              totals.balance > 0
                ? 'text-rose-600 dark:text-rose-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {money(totals.balance)}
          </Text>
        </View>
      </View>

      {payable ? (
        <Pressable
          disabled={isPaying}
          onPress={() => onPressPayNow(invoice)}
          accessibilityRole="button"
          accessibilityLabel={t('Pay Now')}
          className="min-h-11 flex-row items-center justify-center gap-2 rounded-2xl bg-primary px-4 py-3 active:opacity-85"
        >
          {isPaying ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <CreditCard size={16} color="#ffffff" />
          )}
          <Text className="text-xs font-bold text-white">
            {isPaying
              ? t('Opening Checkout…')
              : `${t('Pay Now')} · ${money(totals.balance)}`}
          </Text>
        </Pressable>
      ) : invoice.status !== 'CANCELLED' && totals.balance <= 0 ? (
        <View className="flex-row items-center justify-between gap-2 rounded-2xl bg-emerald-500/10 px-3.5 py-2.5">
          <View className="flex-row items-center gap-1.5">
            <CheckCircle2 size={15} color={PORTAL_COLORS.emerald} />
            <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
              {t('Fully paid')}
            </Text>
          </View>
          {invoice.receipts.length > 0 ? (
            <Pressable
              onPress={() =>
                void Share.share({
                  message: formatFeeReceiptShareText(invoice, studentName, schoolName),
                }).catch(() => undefined)
              }
              accessibilityRole="button"
              accessibilityLabel={t('Share Receipt')}
              hitSlop={4}
              className="flex-row items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1.5"
            >
              <Share2 size={12} color={PORTAL_COLORS.emerald} />
              <Text className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                {t('Share Receipt')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </AppCard>
  );
});
