import React, { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ChevronRight, Wallet } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { useAppData } from '@/hooks/use-appdata';
import { usePortalFees } from '@/hooks/use-portal-data';
import { formatAppNumber } from '@/i18n';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatMoneyBdt } from '@/lib/formatters';
import { groupFeeInvoicesBySession, summarizeInvoices } from '@/lib/portal-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { FeeGatewayMethod, PortalFeeInvoice } from '@/types/portal';
import { FeeInvoiceCard } from './FeeInvoiceCard';
import { FeeSessionSummaryCard } from './FeeSessionSummaryCard';

type FeeRowItem =
  | { kind: 'summary'; id: string; group: ReturnType<typeof groupFeeInvoicesBySession>[number] }
  | { kind: 'invoice'; id: string; invoice: PortalFeeInvoice };

export default function FeesScreen() {
  const { t } = useTranslation();
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const showToast = useLayoutStore((s) => s.showToast);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(null);

  const money = (v: number) => formatMoneyBdt(v, formatAppNumber);
  const { data: invoices = [], isLoading, isFetching, error, refetch } = usePortalFees();

  const gatewaysQuery = useAppData<FeeGatewayMethod, 'array'>({
    key: 'portal-fee-gateways',
    api: apiEndpoint.portal.feeGateways,
    responseType: 'array',
  });
  const gateways = gatewaysQuery.data ?? [];
  const defaultGateway =
    gateways.find((g) => g.id === selectedGatewayId) ?? gateways[0];

  const groups = useMemo(() => groupFeeInvoicesBySession(invoices), [invoices]);
  const overallTotals = useMemo(() => summarizeInvoices(invoices), [invoices]);

  const activeSessionId =
    selectedSession === 'ALL'
      ? 'ALL'
      : selectedSession && groups.some((g) => g.sessionId === selectedSession)
        ? selectedSession
        : groups[0]?.sessionId ?? 'ALL';

  const rows = useMemo<FeeRowItem[]>(() => {
    const visible =
      activeSessionId === 'ALL'
        ? groups
        : groups.filter((g) => g.sessionId === activeSessionId);
    const out: FeeRowItem[] = [];
    for (const group of visible) {
      out.push({ kind: 'summary', id: `sum-${group.sessionId}`, group });
      for (const invoice of group.invoices) {
        out.push({ kind: 'invoice', id: invoice.id, invoice });
      }
    }
    return out;
  }, [groups, activeSessionId]);

  const handleOnlinePay = useCallback(
    async (invoiceId: string, balance: number) => {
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
    },
    [defaultGateway, selectedStudentId, showToast, t],
  );

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Fees & Tuition"
        subtitle="Session-wise tuition, invoices & online payment"
      />

      {isLoading || error ? (
        <View className="px-5 pt-4">
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(item) => item.id}
          initialNumToRender={8}
          windowSize={5}
          contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 16, paddingBottom: 28, gap: 14 }}
          refreshControl={
            <RefreshControl
              refreshing={isFetching && !isLoading}
              onRefresh={() => void refetch()}
              tintColor={PORTAL_COLORS.primary}
            />
          }
          ListHeaderComponent={
            invoices.length ? (
              <View className="gap-4 pb-1">
                <AppCard className="gap-3.5">
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                        {t('Total outstanding')}
                      </Text>
                      <Text className="mt-1 text-3xl font-bold tracking-tight text-navy dark:text-slate-100">
                        {money(overallTotals.balance)}
                      </Text>
                      <Text className="mt-1 text-[11px] text-navy-muted dark:text-slate-400">
                        {t('Across all academic sessions')}
                      </Text>
                    </View>
                    <View className="h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                      <Wallet size={25} color={PORTAL_COLORS.primary} />
                    </View>
                  </View>
                  <View className="flex-row gap-2">
                    <MetricTile compact label="Total billed" value={money(overallTotals.billed)} />
                    <MetricTile compact label="Total paid" value={money(overallTotals.paid)} tone="success" />
                    <MetricTile
                      compact
                      label="Balance due"
                      value={money(overallTotals.balance)}
                      tone={overallTotals.balance > 0 ? 'danger' : 'success'}
                    />
                  </View>
                </AppCard>

                <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
                  <View className="flex-row gap-2">
                    <Pressable
                      onPress={() => setSelectedSession('ALL')}
                      className={`rounded-full border px-3.5 py-2 ${
                        activeSessionId === 'ALL'
                          ? 'border-primary bg-primary'
                          : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          activeSessionId === 'ALL' ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                        }`}
                      >
                        {t('All sessions')}
                      </Text>
                    </Pressable>
                    {groups.map((group) => {
                      const active = activeSessionId === group.sessionId;
                      return (
                        <Pressable
                          key={group.sessionId}
                          onPress={() => setSelectedSession(group.sessionId)}
                          className={`flex-row items-center gap-1.5 rounded-full border px-3.5 py-2 ${
                            active
                              ? 'border-primary bg-primary'
                              : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                          }`}
                        >
                          <Text
                            className={`text-xs font-semibold ${
                              active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                            }`}
                          >
                            {group.sessionName}
                          </Text>
                          <Text className={`text-[10px] font-bold ${active ? 'text-white/80' : 'text-primary'}`}>
                            {money(group.totals.balance)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            ) : undefined
          }
          renderItem={({ item }) =>
            item.kind === 'summary' ? (
              <FeeSessionSummaryCard group={item.group} />
            ) : (
              <FeeInvoiceCard
                invoice={item.invoice}
                gateways={gateways}
                selectedGateway={defaultGateway}
                isPaying={payingId === item.invoice.id}
                onSelectGateway={setSelectedGatewayId}
                onPayOnline={(id, balance) => void handleOnlinePay(id, balance)}
              />
            )
          }
          ListEmptyComponent={<EmptyState emptyText="No fee invoices issued yet." />}
          ListFooterComponent={
            invoices.length ? (
              <View className="flex-row items-center justify-center gap-1 pt-2">
                <ChevronRight size={12} color={PORTAL_COLORS.navyMuted} />
                <Text className="text-[10px] text-navy-muted dark:text-slate-500">
                  {t('Fees are managed by your school and shown session-wise.')}
                </Text>
              </View>
            ) : undefined
          }
        />
      )}
    </View>
  );
}
