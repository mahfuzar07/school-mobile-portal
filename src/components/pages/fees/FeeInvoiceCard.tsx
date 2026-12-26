import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Share, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { CheckCircle2, CreditCard, Share2 } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatAppNumber, getAppLocale } from '@/i18n';
import { formatFeeReceiptShareText } from '@/lib/advanced-helpers';
import {
  formatMoneyBdt,
  formatShortDate,
  toneForInvoiceStatus,
} from '@/lib/formatters';
import { getInvoiceTotals, isInvoicePayable } from '@/lib/portal-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { FeeGatewayMethod, PortalFeeInvoice } from '@/types/portal';

interface FeeInvoiceCardProps {
  invoice: PortalFeeInvoice;
  gateways: FeeGatewayMethod[];
  selectedGateway: FeeGatewayMethod | undefined;
  isPaying: boolean;
  onSelectGateway: (gatewayId: string) => void;
  onPayOnline: (invoiceId: string, balance: number) => void;
}

export const FeeInvoiceCard = React.memo(function FeeInvoiceCard({
  invoice,
  gateways,
  selectedGateway,
  isPaying,
  onSelectGateway,
  onPayOnline,
}: FeeInvoiceCardProps) {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const user = useAuthStore((s) => s.user);
  const tenant = useTenantStore((s) => s.tenant);
  const money = (v: number) => formatMoneyBdt(v, formatAppNumber);
  const totals = getInvoiceTotals(invoice);
  const canPayOnline = Boolean(selectedGateway) && isInvoicePayable(invoice);
  const issueDate = formatShortDate(invoice.issueDate ?? invoice.issuedAt, locale);
  const studentName = user?.studentProfile
    ? `${user.studentProfile.firstName} ${user.studentProfile.lastName}`.trim()
    : user?.parentProfile?.fullName ?? 'Student';

  return (
    <AppCard className="gap-2.5">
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
        <StatusBadge label={invoice.status} tone={toneForInvoiceStatus(invoice.status)} />
      </View>

      {invoice.lines.length ? (
        <View className="gap-1.5 rounded-2xl bg-canvas p-3 dark:bg-white/5">
          {invoice.lines.map((line) => (
            <View key={line.id} className="flex-row items-center justify-between gap-2">
              <View className="flex-1">
                <Text numberOfLines={1} className="text-[11px] font-semibold text-navy dark:text-slate-200">
                  {line.feeTypeName}
                </Text>
                <Text className="text-[9.5px] text-navy-muted dark:text-slate-400">
                  {t('Due')} {formatShortDate(line.dueDate, locale)}
                </Text>
              </View>
              <Text className="text-[11px] font-bold text-navy dark:text-slate-100">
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
        <View className="flex-row items-center justify-between">
          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
            {t('Paid')}
            {invoice.receipts.length ? ` (${invoice.receipts.length} ${t('receipts')})` : ''}
          </Text>
          <Text className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            {money(totals.paid)}
          </Text>
        </View>
        <View className="flex-row items-center justify-between">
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

      {invoice.status !== 'CANCELLED' && totals.balance <= 0 ? (
        <View className="flex-row items-center justify-center gap-1.5 rounded-2xl bg-emerald-500/10 py-2">
          <CheckCircle2 size={14} color={PORTAL_COLORS.emerald} />
          <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
            {t('Fully paid')}
          </Text>
        </View>
      ) : null}

      {invoice.receipts.length > 0 ? (
        <View className="gap-1.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
              {t('Payment receipts')}
            </Text>
            <Pressable
              onPress={() =>
                void Share.share({
                  message: formatFeeReceiptShareText(
                    invoice,
                    studentName,
                    tenant?.name ?? 'Projuktik School',
                  ),
                }).catch(() => undefined)
              }
              className="flex-row items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1"
            >
              <Share2 size={11} color={PORTAL_COLORS.emerald} />
              <Text className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                {t('Share Receipt')}
              </Text>
            </Pressable>
          </View>
          {invoice.receipts.map((receipt) => (
            <View key={receipt.id} className="flex-row items-center justify-between gap-2">
              <View className="flex-1">
                <Text className="text-[11px] font-semibold text-navy dark:text-slate-100">
                  #{receipt.receiptNumber}
                </Text>
                <Text className="text-[10px] text-navy-muted dark:text-slate-400">
                  {receipt.paymentMethod} · {formatShortDate(receipt.receivedAt, locale)}
                </Text>
              </View>
              <Text className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                {money(Number(receipt.amount || 0))}
              </Text>
            </View>
          ))}
        </View>
      ) : null}

      {canPayOnline && selectedGateway ? (
        <View className="gap-2 pt-0.5">
          {gateways.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-1.5">
                {gateways.map((gw) => {
                  const active = gw.id === selectedGateway.id;
                  return (
                    <Pressable
                      key={gw.id}
                      onPress={() => onSelectGateway(gw.id)}
                      className={`rounded-full border px-3 py-1.5 ${
                        active
                          ? 'border-primary bg-primary-soft dark:bg-primary/20'
                          : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold ${
                          active
                            ? 'text-primary-text dark:text-primary'
                            : 'text-navy-muted dark:text-slate-300'
                        }`}
                      >
                        {gw.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          ) : null}
          <Pressable
            disabled={isPaying}
            onPress={() => onPayOnline(invoice.id, totals.balance)}
            accessibilityRole="button"
            className="flex-row items-center justify-center gap-1.5 rounded-2xl bg-primary py-3 active:opacity-85"
          >
            <CreditCard size={15} color="#ffffff" />
            <Text className="text-xs font-bold text-white">
              {isPaying
                ? t('Opening Checkout…')
                : t('Pay ৳{{amount}} via {{gateway}}', {
                    amount: formatAppNumber(totals.balance),
                    gateway: selectedGateway.name,
                  })}
            </Text>
          </Pressable>
        </View>
      ) : null}
    </AppCard>
  );
});
