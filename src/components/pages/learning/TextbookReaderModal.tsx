import { requireOptionalNativeModule } from 'expo';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Download, ExternalLink, X } from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { API_ORIGIN } from '@/config/config';
import { getAppLocale } from '@/i18n';
import { downloadAndShareDocument } from '@/lib/documentDownload';
import {
  getTextbookCacheFileName,
  resolveMobilePdfViewerUrl,
  resolveMobileTextbookDownloadUrl,
  resolveMobileTextbookExternalViewUrl,
} from '@/lib/textbook-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalTextbook } from '@/types/portal';

type WebViewComponentType = React.ComponentType<{
  key?: string;
  source: { uri: string };
  style?: object;
  originWhitelist?: string[];
  mixedContentMode?: 'never' | 'always' | 'compatibility';
  thirdPartyCookiesEnabled?: boolean;
  setSupportMultipleWindows?: boolean;
  allowsFullscreenVideo?: boolean;
  javaScriptEnabled?: boolean;
  domStorageEnabled?: boolean;
  startInLoadingState?: boolean;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onError?: () => void;
  onHttpError?: (event: { nativeEvent?: { statusCode?: number } }) => void;
}>;

let CachedWebView: WebViewComponentType | null | undefined;

function getWebViewComponent(): WebViewComponentType | null {
  if (Platform.OS === 'web') return null;
  if (CachedWebView !== undefined) return CachedWebView;
  try {
    // Guard native module check so older binaries without RNCWebViewModule fall back cleanly instead of crashing.
    if (!requireOptionalNativeModule('RNCWebViewModule')) {
      CachedWebView = null;
      return null;
    }
    const mod = require('react-native-webview') as {
      WebView?: WebViewComponentType;
    };
    CachedWebView = mod?.WebView ?? null;
  } catch {
    CachedWebView = null;
  }
  return CachedWebView;
}

interface TextbookReaderModalProps {
  book: PortalTextbook | null;
  visible: boolean;
  onClose: () => void;
}

