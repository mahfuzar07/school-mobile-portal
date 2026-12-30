import React, { useState } from 'react';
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
  resolveMobileTextbookPdfUrl,
} from '@/lib/textbook-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalTextbook } from '@/types/portal';

type WebViewComponentType = React.ComponentType<{
  source: { uri: string };
  style?: object;
  onLoadStart?: () => void;
  onLoadEnd?: () => void;
  onError?: () => void;
  javaScriptEnabled?: boolean;
  domStorageEnabled?: boolean;
  startInLoadingState?: boolean;
}>;

let CachedWebView: WebViewComponentType | null | undefined;

function getWebViewComponent(): WebViewComponentType | null {
  if (CachedWebView !== undefined) return CachedWebView;
  try {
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

  if (!book) return null;

  const title = isBn && book.titleBn ? book.titleBn : book.title;
  const subject = isBn && book.subjectNameBn ? book.subjectNameBn : book.subjectName;
  const viewerUrl = resolveMobilePdfViewerUrl(book, Platform.OS, API_ORIGIN);
  const downloadUrl = resolveMobileTextbookPdfUrl(
    book.downloadUrl || book.pdfUrl,
    API_ORIGIN,
  );
  const WebViewComp = getWebViewComponent();

  async function handleDownload() {
    if (!book || downloading || !downloadUrl) return;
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
            onPress={() => {
              if (downloadUrl) void Linking.openURL(downloadUrl);
            }}
            accessibilityRole="button"
            accessibilityLabel={t('Open externally')}
            className="h-9 w-9 items-center justify-center rounded-xl bg-canvas active:opacity-70 dark:bg-white/10"
          >
            <ExternalLink size={16} color={PORTAL_COLORS.navyMuted} />
          </Pressable>
        </View>

        <View className="relative flex-1">
          {!WebViewComp || !viewerUrl || failed ? (
            <View className="flex-1 justify-center px-6">
              <EmptyState
                emptyText="Inline PDF preview is unavailable on this device. Tap below to download and read."
                onRetry={
                  failed
                    ? () => {
                        setFailed(false);
                        setLoading(true);
                      }
                    : undefined
                }
              />
              <Pressable
                onPress={() => void handleDownload()}
                className="mt-4 flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3 active:opacity-85"
              >
                <Download size={16} color="#ffffff" />
                <Text className="text-xs font-bold text-white">
                  {t('Download PDF')}
                </Text>
              </Pressable>
            </View>
          ) : (
            <>
              <WebViewComp
                source={{ uri: viewerUrl }}
                style={{ flex: 1, backgroundColor: '#ffffff' }}
                javaScriptEnabled
                domStorageEnabled
                onLoadStart={() => {
                  setLoading(true);
                  setFailed(false);
                }}
                onLoadEnd={() => setLoading(false)}
                onError={() => {
                  setLoading(false);
                  setFailed(true);
                }}
              />
              {loading ? (
                <View className="absolute inset-0 items-center justify-center bg-canvas/85 dark:bg-navy-dark/85">
                  <ActivityIndicator size="large" color={PORTAL_COLORS.primary} />
                  <Text className="mt-2.5 text-xs font-medium text-navy-muted dark:text-slate-300">
                    {t('Loading textbook PDF...')}
                  </Text>
                </View>
              ) : null}
            </>
          )}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
