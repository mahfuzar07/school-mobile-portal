import { requireOptionalNativeModule } from 'expo';
import React, { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { ExternalLink, MapPin, Navigation, Radio, RefreshCw } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import {
  buildGoogleMapsUrl,
  buildOsmMapHtml,
  formatGpsUpdatedAgo,
  isValidGpsCoords,
} from '@/lib/phase-c-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { VehicleLiveLocation } from '@/types/portal';

type WebViewComponentType = React.ComponentType<{
  ref?: React.Ref<{ injectJavaScript?: (script: string) => void }>;
  originWhitelist?: string[];
  source: { html: string };
  javaScriptEnabled?: boolean;
  domStorageEnabled?: boolean;
  style?: Record<string, unknown>;
}>;

let resolvedWebView: WebViewComponentType | null | undefined;
function loadWebViewComponent(): WebViewComponentType | null {
  if (resolvedWebView !== undefined) return resolvedWebView;
  try {
    if (!requireOptionalNativeModule('RNCWebViewModule')) {
      resolvedWebView = null;
      return null;
    }
    const mod = require('react-native-webview') as { WebView?: WebViewComponentType };
    resolvedWebView = mod.WebView ?? null;
  } catch {
    resolvedWebView = null;
  }
  return resolvedWebView;
}

interface LiveBusMapCardProps {
  vehicleLabel: string;
  location: VehicleLiveLocation | null | undefined;
  refreshing: boolean;
  onRefresh: () => void;
}

export function LiveBusMapCard({
  vehicleLabel,
  location,
  refreshing,
  onRefresh,
}: LiveBusMapCardProps) {
  const { t } = useTranslation();
  const webViewRef = useRef<{ injectJavaScript?: (script: string) => void }>(null);
  const WebViewComponent = useMemo(() => loadWebViewComponent(), []);
  const hasCoords = Boolean(
    location && isValidGpsCoords(location.latitude, location.longitude),
  );

  const initialHtml = useMemo(() => {
    if (!hasCoords || !location) return '';
    return buildOsmMapHtml(location.latitude, location.longitude, vehicleLabel);
    // Keep initial WebView document stable; subsequent pings pan smoothly via JS injection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCoords, vehicleLabel]);

  useEffect(() => {
    if (!hasCoords || !location || !webViewRef.current?.injectJavaScript) return;
    const escaped = vehicleLabel.replaceAll("'", "\\'");
    webViewRef.current.injectJavaScript(
      `window.updateBusPosition && window.updateBusPosition(${Number(location.latitude).toFixed(6)}, ${Number(location.longitude).toFixed(6)}, '${escaped}'); true;`,
    );
  }, [hasCoords, location, vehicleLabel]);

  return (
    <AppCard className="gap-3">
      <View className="flex-row items-center justify-between gap-2">
        <View className="flex-row items-center gap-2">
          <Radio size={15} color={hasCoords ? PORTAL_COLORS.emerald : PORTAL_COLORS.navyMuted} />
          <Text className="text-xs font-bold text-navy dark:text-slate-100">
            {t('Live Bus GPS')}
          </Text>
        </View>
        <View className="flex-row items-center gap-2">
          <StatusBadge
            label={hasCoords ? 'LIVE' : 'WAITING'}
            tone={hasCoords ? 'success' : 'warning'}
          />
          <Pressable
            disabled={refreshing}
            onPress={onRefresh}
            accessibilityRole="button"
            accessibilityLabel={t('Refresh location')}
            className="h-8 w-8 items-center justify-center rounded-full bg-primary-soft dark:bg-white/10"
          >
            <RefreshCw size={13} color={PORTAL_COLORS.primary} />
          </Pressable>
        </View>
      </View>

      {hasCoords && location ? (
        <>
          {WebViewComponent ? (
            <View className="h-56 overflow-hidden rounded-2xl border border-canvas-border dark:border-white/10">
              <WebViewComponent
                ref={webViewRef}
                originWhitelist={['*']}
                source={{ html: initialHtml }}
                javaScriptEnabled
                domStorageEnabled
                style={{ flex: 1 }}
              />
            </View>
          ) : (
            <View className="items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/35 bg-primary-soft/60 px-4 py-6 dark:bg-primary/10">
              <MapPin size={22} color={PORTAL_COLORS.primary} />
              <Text className="text-center text-xs font-semibold text-navy dark:text-slate-200">
                {t('Interactive map requires the v1.1.0 native app build.')}
              </Text>
            </View>
          )}

          <View className="flex-row flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2.5 dark:bg-white/5">
            <View className="gap-0.5">
              <Text
                style={{ fontVariant: ['tabular-nums'] }}
                className="text-xs font-bold text-navy dark:text-slate-100"
              >
                {location.latitude.toFixed(5)}, {location.longitude.toFixed(5)}
              </Text>
              <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                {formatGpsUpdatedAgo(location.recordedAt)}
                {location.speedKmh != null
                  ? ` · ${Math.round(location.speedKmh)} km/h`
                  : ''}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                void Linking.openURL(
                  buildGoogleMapsUrl(location.latitude, location.longitude),
                )
              }
              className="flex-row items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 active:opacity-85"
            >
              <ExternalLink size={12} color="#ffffff" />
              <Text className="text-[11px] font-bold text-white">
                {t('Open Map')}
              </Text>
            </Pressable>
          </View>
        </>
      ) : (
        <View className="items-center gap-2 rounded-2xl bg-canvas px-4 py-5 dark:bg-white/5">
          <Navigation size={20} color={PORTAL_COLORS.navyMuted} />
          <Text className="text-center text-xs font-semibold text-navy dark:text-slate-200">
            {t('No live GPS signal from this bus yet.')}
          </Text>
          <Text className="text-center text-[11px] text-navy-muted dark:text-slate-400">
            {t('Ask the assigned driver to start GPS broadcasting in the app.')}
          </Text>
        </View>
      )}
    </AppCard>
  );
}
