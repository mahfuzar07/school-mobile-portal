import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { Input } from '@/components/ui/input';
import { KeyboardAwareView } from '@/components/ui/keyboard';
import { formatAppNumber } from '@/i18n';
import { validateOnlinePaymentAmount } from '@/lib/fee-helpers';
import { formatMoneyBdt } from '@/lib/formatters';
import { getInvoiceTotals } from '@/lib/portal-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { FeeGatewayMethod, PortalFeeInvoice } from '@/types/portal';

interface FeePaymentSheetProps {
  visible: boolean;
  invoice: PortalFeeInvoice | null;
  studentName: string;
  gateways: FeeGatewayMethod[];
  gatewaysLoading: boolean;
  gatewaysError: string | null;
  onRetryGateways: () => void;
  selectedGatewayId: string | null;
  onSelectGateway: (gatewayId: string) => void;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (invoice: PortalFeeInvoice, gateway: FeeGatewayMethod, amount: number) => void;
}

export function FeePaymentSheet({
  visible,
  invoice,
  studentName,
  gateways,
  gatewaysLoading,
  gatewaysError,
  onRetryGateways,
  selectedGatewayId,
  onSelectGateway,
  isSubmitting,
  onClose,
  onSubmit,
}: FeePaymentSheetProps) {
  const { t } = useTranslation();
  const money = (v: number) => formatMoneyBdt(v, formatAppNumber);
  const totals = useMemo(
    () => (invoice ? getInvoiceTotals(invoice) : { billed: 0, paid: 0, balance: 0 }),
    [invoice],
  );
  const [amountInput, setAmountInput] = useState(() =>
    totals.balance > 0 ? totals.balance.toFixed(2) : '',
  );
  const [lastInvoiceKey, setLastInvoiceKey] = useState(
    `${invoice?.id ?? ''}:${totals.balance.toFixed(2)}`,
  );

  const currentKey = `${invoice?.id ?? ''}:${totals.balance.toFixed(2)}`;
  if (currentKey !== lastInvoiceKey) {
    setLastInvoiceKey(currentKey);
    setAmountInput(totals.balance > 0 ? totals.balance.toFixed(2) : '');
  }

  const activeGateway =
    gateways.find((g) => g.id === selectedGatewayId) ?? gateways[0] ?? null;

  const amountCheck = useMemo(
    () => validateOnlinePaymentAmount(amountInput, totals.balance),
    [amountInput, totals.balance],
  );

  const canSubmit =
    Boolean(invoice && activeGateway && amountCheck.valid) && !isSubmitting;

  return (
    <Modal
      visible={visible && Boolean(invoice)}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <KeyboardAwareView className="flex-1 justify-end bg-black/50">
        <Pressable
          className="flex-1"
          onPress={() => {
            if (!isSubmitting) onClose();
          }}
          accessibilityRole="button"
          accessibilityLabel={t('Close')}
        />
        <View className="max-h-[88%] rounded-t-3xl border-t border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card">
          <View className="items-center pt-2.5">
            <View className="h-1 w-10 rounded-full bg-slate-300 dark:bg-white/20" />
          </View>

          <View className="flex-row items-center justify-between border-b border-canvas-border px-5 pb-3 pt-3 dark:border-white/10">
            <View className="flex-1 pr-3">
              <Text className="text-base font-bold text-navy dark:text-slate-100">
                {t('Select Payment Method')}
              </Text>
              {invoice ? (
                <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                  {invoice.invoiceNumber} · {invoice.academicSession.name}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={() => {
                if (!isSubmitting) onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel={t('Close')}
              className="h-11 w-11 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10"
            >
              <X size={20} color={PORTAL_COLORS.navyMuted} />
            </Pressable>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 16 }}
          >
            {invoice ? (
              <View className="gap-2 rounded-2xl border border-canvas-border bg-canvas p-3.5 dark:border-white/10 dark:bg-navy-dark">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-xs text-navy-muted dark:text-slate-400">
                    {t('Student')}
                  </Text>
                  <Text numberOfLines={1} className="max-w-[65%] text-xs font-semibold text-navy dark:text-slate-100">
                    {studentName}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-xs text-navy-muted dark:text-slate-400">
                    {t('Billed')} / {t('Paid')}
                  </Text>
                  <Text className="text-xs font-medium text-navy dark:text-slate-200">
                    {money(totals.billed)} / {money(totals.paid)}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between border-t border-canvas-border pt-2 dark:border-white/10">
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {t('Payable Amount')}
                  </Text>
                  <Text className="text-base font-bold text-rose-600 dark:text-rose-400">
                    {money(totals.balance)}
                  </Text>
                </View>
              </View>
            ) : null}

            <View className="gap-2">
              <View className="flex-row items-center justify-between">
                <Text className="text-xs font-bold text-navy dark:text-slate-100">
                  {t('Payment Amount')}
                </Text>
                <Pressable
                  onPress={() => setAmountInput(totals.balance.toFixed(2))}
                  accessibilityRole="button"
                  accessibilityLabel={t('Full Due')}
                  className="rounded-full bg-primary-soft px-3 py-1 dark:bg-primary/20"
                >
                  <Text className="text-[11px] font-semibold text-primary-text dark:text-primary">
                    {t('Full Due')} ({money(totals.balance)})
                  </Text>
                </Pressable>
              </View>
              <Input
                value={amountInput}
                onChangeText={setAmountInput}
                keyboardType="decimal-pad"
                placeholder="0.00"
                editable={!isSubmitting}
                className="h-12 text-base font-bold"
              />
              {!amountCheck.valid && amountCheck.errorKey ? (
                <Text className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {t(amountCheck.errorKey)}
                </Text>
              ) : null}
            </View>

            <View className="gap-2.5">
              <Text className="text-xs font-bold text-navy dark:text-slate-100">
                {t('Select Payment Method')}
              </Text>

              {gatewaysLoading ? (
                <View className="items-center gap-2 rounded-2xl border border-canvas-border bg-canvas py-6 dark:border-white/10 dark:bg-navy-dark">
                  <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
                </View>
              ) : gateways.length === 0 ? (
                <View className="gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5">
                  <View className="flex-row items-start gap-2.5">
                    <AlertCircle size={18} color={PORTAL_COLORS.amber} />
                    <Text className="flex-1 text-xs leading-5 text-navy dark:text-slate-200">
                      {gatewaysError
                        ? t(gatewaysError)
                        : t('Online payment is not enabled by your school yet. Please contact the school accounts office.')}
                    </Text>
                  </View>
                  {gatewaysError ? (
                    <Pressable
                      onPress={onRetryGateways}
                      accessibilityRole="button"
                      className="self-start rounded-xl bg-amber-500/20 px-3 py-1.5"
                    >
                      <Text className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                        {t('Retry')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              ) : (
                <View className="gap-2">
                  {gateways.map((gw) => {
                    const selected = gw.id === activeGateway?.id;
                    return (
                      <Pressable
                        key={gw.id}
                        disabled={isSubmitting}
                        onPress={() => onSelectGateway(gw.id)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        className={`min-h-14 flex-row items-center justify-between gap-3 rounded-2xl border p-3.5 ${
                          selected
                            ? 'border-primary bg-primary-soft/60 dark:bg-primary/15'
                            : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                        }`}
                      >
                        <View className="flex-1 gap-0.5">
                          <View className="flex-row items-center gap-2">
                            <Text className="text-sm font-bold text-navy dark:text-slate-100">
                              {gw.name}
                            </Text>
                            {gw.provider ? (
                              <View className="rounded-full bg-white/80 px-2 py-0.5 dark:bg-white/10">
                                <Text className="text-[10px] font-semibold uppercase text-navy-muted dark:text-slate-300">
                                  {gw.provider}
                                </Text>
                              </View>
                            ) : null}
                          </View>
                          {gw.instructions ? (
                            <Text className="text-[11px] leading-4 text-navy-muted dark:text-slate-400">
                              {gw.instructions}
                            </Text>
                          ) : null}
                        </View>
                        {selected ? (
                          <CheckCircle2 size={20} color={PORTAL_COLORS.primary} />
                        ) : (
                          <View className="h-5 w-5 rounded-full border-2 border-slate-300 dark:border-white/25" />
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>

            <View className="flex-row items-center gap-2 px-1">
              <ShieldCheck size={14} color={PORTAL_COLORS.emerald} />
              <Text className="flex-1 text-[11px] text-navy-muted dark:text-slate-400">
                {t('Secure online payment powered by your school payment gateway.')}
              </Text>
            </View>

            <Pressable
              disabled={!canSubmit}
              onPress={() => {
                if (invoice && activeGateway && amountCheck.valid) {
                  onSubmit(invoice, activeGateway, amountCheck.amount);
                }
              }}
              accessibilityRole="button"
              className={`min-h-12 flex-row items-center justify-center gap-2 rounded-2xl px-4 py-3 ${
                canSubmit ? 'bg-primary active:opacity-85' : 'bg-slate-300 dark:bg-white/10'
              }`}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <CreditCard size={16} color="#ffffff" />
              )}
              <Text className="text-sm font-bold text-white">
                {isSubmitting
                  ? t('Opening Checkout…')
                  : activeGateway
                    ? t('Pay ৳{{amount}} via {{gateway}}', {
                        amount: formatAppNumber(amountCheck.valid ? amountCheck.amount : totals.balance),
                        gateway: activeGateway.name,
                      })
                    : t('Pay Now')}
              </Text>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAwareView>
    </Modal>
  );
}
