import { useTranslation } from 'react-i18next';
import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from 'react-native';
import {
  CheckCircle2,
  ChevronRight,
  CreditCard,
  FileText,
  Wallet,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { usePortalFees } from '@/hooks/use-portal-data';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  getInvoiceTotals,
  groupFeeInvoicesBySession,
  isInvoicePayable,
  summarizeInvoices,
} from '@/lib/portal-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { formatAppNumber, getAppLocale } from '@/i18n';
import type { FeeGatewayMethod, PortalFeeInvoice } from '@/types/portal';

function toneForStatus(status: PortalFeeInvoice['status']) {
  if (status === 'PAID') return 'success' as const;
  if (status === 'PARTIALLY_PAID') return 'warning' as const;
  if (status === 'CANCELLED') return 'danger' as const;
  return 'info' as const;
}

function money(value: number) {
  return `৳${formatAppNumber(value)}`;
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(getAppLocale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function MiniTotal({ label, value, tone }: { label: string; value: string; tone?: 'primary' | 'success' | 'danger' }) {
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
      <Text numberOfLines={1} className={`text-xs font-extrabold ${color}`}>
        {value}
      </Text>
    </View>
  );
}

export default function FeesScreen() {
  const { t } = useTranslation();
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const showToast = useLayoutStore((s) => s.showToast);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [selectedSession, setSelectedSession] = useState<string | null>(null);
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(null);

  const {
    data: invoices = [],
    isLoading,
    isFetching,
    error,
    refetch,
  } = usePortalFees();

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
      : selectedSession && groups.some((group) => group.sessionId === selectedSession)
        ? selectedSession
        : groups[0]?.sessionId ?? 'ALL';

  const visibleGroups = useMemo(
    () =>
      activeSessionId === 'ALL'
        ? groups
        : groups.filter((group) => group.sessionId === activeSessionId),
    [groups, activeSessionId],
  );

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
        title="Fees & Tuition"
        subtitle="Session-wise tuition, invoices & online payment"
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 26, gap: 14 }}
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
          <>
            <AppCard className="gap-3.5">
              <View className="flex-row items-center justify-between gap-3">
                <View className="flex-1">
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                    {t('Total outstanding')}
                  </Text>
                  <Text className="mt-1 text-3xl font-extrabold tracking-tight text-navy dark:text-slate-100">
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
                <MetricTile
                  compact
                  label="Total billed"
                  value={money(overallTotals.billed)}
                />
                <MetricTile
                  compact
                  label="Total paid"
                  value={money(overallTotals.paid)}
                  tone="success"
                />
                <MetricTile
                  compact
                  label="Balance due"
                  value={money(overallTotals.balance)}
                  tone={overallTotals.balance > 0 ? 'danger' : 'success'}
                />
              </View>
            </AppCard>

            <View className="gap-2">
              <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                {t('Academic session')}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="-mx-5 px-5"
              >
                <View className="flex-row gap-2">
                  <Pressable
                    onPress={() => setSelectedSession('ALL')}
                    accessibilityRole="button"
                    accessibilityState={{ selected: activeSessionId === 'ALL' }}
                    className={`rounded-full border px-3.5 py-2 ${
                      activeSessionId === 'ALL'
                        ? 'border-primary bg-primary'
                        : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        activeSessionId === 'ALL'
                          ? 'text-white'
                          : 'text-navy-muted dark:text-slate-300'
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
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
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
                        <Text
                          className={`text-[10px] font-bold ${
                            active ? 'text-white/80' : 'text-primary'
                          }`}
                        >
                          {money(group.totals.balance)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {visibleGroups.map((group) => (
              <View key={group.sessionId} className="gap-3">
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
                        <Text className="text-sm font-extrabold text-navy dark:text-slate-100">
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
                    <MiniTotal
                      label="Paid"
                      value={money(group.totals.paid)}
                      tone="success"
                    />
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
                                className={`h-full rounded-full ${
                                  isTuition ? 'bg-primary' : 'bg-sky-500/70'
                                }`}
                                style={{ width: `${Math.max(share, 2)}%` }}
                              />
                            </View>
                          </View>
                        );
                      })}
                    </View>
                  ) : null}
                </AppCard>

                {group.invoices.map((inv) => {
                  const totals = getInvoiceTotals(inv);
                  const canPayOnline =
                    Boolean(defaultGateway) && isInvoicePayable(inv);
                  const issueDate = formatDate(inv.issueDate ?? inv.issuedAt);
                  return (
                    <AppCard key={inv.id} className="gap-2.5">
                      <View className="flex-row items-start justify-between gap-2">
                        <View className="flex-1">
                          <Text className="text-sm font-extrabold text-navy dark:text-slate-100">
                            {inv.invoiceNumber}
                          </Text>
                          <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                            {inv.academicSession.name} · {inv.schoolClass.name}
                            {issueDate ? ` · ${issueDate}` : ''}
                          </Text>
                        </View>
                        <StatusBadge
                          label={inv.status}
                          tone={toneForStatus(inv.status)}
                        />
                      </View>

                      {inv.lines.length ? (
                        <View className="gap-1.5 rounded-2xl bg-canvas p-3 dark:bg-white/5">
                          {inv.lines.map((line) => (
                            <View
                              key={line.id}
                              className="flex-row items-center justify-between gap-2"
                            >
                              <View className="flex-1">
                                <Text
                                  numberOfLines={1}
                                  className="text-[11px] font-semibold text-navy dark:text-slate-200"
                                >
                                  {line.feeTypeName}
                                </Text>
                                <Text className="text-[9.5px] text-navy-muted dark:text-slate-400">
                                  {t('Due')} {formatDate(line.dueDate)}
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
                          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                            {t('Billed')}
                          </Text>
                          <Text className="text-xs font-semibold text-navy dark:text-slate-200">
                            {money(totals.billed)}
                          </Text>
                        </View>
                        <View className="flex-row items-center justify-between">
                          <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                            {t('Paid')}
                            {inv.receipts.length
                              ? ` (${inv.receipts.length} ${t('receipts')})`
                              : ''}
                          </Text>
                          <Text className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                            {money(totals.paid)}
                          </Text>
                        </View>
                        <View className="flex-row items-center justify-between">
                          <Text className="text-xs font-bold text-navy dark:text-slate-100">
                            {t('Balance')}
                          </Text>
                          <Text
                            className={`text-sm font-extrabold ${
                              totals.balance > 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {money(totals.balance)}
                          </Text>
                        </View>
                      </View>

                      {inv.status !== 'CANCELLED' && totals.balance <= 0 ? (
                        <View className="flex-row items-center justify-center gap-1.5 rounded-2xl bg-emerald-500/10 py-2">
                          <CheckCircle2 size={14} color={PORTAL_COLORS.emerald} />
                          <Text className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                            {t('Fully paid')}
                          </Text>
                        </View>
                      ) : null}

                      {inv.receipts.length > 0 ? (
                        <View className="gap-1.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                          <Text className="text-[10px] font-bold uppercase tracking-widest text-emerald-700 dark:text-emerald-300">
                            {t('Payment receipts')}
                          </Text>
                          {inv.receipts.map((receipt) => (
                            <View
                              key={receipt.id}
                              className="flex-row items-center justify-between gap-2"
                            >
                              <View className="flex-1">
                                <Text className="text-[11px] font-semibold text-navy dark:text-slate-100">
                                  #{receipt.receiptNumber}
                                </Text>
                                <Text className="text-[10px] text-navy-muted dark:text-slate-400">
                                  {receipt.paymentMethod} · {formatDate(receipt.receivedAt)}
                                </Text>
                              </View>
                              <Text className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                                {money(Number(receipt.amount || 0))}
                              </Text>
                            </View>
                          ))}
                        </View>
                      ) : null}

                      {canPayOnline && defaultGateway ? (
                        <View className="gap-2 pt-0.5">
                          {gateways.length > 1 ? (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                              <View className="flex-row gap-1.5">
                                {gateways.map((gw) => {
                                  const active = gw.id === defaultGateway.id;
                                  return (
                                    <Pressable
                                      key={gw.id}
                                      onPress={() => setSelectedGatewayId(gw.id)}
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
                            disabled={payingId === inv.id}
                            onPress={() => void handleOnlinePay(inv.id, totals.balance)}
                            accessibilityRole="button"
                            accessibilityLabel={t('Pay ৳{{amount}} via {{gateway}}', {
                              amount: formatAppNumber(totals.balance),
                              gateway: defaultGateway.name,
                            })}
                            className="flex-row items-center justify-center gap-1.5 rounded-2xl bg-primary py-3 active:opacity-85"
                          >
                            <CreditCard size={15} color="#ffffff" />
                            <Text className="text-xs font-bold text-white">
                              {payingId === inv.id
                                ? t('Opening Checkout…')
                                : t('Pay ৳{{amount}} via {{gateway}}', {
                                    amount: formatAppNumber(totals.balance),
                                    gateway: defaultGateway.name,
                                  })}
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </AppCard>
                  );
                })}
              </View>
            ))}

            <View className="flex-row items-center justify-center gap-1 pt-1">
              <ChevronRight size={12} color={PORTAL_COLORS.navyMuted} />
              <Text className="text-[10px] text-navy-muted dark:text-slate-500">
                {t('Fees are managed by your school and shown session-wise.')}
              </Text>
            </View>
          </>
        ) : (
          <EmptyState emptyText="No fee invoices issued yet." />
        )}
      </ScrollView>
    </View>
  );
}
