import { requireOptionalNativeModule } from 'expo';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Bus, MapPin, Navigation, Square } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { LiveBusMapCard } from '@/components/pages/campus/LiveBusMapCard';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { DriverVehicleItem, VehicleLiveLocation } from '@/types/portal';

type ExpoLocationModule = typeof import('expo-location');

function loadExpoLocation(): ExpoLocationModule | null {
  try {
    if (!requireOptionalNativeModule('ExpoLocation')) {
      return null;
    }
    return require('expo-location') as ExpoLocationModule;
  } catch {
    return null;
  }
}

export default function DriverGpsScreen() {
  const { t } = useTranslation();
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);

  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [broadcasting, setBroadcasting] = useState(false);
  const [sendingPing, setSendingPing] = useState(false);
  const [lastLocation, setLastLocation] = useState<VehicleLiveLocation | null>(null);
  const watchRef = useRef<{ remove: () => void } | null>(null);

  const vehiclesQuery = useAppData<DriverVehicleItem, 'array'>({
    key: ['driver-my-vehicles'],
    api: apiEndpoint.staffOps.myDriverVehicles,
    responseType: 'array',
  });

  const vehicles = vehiclesQuery.data ?? [];
  const activeVehicle =
    vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0] ?? null;

  useEffect(() => {
    setLastLocation(activeVehicle?.location ?? null);
  }, [activeVehicle?.id, activeVehicle?.location]);

  useEffect(() => {
    return () => {
      watchRef.current?.remove();
      watchRef.current = null;
    };
  }, []);

  async function pushLocation(
    vehicleId: string,
    coords: {
      latitude: number;
      longitude: number;
      speed?: number | null;
      heading?: number | null;
      accuracy?: number | null;
    },
  ) {
    const speedKmh =
      coords.speed != null && coords.speed >= 0
        ? Math.round(coords.speed * 3.6 * 10) / 10
        : undefined;
    const saved = await apiRequest<VehicleLiveLocation>(
      apiEndpoint.staffOps.vehicleLocation(vehicleId),
      {
        method: 'POST',
        body: JSON.stringify({
          latitude: coords.latitude,
          longitude: coords.longitude,
          ...(speedKmh != null ? { speedKmh } : {}),
          ...(coords.heading != null && coords.heading >= 0
            ? { heading: coords.heading }
            : {}),
          ...(coords.accuracy != null && coords.accuracy >= 0
            ? { accuracyMeters: coords.accuracy }
            : {}),
        }),
      },
    );
    setLastLocation(saved);
  }

  async function sendSinglePing() {
    if (!activeVehicle) return;
    const loc = loadExpoLocation();
    if (!loc) {
      showToast({
        message: t('Location module requires the v1.1.0 native app build.'),
        type: 'error',
      });
      return;
    }
    setSendingPing(true);
    try {
      const perm = await loc.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        showToast({ message: t('Location permission denied.'), type: 'error' });
        return;
      }
      const pos = await loc.getCurrentPositionAsync({
        accuracy: loc.Accuracy.High,
      });
      await pushLocation(activeVehicle.id, pos.coords);
      showToast({ message: t('Bus location updated.'), type: 'success' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not update GPS.'),
        type: 'error',
      });
    } finally {
      setSendingPing(false);
    }
  }

  async function toggleBroadcast() {
    if (broadcasting) {
      watchRef.current?.remove();
      watchRef.current = null;
      setBroadcasting(false);
      showToast({ message: t('Live GPS sharing stopped.'), type: 'info' });
      return;
    }
    if (!activeVehicle) return;
    const loc = loadExpoLocation();
    if (!loc) {
      showToast({
        message: t('Location module requires the v1.1.0 native app build.'),
        type: 'error',
      });
      return;
    }
    try {
      const perm = await loc.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        showToast({ message: t('Location permission denied.'), type: 'error' });
        return;
      }
      const sub = await loc.watchPositionAsync(
        {
          accuracy: loc.Accuracy.Balanced,
          timeInterval: 10000,
          distanceInterval: 25,
        },
        (pos) => {
          void pushLocation(activeVehicle.id, pos.coords).catch(() => undefined);
        },
      );
      watchRef.current = sub;
      setBroadcasting(true);
      showToast({ message: t('Live GPS broadcasting started.'), type: 'success' });
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not start GPS.'),
        type: 'error',
      });
    }
  }

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Bus GPS Broadcaster"
        subtitle="Share live school bus location with families"
        onBackPress={() => goBack(userType)}
      />
      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={vehiclesQuery.isFetching && !vehiclesQuery.isLoading}
            onRefresh={() => void vehiclesQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {vehiclesQuery.isLoading ? (
          <EmptyState loading />
        ) : vehiclesQuery.isError ? (
          <EmptyState
            error={vehiclesQuery.error?.message ?? t('Could not load vehicles.')}
            onRetry={() => void vehiclesQuery.refetch()}
          />
        ) : !vehicles.length ? (
          <EmptyState emptyText="No active vehicles assigned to your account." />
        ) : (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-2">
                {vehicles.map((vehicle) => {
                  const active = vehicle.id === activeVehicle?.id;
                  return (
                    <Pressable
                      key={vehicle.id}
                      onPress={() => {
                        if (broadcasting) {
                          watchRef.current?.remove();
                          watchRef.current = null;
                          setBroadcasting(false);
                        }
                        setSelectedVehicleId(vehicle.id);
                      }}
                      className={`flex-row items-center gap-1.5 rounded-full border px-3.5 py-2 ${
                        active
                          ? 'border-primary bg-primary'
                          : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
                      }`}
                    >
                      <Bus size={13} color={active ? '#ffffff' : PORTAL_COLORS.primary} />
                      <Text
                        className={`text-xs font-semibold ${
                          active ? 'text-white' : 'text-navy dark:text-slate-200'
                        }`}
                      >
                        {vehicle.vehicleNumber}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            {activeVehicle ? (
              <>
                <AppCard className="gap-2">
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-sm font-bold text-navy dark:text-slate-100">
                      {activeVehicle.vehicleType} · {activeVehicle.vehicleNumber}
                    </Text>
                    <StatusBadge
                      label={broadcasting ? 'SHARING' : 'IDLE'}
                      tone={broadcasting ? 'success' : 'neutral'}
                    />
                  </View>
                  <Text className="text-xs text-navy-muted dark:text-slate-400">
                    {t('Registration')}: {activeVehicle.registrationNumber}
                    {activeVehicle.routes.length
                      ? ` · ${activeVehicle.routes.map((r) => r.name).join(', ')}`
                      : ''}
                  </Text>
                </AppCard>

                <View className="flex-row gap-2.5">
                  <Pressable
                    onPress={() => void toggleBroadcast()}
                    className={`flex-1 flex-row items-center justify-center gap-2 rounded-2xl py-3.5 active:opacity-85 ${
                      broadcasting ? 'bg-rose-600' : 'bg-emerald-600'
                    }`}
                  >
                    {broadcasting ? (
                      <Square size={15} color="#ffffff" />
                    ) : (
                      <Navigation size={15} color="#ffffff" />
                    )}
                    <Text className="text-xs font-bold text-white">
                      {broadcasting ? t('Stop Sharing') : t('Start Live GPS')}
                    </Text>
                  </Pressable>
                  <Pressable
                    disabled={sendingPing}
                    onPress={() => void sendSinglePing()}
                    className="flex-1 flex-row items-center justify-center gap-2 rounded-2xl border border-primary/30 bg-primary-soft py-3.5 active:opacity-85 dark:bg-primary/15"
                  >
                    {sendingPing ? (
                      <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
                    ) : (
                      <>
                        <MapPin size={15} color={PORTAL_COLORS.primary} />
                        <Text className="text-xs font-bold text-primary">
                          {t('Send Ping')}
                        </Text>
                      </>
                    )}
                  </Pressable>
                </View>

                <LiveBusMapCard
                  vehicleLabel={`${activeVehicle.vehicleNumber}`}
                  location={lastLocation}
                  refreshing={vehiclesQuery.isFetching}
                  onRefresh={() => void vehiclesQuery.refetch()}
                />
              </>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}
