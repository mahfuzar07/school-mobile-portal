import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, Text, View } from 'react-native';
import { CreditCard } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { formatAppNumber } from '@/i18n';
import type { FeeGatewayMethod, PortalFeeInvoice } from '@/types/portal';

function toneForStatus(status: PortalFeeInvoice['status']) {
  if (status === 'PAID') return 'success' as const;
  if (status === 'PARTIALLY_PAID') return 'warning' as const;
  if (status === 'CANCELLED') return 'danger' as const;
  return 'info' as const;
}

export default function FeesScreen() {
  const { t } = useTranslation();
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const showToast = useLayoutStore((s) => s.showToast);
  const [payingId, setPayingId] = useState<string | null>(null);

  const {
    data: invoices = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = useAppData<PortalFeeInvoice, 'array'>({
    key: ['portal-fees', selectedStudentId],
    api: apiEndpoint.portal.fees,
    queryParams: selectedStudentId ? { studentId: selectedStudentId } : undefined,
    responseType: 'array',
  });

  const gatewaysQuery = useAppData<FeeGatewayMethod, 'array'>({
    key: 'portal-fee-gateways',
    api: apiEndpoint.portal.feeGateways,
    responseType: 'array',
  });

  const defaultGateway = gatewaysQuery.data?.[0];

  async function handleOnlinePay(invoiceId: string, balance: number) {
    if (!defaultGateway || balance <= 0) return;
    setPayingId(invoiceId);
    try {
      const qs = selectedStudentId
        ? `?studentId=${encodeURIComponent(selectedStudentId)}`
        : '';
      const res = await apiRequest<{ checkoutUrl?: string }>(
        `${apiEndpoint.portal.payFee(invoiceId)}${qs}`,
        {
          method: 'POST',
          body: JSON.stringify({
            paymentMethodId: defaultGateway.id,
            amount: Number(balance.toFixed(2)),
          }),
        },
      );
      if (res?.checkoutUrl) {
        await Linking.openURL(res.checkoutUrl);
      } else {
        showToast({ message: t('Gateway did not return checkout URL.'), type: 'error' });
      }
    } catch (err) {
      showToast({
        message: err instanceof Error ? t(err.message) : t('Unable to start fee payment.'),
        type: 'error',
      });
    } finally {
      setPayingId(null);
    }
  }

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="School Fees"
        subtitle="Issued invoices, receipts & online fee payment"
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 24, gap: 12 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        ) : invoices.length ? (
          invoices.map((inv) => {
            const totalBilled = inv.lines.reduce(
              (sum, line) => sum + Number(line.amount),
              0,
            );
            const totalPaid = inv.receipts.reduce(
              (sum, r) => sum + Number(r.amount),
              0,
            );
            const balance = Math.max(0, totalBilled - totalPaid);
            const canPayOnline =
              Boolean(defaultGateway) &&
              balance > 0 &&
              (inv.status === 'ISSUED' || inv.status === 'PARTIALLY_PAID');

            return (
              <AppCard key={inv.id} className="gap-2.5">
                <View className="flex-row items-center justify-between">
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {inv.invoiceNumber}
                  </Text>
                  <StatusBadge label={inv.status} tone={toneForStatus(inv.status)} />
                </View>
                <Text className="text-xs text-navy-muted dark:text-slate-400">
                  {inv.academicSession.name} · {inv.schoolClass.name}
                </Text>
                <View className="flex-row justify-between border-t border-canvas-border pt-2 dark:border-white/10">
                  <Text className="text-xs text-navy-muted dark:text-slate-400">
                    {t("Billed: ৳")}{formatAppNumber(totalBilled)}
                  </Text>
                  <Text className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    {t("Paid: ৳")}{formatAppNumber(totalPaid)}
                  </Text>
                </View>
                {canPayOnline && (
                  <Pressable
                    disabled={payingId === inv.id}
                    onPress={() => void handleOnlinePay(inv.id, balance)}
                    className="mt-1 flex-row items-center justify-center gap-1.5 rounded-xl bg-primary py-2.5"
                  >
                    <CreditCard size={14} color="#ffffff" />
                    <Text className="text-xs font-semibold text-white">
                      {payingId === inv.id
                        ? t('Opening Checkout…')
                        : t('Pay ৳{{amount}} via {{gateway}}', { amount: formatAppNumber(balance), gateway: defaultGateway?.name })}
                    </Text>
                  </Pressable>
                )}
              </AppCard>
            );
          })
        ) : (
          <EmptyState emptyText="No fee invoices issued yet." />
        )}
      </ScrollView>
    </View>
  );
}
