import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AppState,
  FlatList,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import {
  CheckCircle2,
  ReceiptText,
  Search,
  Wallet,
  X,
} from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/input';
import { KeyboardAwareView } from '@/components/ui/keyboard';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { Tabs, type TabOption } from '@/components/ui/tabs';
import { useAppData } from '@/hooks/use-appdata';
import { usePortalFees } from '@/hooks/use-portal-data';
import { formatAppNumber, getAppLocale } from '@/i18n';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import {
  buildOnlineFeePaymentPayload,
  extractFeeTransactions,
  filterFeeInvoices,
  filterFeeTransactions,
} from '@/lib/fee-helpers';
import { formatMoneyBdt, formatShortDate } from '@/lib/formatters';
import {
  groupFeeInvoicesBySession,
  isInvoicePayable,
  summarizeInvoices,
} from '@/lib/portal-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { FeeGatewayMethod, PortalFeeInvoice } from '@/types/portal';
import { FeeInvoiceCard } from './FeeInvoiceCard';
import { FeePaymentSheet } from './FeePaymentSheet';
import { FeeTransactionCard } from './FeeTransactionCard';

type FeesTab = 'invoices' | 'transactions';
type InvoiceFilter = 'due' | 'all';

const TAB_ITEMS: TabOption<FeesTab>[] = [
  { value: 'invoices', label: 'Invoices' },
  { value: 'transactions', label: 'Transactions' },
];