export function TextbookReaderModal({
  book,
  visible,
  onClose,
}: TextbookReaderModalProps) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);
  const isBn = getAppLocale().startsWith('bn');
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [retryKey, setRetryKey] = useState(0);

  const bookId = book?.id ?? null;

  useEffect(() => {
    if (!visible || !bookId) return;
    setLoading(true);
    setFailed(false);
  }, [visible, bookId, retryKey]);

  // Clear loading overlay after 15s so slow Google Drive previews never lock the UI.
  useEffect(() => {
    if (!visible || !bookId || !loading || failed) return;
    const timer = setTimeout(() => setLoading(false), 15_000);
    return () => clearTimeout(timer);
  }, [visible, bookId, loading, failed]);

  if (!book) return null;

  const title = isBn && book.titleBn ? book.titleBn : book.title;
  const subject = isBn && book.subjectNameBn ? book.subjectNameBn : book.subjectName;
  const viewerUrl = resolveMobilePdfViewerUrl(book, Platform.OS, API_ORIGIN);
  const downloadUrl = resolveMobileTextbookDownloadUrl(
    book.downloadUrl || book.pdfUrl,
    API_ORIGIN,
  );
  const externalViewUrl =
    resolveMobileTextbookExternalViewUrl(book, API_ORIGIN) || downloadUrl;
  const isWeb = Platform.OS === 'web';
  const WebViewComp = getWebViewComponent();

  async function handleDownload() {
    if (!book || downloading || !downloadUrl) return;
    if (Platform.OS === 'web') {
      void Linking.openURL(downloadUrl);
      return;
    }
    setDownloading(true);
    try {
      await downloadAndShareDocument({
        url: downloadUrl,
        fileName: getTextbookCacheFileName(book),
        mimeType: 'application/pdf',
        cacheFolder: 'nctb-textbooks',
      });
    } catch (err) {
      showToast({
        message:
          err instanceof Error
            ? err.message
            : t('Could not download this textbook PDF.'),
        type: 'error',
      });
    } finally {
      setDownloading(false);
    }
  }

  function handleOpenExternally() {
    if (externalViewUrl) {
      void Linking.openURL(externalViewUrl);
    }
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="fullScreen"
    >
      <SafeAreaView className="flex-1 bg-canvas dark:bg-navy-dark">
        <View className="flex-row items-center gap-2 border-b border-canvas-border bg-white px-4 py-3 dark:border-white/10 dark:bg-[#131a2b]">
          <Pressable
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('Close')}
            className="h-9 w-9 items-center justify-center rounded-xl bg-canvas active:opacity-70 dark:bg-white/10"
          >
            <X size={18} color={PORTAL_COLORS.navyMuted} />
          </Pressable>
          <View className="flex-1 px-1">
            <Text
              numberOfLines={1}
              className="text-sm font-bold text-navy dark:text-slate-100"
            >
              {title}
            </Text>
            <Text
              numberOfLines={1}
              className="text-[11px] text-navy-muted dark:text-slate-400"
            >
              {subject} · {book.classLabel} · {book.academicYear}
            </Text>
          </View>
          <Pressable
            onPress={() => void handleDownload()}
            disabled={downloading}
            accessibilityRole="button"
            accessibilityLabel={t('Download PDF')}
            className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft active:opacity-70 dark:bg-primary/15"
          >
            {downloading ? (
              <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
            ) : (
              <Download size={16} color={PORTAL_COLORS.primary} />
            )}
          </Pressable>
          <Pressable
            onPress={handleOpenExternally}
            accessibilityRole="button"
            accessibilityLabel={t('Open externally')}
            className="h-9 w-9 items-center justify-center rounded-xl bg-canvas active:opacity-70 dark:bg-white/10"
          >
            <ExternalLink size={16} color={PORTAL_COLORS.navyMuted} />
          </Pressable>
        </View>

        <View className="relative flex-1">
          {isWeb && viewerUrl ? (
            React.createElement('iframe', {
              key: `${viewerUrl}-${retryKey}`,
              src: viewerUrl,
              title,
              onLoad: () => setLoading(false),
              style: {
                width: '100%',
                height: '100%',
                border: 'none',
                backgroundColor: '#ffffff',
              },
              allow: 'autoplay; fullscreen',
            })
          ) : !WebViewComp || !viewerUrl || failed ? (
            <View className="flex-1 justify-center px-6">
              <EmptyState
                emptyText="Inline PDF preview is unavailable on this device. Tap below to download and read."
                onRetry={
                  failed
                    ? () => {
                        setRetryKey((k) => k + 1);
                      }
                    : undefined
                }
              />
              {externalViewUrl ? (
                <Pressable
                  onPress={handleOpenExternally}
                  className="mt-4 flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3 active:opacity-85"
                >
                  <ExternalLink size={16} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">
                    {t('Open externally')}
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                onPress={() => void handleDownload()}
                className="mt-2.5 flex-row items-center justify-center gap-2 rounded-2xl bg-primary-soft py-3 active:opacity-85 dark:bg-primary/15"
              >
                <Download size={16} color={PORTAL_COLORS.primary} />
                <Text className="text-xs font-bold text-primary">
                  {t('Download PDF')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <WebViewComp
              key={`${viewerUrl}-${retryKey}`}
              source={{ uri: viewerUrl }}
              style={{ flex: 1, backgroundColor: '#ffffff' }}
              originWhitelist={['https://*', 'http://*', 'about:*', 'blob:*', 'data:*']}
              mixedContentMode="compatibility"
              thirdPartyCookiesEnabled
              setSupportMultipleWindows={false}
              allowsFullscreenVideo
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState={false}
              onLoadStart={() => {
                setLoading(true);
                setFailed(false);
              }}
              onLoadEnd={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setFailed(true);
              }}
              onHttpError={(event) => {
                const code = event?.nativeEvent?.statusCode ?? 0;
                if (code >= 400) {
                  setLoading(false);
                  setFailed(true);
                }
              }}
            />
          )}
          {loading && !failed && (isWeb || (WebViewComp && viewerUrl)) ? (
            <View className="absolute inset-0 items-center justify-center bg-canvas/85 dark:bg-navy-dark/85">
              <ActivityIndicator size="large" color={PORTAL_COLORS.primary} />
              <Text className="mt-2.5 text-xs font-medium text-navy-muted dark:text-slate-300">
                {t('Loading textbook PDF...')}
              </Text>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
