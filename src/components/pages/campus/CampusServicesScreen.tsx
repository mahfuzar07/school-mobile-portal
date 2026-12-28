import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import {
  BedDouble,
  BookOpen,
  Bus,
  Phone,
  Utensils,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/tabs';
import { usePortalCampusServices, usePortalTransportLive } from '@/hooks/use-portal-data';
import { communicationEvents } from '@/lib/communicationEvents';
import { LiveBusMapCard } from './LiveBusMapCard';
import { formatShortDate } from '@/lib/formatters';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { formatAppNumber, getAppLocale } from '@/i18n';

type CampusTab = 'library' | 'transport' | 'hostel';

function formatDate(value: string | null) {
  return formatShortDate(value, getAppLocale()) ?? '—';
}

export default function CampusServicesScreen() {
  const { t } = useTranslation();
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const campusInitialTab = useMobileNavigationStore((s) => s.campusInitialTab);
  const [tab, setTab] = useState<CampusTab>(campusInitialTab);

  useEffect(() => {
    setTab(campusInitialTab);
  }, [campusInitialTab]);
  const { data, isLoading, isFetching, error, refetch } = usePortalCampusServices();
  const transportLiveQuery = usePortalTransportLive(tab === 'transport');

  useEffect(() => {
    if (tab !== 'transport') return;
    const offLocation = communicationEvents.on('transport:location', () => {
      void transportLiveQuery.refetch();
    });
    const timer = setInterval(() => {
      void transportLiveQuery.refetch();
    }, 45_000);
    return () => {
      offLocation();
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab]);

  const loans = data?.libraryLoans ?? [];
  const transport = data?.transport ?? null;
  const bed = data?.hostel?.bedAssignment ?? null;
  const meal = data?.hostel?.mealPlanAssignment ?? null;

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Campus Services"
        onBackPress={() => goBack(userType)}
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        <Tabs
          items={[
            { value: 'library', label: 'Library' },
            { value: 'transport', label: 'Transport' },
            { value: 'hostel', label: 'Hostel' },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel="Campus services"
        />

        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        ) : tab === 'library' ? (
          loans.length ? (
            loans.map((loan) => {
              const isOverdue =
                loan.status === 'ISSUED' &&
                !Number.isNaN(new Date(loan.dueDate).getTime()) &&
                new Date(loan.dueDate).getTime() < Date.now();
              return (
                <AppCard key={loan.id} className="gap-2">
                  <View className="flex-row items-start gap-3">
                    <View className="h-10 w-10 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                      <BookOpen size={18} color={PORTAL_COLORS.primary} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-navy dark:text-slate-100">
                        {loan.copy.book.title}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                        {loan.copy.book.author ?? t('Library book')} · #{loan.copy.barcode}
                      </Text>
                    </View>
                    <StatusBadge
                      label={isOverdue ? 'OVERDUE' : loan.status}
                      tone={
                        isOverdue
                          ? 'danger'
                          : loan.status === 'RETURNED'
                            ? 'success'
                            : 'info'
                      }
                    />
                  </View>
                  <View className="flex-row justify-between rounded-xl bg-canvas px-3 py-2 dark:bg-white/5">
                    <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                      {t('Issued')}: {formatDate(loan.issuedAt)}
                    </Text>
                    <Text className="text-[11px] font-semibold text-navy dark:text-slate-200">
                      {t('Due')}: {formatDate(loan.dueDate)}
                    </Text>
                  </View>
                  {loan.fines.length > 0 ? (
                    <View className="gap-1 rounded-xl bg-rose-500/10 p-2.5">
                      {loan.fines.map((fine) => (
                        <Text
                          key={fine.id}
                          className="text-[11px] font-semibold text-rose-700 dark:text-rose-300"
                        >
                          {t('Fine')}: ৳{formatAppNumber(Number(fine.amount || 0))} · {fine.status}
                        </Text>
                      ))}
                    </View>
                  ) : null}
                </AppCard>
              );
            })
          ) : (
            <EmptyState emptyText="No library books currently recorded." />
          )
        ) : tab === 'transport' ? (
          transport ? (
            <View className="gap-3">
              <AppCard className="gap-3">
              <View className="flex-row items-center gap-3">
                <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                  <Bus size={20} color={PORTAL_COLORS.primary} />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {transport.route.name}
                  </Text>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {t('Route')} {transport.route.code} · {t('Stop')}: {transport.stop.name}
                  </Text>
                </View>
              </View>
              {transport.route.vehicle ? (
                <View className="gap-2 rounded-2xl bg-canvas p-3 dark:bg-white/5">
                  <Text className="text-xs font-semibold text-navy dark:text-slate-100">
                    {transport.route.vehicle.vehicleType} · {transport.route.vehicle.vehicleNumber}
                  </Text>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {t('Registration')}: {transport.route.vehicle.registrationNumber}
                  </Text>
                  {transport.route.vehicle.assignedDriver ? (
                    <View className="flex-row items-center justify-between pt-1">
                      <Text className="text-xs text-navy dark:text-slate-200">
                        {t('Driver')}:{' '}
                        {[
                          transport.route.vehicle.assignedDriver.firstName,
                          transport.route.vehicle.assignedDriver.lastName,
                        ]
                          .filter(Boolean)
                          .join(' ')}
                      </Text>
                      {transport.route.vehicle.assignedDriver.officialPhone ? (
                        <Pressable
                          onPress={() => {
                            const phone = transport.route.vehicle?.assignedDriver?.officialPhone;
                            if (phone) void Linking.openURL(`tel:${phone}`);
                          }}
                          className="flex-row items-center gap-1 rounded-full bg-primary px-3 py-1.5"
                        >
                          <Phone size={12} color="#ffffff" />
                          <Text className="text-[11px] font-bold text-white">
                            {t('Call')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}
            </AppCard>
              <LiveBusMapCard
                vehicleLabel={
                  transport.route.vehicle
                    ? `${transport.route.vehicle.vehicleNumber} · ${transport.route.name}`
                    : transport.route.name
                }
                location={
                  transportLiveQuery.data?.route?.vehicle?.location ??
                  transport.route.vehicle?.location ??
                  null
                }
                refreshing={transportLiveQuery.isFetching}
                onRefresh={() => void transportLiveQuery.refetch()}
              />
            </View>
          ) : (
            <EmptyState emptyText="No school transport route is assigned." />
          )
        ) : bed || meal ? (
          <View className="gap-3">
            {bed ? (
              <AppCard className="gap-2.5">
                <View className="flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                    <BedDouble size={20} color={PORTAL_COLORS.primary} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-navy dark:text-slate-100">
                      {bed.bed.room.building.name}
                    </Text>
                    <Text className="text-xs text-navy-muted dark:text-slate-400">
                      {t('Room')} {bed.bed.room.roomNumber} · {t('Bed')} {bed.bed.bedLabel}
                    </Text>
                  </View>
                </View>
                {bed.note ? (
                  <Text className="text-xs text-navy-muted dark:text-slate-300">{bed.note}</Text>
                ) : null}
              </AppCard>
            ) : null}
            {meal ? (
              <AppCard className="gap-2.5">
                <View className="flex-row items-center gap-3">
                  <View className="h-11 w-11 items-center justify-center rounded-2xl bg-amber-500/12">
                    <Utensils size={20} color={PORTAL_COLORS.amber} />
                  </View>
                  <View className="flex-1">
                    <Text className="text-sm font-bold text-navy dark:text-slate-100">
                      {meal.mealPlan.name}
                    </Text>
                    {meal.mealPlan.monthlyCharge != null ? (
                      <Text className="text-xs text-navy-muted dark:text-slate-400">
                        ৳{formatAppNumber(Number(meal.mealPlan.monthlyCharge))}/{t('month')}
                      </Text>
                    ) : null}
                  </View>
                </View>
                <View className="flex-row flex-wrap gap-1.5">
                  {meal.mealPlan.hasBreakfast ? <StatusBadge label="Breakfast" tone="success" /> : null}
                  {meal.mealPlan.hasLunch ? <StatusBadge label="Lunch" tone="success" /> : null}
                  {meal.mealPlan.hasDinner ? <StatusBadge label="Dinner" tone="success" /> : null}
                  {meal.mealPlan.hasSnacks ? <StatusBadge label="Snacks" tone="info" /> : null}
                </View>
              </AppCard>
            ) : null}
          </View>
        ) : (
          <EmptyState emptyText="No hostel room or meal plan is assigned." />
        )}
      </ScrollView>
    </View>
  );
}