export default function FeesScreen() {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const user = useAuthStore((s) => s.user);
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const selectStudent = useAuthStore((s) => s.selectStudent);
  const tenant = useTenantStore((s) => s.tenant);
  const showToast = useLayoutStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<FeesTab>('invoices');
  const [search, setSearch] = useState('');
  const [invoiceFilterOverride, setInvoiceFilterOverride] = useState<InvoiceFilter | null>(null);
  const [selectedSession, setSelectedSession] = useState<string>('ALL');
  const [selectedGatewayId, setSelectedGatewayId] = useState<string | null>(null);
  const [activePayInvoice, setActivePayInvoice] = useState<PortalFeeInvoice | null>(null);
  const [payingId, setPayingId] = useState<string | null>(null);
  const pendingPaymentReturnRef = useRef(false);

  const money = (v: number) => formatMoneyBdt(v, formatAppNumber);
  const schoolName = tenant?.name ?? 'Projuktik School';
  const linkedChildren = user?.type === 'PARENT' ? user.parentProfile?.students ?? [] : [];

  const studentName = useMemo(() => {
    if (user?.type === 'PARENT') {
      const child =
        linkedChildren.find((item) => item.student.id === selectedStudentId) ??
        linkedChildren[0];
      if (child) {
        return `${child.student.firstName} ${child.student.lastName}`.trim();
      }
      return user.parentProfile?.fullName ?? 'Student';
    }
    if (user?.studentProfile) {
      return `${user.studentProfile.firstName} ${user.studentProfile.lastName}`.trim();
    }
    return 'Student';
  }, [linkedChildren, selectedStudentId, user]);

  const { data: invoices = [], isLoading, isFetching, error, refetch } = usePortalFees();

  const gatewaysQuery = useAppData<FeeGatewayMethod, 'array'>({
    key: ['portal-fee-gateways', tenant?.id ?? 'default'],
    api: apiEndpoint.portal.feeGateways,
    responseType: 'array',
  });
  const gateways = gatewaysQuery.data ?? [];

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && pendingPaymentReturnRef.current) {
        pendingPaymentReturnRef.current = false;
        showToast({ message: t('Refreshing payment status…'), type: 'info' });
        void refetch();
      }
    });
    return () => sub.remove();
  }, [refetch, showToast, t]);

  const groups = useMemo(() => groupFeeInvoicesBySession(invoices), [invoices]);
  const overallTotals = useMemo(() => summarizeInvoices(invoices), [invoices]);
  const dueCount = useMemo(
    () => invoices.filter((inv) => isInvoicePayable(inv)).length,
    [invoices],
  );
  const effectiveInvoiceFilter: InvoiceFilter =
    invoiceFilterOverride ?? (dueCount > 0 ? 'due' : 'all');

  const allTransactions = useMemo(() => extractFeeTransactions(invoices), [invoices]);
  const totalTxAmount = useMemo(
    () => Number(allTransactions.reduce((sum, tx) => sum + tx.amount, 0).toFixed(2)),
    [allTransactions],
  );
  const latestTxDate = allTransactions[0]
    ? formatShortDate(allTransactions[0].receivedAt, locale)
    : null;

  const activeSessionId =
    selectedSession === 'ALL' || groups.some((g) => g.sessionId === selectedSession)
      ? selectedSession
      : 'ALL';

  const visibleInvoices = useMemo(
    () =>
      filterFeeInvoices(invoices, {
        query: search,
        filter: effectiveInvoiceFilter,
        sessionId: activeSessionId,
      }),
    [invoices, search, effectiveInvoiceFilter, activeSessionId],
  );

  const visibleTransactions = useMemo(
    () =>
      filterFeeTransactions(allTransactions, {
        query: search,
        sessionId: activeSessionId,
      }),
    [allTransactions, search, activeSessionId],
  );

  const handleConfirmOnlinePay = useCallback(
    async (invoice: PortalFeeInvoice, gateway: FeeGatewayMethod, amount: number) => {
      setPayingId(invoice.id);
      try {
        const qs = selectedStudentId
          ? `?studentId=${encodeURIComponent(selectedStudentId)}`
          : '';
        const payload = buildOnlineFeePaymentPayload({
          paymentMethodId: gateway.id,
          amount,
          payerName: user?.parentProfile?.fullName ?? studentName,
          payerEmail: user?.email ?? null,
          payerPhone: user?.parentProfile?.phone ?? user?.phone ?? null,
        });
        const res = await apiRequest<{ checkoutUrl?: string }>(
          `${apiEndpoint.portal.payFee(invoice.id)}${qs}`,
          {
            method: 'POST',
            body: JSON.stringify(payload),
          },
        );
        if (res?.checkoutUrl) {
          pendingPaymentReturnRef.current = true;
          setActivePayInvoice(null);
          await Linking.openURL(res.checkoutUrl);
        } else {
          showToast({
            message: t('Gateway did not return checkout URL.'),
            type: 'error',
          });
        }
      } catch (err) {
        showToast({
          message:
            err instanceof Error
              ? t(err.message)
              : t('Unable to start fee payment.'),
          type: 'error',
        });
      } finally {
        setPayingId(null);
      }
    },
    [selectedStudentId, showToast, studentName, t, user],
  );

  const refreshControl = (
    <RefreshControl
      refreshing={isFetching && !isLoading}
      onRefresh={() => void refetch()}
      tintColor={PORTAL_COLORS.primary}
    />
  );

  const listStyle = {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 28,
    gap: 12,
  };

  const sessionChips =
    groups.length > 1 ? (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} className="-mx-5 px-5">
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => setSelectedSession('ALL')}
            className={`min-h-9 justify-center rounded-full border px-3.5 py-1.5 ${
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
                className={`min-h-9 justify-center rounded-full border px-3.5 py-1.5 ${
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
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    ) : null;

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader title="Fees & Tuition" />

      {linkedChildren.length > 1 ? (
        <View className="border-b border-canvas-border bg-[#fdfbf8] px-5 py-2.5 dark:border-white/10 dark:bg-[#151b2b]">
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-2">
              {linkedChildren.map((child) => {
                const active = child.student.id === selectedStudentId;
                return (
                  <Pressable
                    key={child.student.id}
                    onPress={() => selectStudent(child.student.id)}
                    className={`min-h-9 justify-center rounded-full border px-3.5 py-1.5 ${
                      active
                        ? 'border-primary bg-primary-soft dark:bg-primary/20'
                        : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        active
                          ? 'text-primary-text dark:text-primary'
                          : 'text-navy-muted dark:text-slate-300'
                      }`}
                    >
                      {child.student.firstName} {child.student.lastName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
        </View>
      ) : null}

      <View className="gap-3 px-5 pt-4">
        <View className="flex-row items-center rounded-2xl border border-canvas-border bg-white px-3.5 dark:border-white/10 dark:bg-navy-card">
          <Search size={17} color={PORTAL_COLORS.navyMuted} />
          <Input
            className="ml-2.5 h-12 flex-1 border-0 bg-transparent px-1 text-sm shadow-none dark:bg-transparent"
            placeholder="Search invoices, fee heads, receipts..."
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 ? (
            <Pressable
              onPress={() => setSearch('')}
              accessibilityRole="button"
              accessibilityLabel={t('Clear search')}
              className="h-9 w-9 items-center justify-center rounded-full active:bg-black/5 dark:active:bg-white/10"
            >
              <X size={16} color={PORTAL_COLORS.navyMuted} />
            </Pressable>
          ) : null}
        </View>

        <Tabs
          items={TAB_ITEMS}
          value={activeTab}
          onChange={setActiveTab}
          accessibilityLabel="Fees sections"
        />
      </View>

      {isLoading || error ? (
        <View className="px-5 pt-4">
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        </View>
      ) : activeTab === 'invoices' ? (
        <FlatList
          data={visibleInvoices}
          keyExtractor={(item) => item.id}
          initialNumToRender={8}
          windowSize={5}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={listStyle}
          refreshControl={refreshControl}
          ListHeaderComponent={
            invoices.length > 0 ? (
              <View className="gap-3 pb-1">
                <AppCard className="gap-3">
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                        {t('Total outstanding')}
                      </Text>
                      <Text className="mt-1 text-2xl font-bold tracking-tight text-navy dark:text-slate-100">
                        {money(overallTotals.balance)}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                        {t('Due Invoices')}: {formatAppNumber(dueCount)}
                      </Text>
                    </View>
                    <View className="h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                      <Wallet size={22} color={PORTAL_COLORS.primary} />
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

                <View className="flex-row items-center gap-2">
                  <Pressable
                    onPress={() => setInvoiceFilterOverride('due')}
                    className={`min-h-9 flex-row items-center gap-1.5 rounded-full border px-3.5 py-1.5 ${
                      effectiveInvoiceFilter === 'due'
                        ? 'border-primary bg-primary'
                        : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        effectiveInvoiceFilter === 'due'
                          ? 'text-white'
                          : 'text-navy-muted dark:text-slate-300'
                      }`}
                    >
                      {t('Due')} ({formatAppNumber(dueCount)})
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setInvoiceFilterOverride('all')}
                    className={`min-h-9 flex-row items-center gap-1.5 rounded-full border px-3.5 py-1.5 ${
                      effectiveInvoiceFilter === 'all'
                        ? 'border-primary bg-primary'
                        : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                    }`}
                  >
                    <Text
                      className={`text-xs font-semibold ${
                        effectiveInvoiceFilter === 'all'
                          ? 'text-white'
                          : 'text-navy-muted dark:text-slate-300'
                      }`}
                    >
                      {t('All')} ({formatAppNumber(invoices.length)})
                    </Text>
                  </Pressable>
                </View>

                {sessionChips}
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <FeeInvoiceCard
              invoice={item}
              studentName={studentName}
              schoolName={schoolName}
              isPaying={payingId === item.id}
              onPressPayNow={(inv) => setActivePayInvoice(inv)}
            />
          )}
          ListEmptyComponent={
            search.trim().length > 0 ? (
              <EmptyState emptyText="No matching invoices found." />
            ) : effectiveInvoiceFilter === 'due' && invoices.length > 0 ? (
              <AppCard className="items-center gap-2.5 py-8">
                <View className="h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12">
                  <CheckCircle2 size={24} color={PORTAL_COLORS.emerald} />
                </View>
                <Text className="text-sm font-bold text-navy dark:text-slate-100">
                  {t('All dues cleared')}
                </Text>
                <Pressable
                  onPress={() => setInvoiceFilterOverride('all')}
                  className="mt-1 min-h-10 justify-center rounded-full bg-primary-soft px-4 py-2 dark:bg-primary/20"
                >
                  <Text className="text-xs font-semibold text-primary-text dark:text-primary">
                    {t('View All')} ({formatAppNumber(invoices.length)})
                  </Text>
                </Pressable>
              </AppCard>
            ) : (
              <EmptyState emptyText="No fee invoices issued yet." />
            )
          }
        />
      ) : (
        <FlatList
          data={visibleTransactions}
          keyExtractor={(item) => item.id}
          initialNumToRender={10}
          windowSize={5}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={listStyle}
          refreshControl={refreshControl}
          ListHeaderComponent={
            allTransactions.length > 0 ? (
              <View className="gap-3 pb-1">
                <AppCard className="gap-3">
                  <View className="flex-row items-center justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                        {t('Total Paid')}
                      </Text>
                      <Text className="mt-1 text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400">
                        {money(totalTxAmount)}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                        {t('Transaction History')}: {formatAppNumber(allTransactions.length)}
                      </Text>
                    </View>
                    <View className="h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/12">
                      <ReceiptText size={22} color={PORTAL_COLORS.emerald} />
                    </View>
                  </View>
                  <View className="flex-row gap-2">
                    <MetricTile
                      compact
                      label="Transactions"
                      value={formatAppNumber(allTransactions.length)}
                    />
                    <MetricTile
                      compact
                      label="Latest Payment"
                      value={latestTxDate ?? '—'}
                      tone="success"
                    />
                  </View>
                </AppCard>
                {sessionChips}
              </View>
            ) : undefined
          }
          renderItem={({ item }) => (
            <FeeTransactionCard
              transaction={item}
              studentName={studentName}
              schoolName={schoolName}
            />
          )}
          ListEmptyComponent={
            <EmptyState
              emptyText={
                search.trim().length > 0
                  ? 'No matching transactions found.'
                  : 'No transactions recorded yet.'
              }
            />
          }
        />
      )}

      <FeePaymentSheet
        visible={Boolean(activePayInvoice)}
        invoice={activePayInvoice}
        studentName={studentName}
        gateways={gateways}
        gatewaysLoading={gatewaysQuery.isLoading}
        gatewaysError={gatewaysQuery.error?.message ?? null}
        onRetryGateways={() => void gatewaysQuery.refetch()}
        selectedGatewayId={selectedGatewayId}
        onSelectGateway={setSelectedGatewayId}
        isSubmitting={Boolean(activePayInvoice && payingId === activePayInvoice.id)}
        onClose={() => setActivePayInvoice(null)}
        onSubmit={(inv, gw, amount) => void handleConfirmOnlinePay(inv, gw, amount)}
      />
    </KeyboardAwareView>
  );
}
