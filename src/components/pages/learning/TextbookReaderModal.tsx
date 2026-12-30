import { requireOptionalNativeModule } from 'expo';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Modal,
  Platform,
  Pressable,
  TurboModuleRegistry,
  UIManager,
  View,
} from 'react-native';
import type { PdfProps } from 'react-native-pdf';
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
  hasPdfMagicBytes,
  resolveMobilePdfViewerUrl,
  resolveMobileTextbookDownloadUrl,
  resolveMobileTextbookExternalViewUrl,
} from '@/lib/textbook-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalTextbook } from '@/types/portal';

const TEXTBOOK_CACHE_FOLDER = 'nctb-textbooks';
const MIN_VALID_PDF_BYTES = 1024;

type PdfComponentType = React.ComponentType<PdfProps>;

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

let CachedPdfComponent: PdfComponentType | null | undefined;
let CachedWebView: WebViewComponentType | null | undefined;

function hasNativeViewManager(name: string): boolean {
  const manager = UIManager as unknown as {
    hasViewManagerConfig?: (viewName: string) => boolean;
    getViewManagerConfig?: (viewName: string) => unknown;
  };
  if (typeof manager.hasViewManagerConfig === 'function') {
    return manager.hasViewManagerConfig(name);
  }
  return Boolean(manager.getViewManagerConfig?.(name));
}

function getNativePdfComponent(): PdfComponentType | null {
  if (Platform.OS === 'web') return null;
  if (CachedPdfComponent !== undefined) return CachedPdfComponent;
  try {
    // Guard both native dependencies so older 1.0.0 APKs fall back cleanly instead of crashing.
    const hasBlobUtil = Boolean(TurboModuleRegistry.get('ReactNativeBlobUtil'));
    const hasPdfView = hasNativeViewManager('RNPDFPdfView');
    if (!hasBlobUtil || !hasPdfView) {
      CachedPdfComponent = null;
      return null;
    }
    const mod = require('react-native-pdf') as { default?: PdfComponentType };
    CachedPdfComponent = mod?.default ?? null;
  } catch {
    CachedPdfComponent = null;
  }
  return CachedPdfComponent;
}

function getWebViewComponent(): WebViewComponentType | null {
  if (Platform.OS === 'web') return null;
  if (CachedWebView !== undefined) return CachedWebView;
  try {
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

function isValidCachedPdf(file: File): boolean {
  try {
    const info = file.info();
    if (!info.exists || (info.size ?? 0) < MIN_VALID_PDF_BYTES) {
      return false;
    }
    const handle = file.open(FileMode.ReadOnly);
    try {
      const header = handle.readBytesSync(5);
      return hasPdfMagicBytes(header);
    } finally {
      handle.close();
    }
  } catch {
    return false;
  }
}

function removeFileQuietly(file: File): void {
  try {
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Ignore cleanup errors.
  }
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
  const [previewingExternal, setPreviewingExternal] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [localPdfUri, setLocalPdfUri] = useState<string | null>(null);
  const [pdfNativeFailed, setPdfNativeFailed] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [retryKey, setRetryKey] = useState(0);

  const bookId = book?.id ?? null;
  const isWeb = Platform.OS === 'web';
  const NativePdfComp = getNativePdfComponent();
  const WebViewComp = getWebViewComponent();
  const useNativePdf = Boolean(NativePdfComp) && !pdfNativeFailed;

  const downloadUrl = book
    ? resolveMobileTextbookDownloadUrl(book.downloadUrl || book.pdfUrl, API_ORIGIN)
    : '';
  const viewerUrl = book
    ? resolveMobilePdfViewerUrl(book, Platform.OS, API_ORIGIN)
    : '';
  const externalViewUrl = book
    ? resolveMobileTextbookExternalViewUrl(book, API_ORIGIN) || downloadUrl
    : '';
  const cacheFileName = book ? getTextbookCacheFileName(book) : '';

  useEffect(() => {
    if (!visible || !bookId) return;
    setLoading(true);
    setFailed(false);
    setPdfNativeFailed(false);
    setLocalPdfUri(null);
    setDownloadProgress(null);
    setCurrentPage(1);
    setTotalPages(0);
  }, [visible, bookId, retryKey]);

  // Download and validate PDF locally when the native PDF reader is compiled in.
  useEffect(() => {
    if (!visible || !bookId || !NativePdfComp || pdfNativeFailed) return;
    if (!downloadUrl || !cacheFileName) {
      setLoading(false);
      setFailed(true);
      return;
    }

    let cancelled = false;
    const abortController = new AbortController();

    async function prepareLocalPdf() {
      try {
        const directory = new Directory(Paths.cache, TEXTBOOK_CACHE_FOLDER);
        directory.create({ idempotent: true, intermediates: true });
        const target = new File(directory, cacheFileName);

        if (isValidCachedPdf(target)) {
          if (!cancelled) {
            setLocalPdfUri(target.uri);
            setDownloadProgress(null);
          }
          return;
        }

        removeFileQuietly(target);

        const task = File.createDownloadTask(downloadUrl, target, {
          signal: abortController.signal,
          onProgress: ({ bytesWritten, totalBytes }) => {
            if (cancelled || totalBytes <= 0) return;
            const ratio = Math.min(1, Math.max(0, bytesWritten / totalBytes));
            setDownloadProgress(Math.round(ratio * 100));
          },
        });

        const downloaded = await task.downloadAsync();
        if (cancelled) return;

        if (!downloaded || !isValidCachedPdf(downloaded)) {
          if (downloaded) removeFileQuietly(downloaded);
          // Fall back to WebView preview if Drive returned HTML instead of raw PDF bytes.
          if (WebViewComp && viewerUrl) {
            setPdfNativeFailed(true);
            setDownloadProgress(null);
            setLoading(true);
            return;
          }
          throw new Error('Invalid PDF response.');
        }

        setDownloadProgress(null);
        setLocalPdfUri(downloaded.uri);
      } catch {
        if (cancelled) return;
        setDownloadProgress(null);
        if (WebViewComp && viewerUrl) {
          setPdfNativeFailed(true);
          setLoading(true);
          return;
        }
        setLoading(false);
        setFailed(true);
      }
    }

    void prepareLocalPdf();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [
    visible,
    bookId,
    NativePdfComp,
    pdfNativeFailed,
    downloadUrl,
    cacheFileName,
    WebViewComp,
    viewerUrl,
    retryKey,
  ]);

  // Clear WebView/iframe loading overlay after 15s so slow Drive previews never lock the UI.
  useEffect(() => {
    if (!visible || !bookId || !loading || failed || useNativePdf) return;
    const timer = setTimeout(() => setLoading(false), 15_000);
    return () => clearTimeout(timer);
  }, [visible, bookId, loading, failed, useNativePdf]);

  if (!book) return null;

  const title = isBn && book.titleBn ? book.titleBn : book.title;
  const subject = isBn && book.subjectNameBn ? book.subjectNameBn : book.subjectName;
  const canRenderFallbackViewer = isWeb ? Boolean(viewerUrl) : Boolean(WebViewComp && viewerUrl);
  const canRenderAny = useNativePdf || canRenderFallbackViewer;

  async function handleDownload() {
    if (!book || downloading || !downloadUrl) return;
    if (Platform.OS === 'web') {
      void Linking.openURL(downloadUrl);
      return;
    }
    setDownloading(true);
    try {
      await downloadAndShareDocument({
        url: localPdfUri || downloadUrl,
        fileName: cacheFileName,
        mimeType: 'application/pdf',
        cacheFolder: TEXTBOOK_CACHE_FOLDER,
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

  async function handlePreviewInSystemViewer() {
    if (!book || previewingExternal || !downloadUrl || Platform.OS === 'web') return;
    setPreviewingExternal(true);
    try {
      const directory = new Directory(Paths.cache, TEXTBOOK_CACHE_FOLDER);
      directory.create({ idempotent: true, intermediates: true });
      const target = new File(directory, cacheFileName);
      let fileToPreview = target;
      if (!isValidCachedPdf(target)) {
        removeFileQuietly(target);
        fileToPreview = await File.downloadFileAsync(downloadUrl, target, {
          idempotent: true,
        });
      }
      if (!isValidCachedPdf(fileToPreview)) {
        removeFileQuietly(fileToPreview);
        handleOpenExternally();
        return;
      }
      await fileToPreview.preview({
        title,
        mimeType: 'application/pdf',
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
      setPreviewingExternal(false);
    }
  }

  function handleOpenExternally() {
    if (externalViewUrl) {
      void Linking.openURL(externalViewUrl);
    }
  }

  function handleRetry() {
    setRetryKey((k) => k + 1);
  }

  const loadingLabel = useNativePdf
    ? downloadProgress !== null && !localPdfUri
      ? t('Downloading textbook ({{percent}}%)...', { percent: downloadProgress })
      : !localPdfUri
        ? t('Downloading textbook PDF...')
        : t('Loading textbook PDF...')
    : t('Loading textbook PDF...');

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
          {useNativePdf && NativePdfComp && localPdfUri && !failed ? (
            <NativePdfComp
              key={`${localPdfUri}-${retryKey}`}
              source={{ uri: localPdfUri, cache: false }}
              style={{ flex: 1, backgroundColor: '#f1f5f9' }}
              fitPolicy={0}
              minScale={1}
              maxScale={4}
              spacing={8}
              enableDoubleTapZoom
              enableAntialiasing
              enableAnnotationRendering
              trustAllCerts={false}
              onLoadComplete={(numberOfPages) => {
                setTotalPages(numberOfPages);
                setCurrentPage((prev) => (prev > 0 ? prev : 1));
                setLoading(false);
                setFailed(false);
              }}
              onPageChanged={(page, numberOfPages) => {
                setCurrentPage(page);
                if (numberOfPages > 0) setTotalPages(numberOfPages);
              }}
              onError={() => {
                removeFileQuietly(new File(localPdfUri));
                setLoading(false);
                if (WebViewComp && viewerUrl) {
                  setPdfNativeFailed(true);
                  setLoading(true);
                } else {
                  setFailed(true);
                }
              }}
            />
          ) : isWeb && viewerUrl && !failed ? (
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
          ) : !useNativePdf && WebViewComp && viewerUrl && !failed ? (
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
          ) : !canRenderAny || failed ? (
            <View className="flex-1 justify-center px-6">
              <EmptyState
                emptyText="Inline PDF preview is unavailable on this device. Tap below to download and read."
                onRetry={failed ? handleRetry : undefined}
              />
              {!isWeb && downloadUrl ? (
                <Pressable
                  onPress={() => void handlePreviewInSystemViewer()}
                  disabled={previewingExternal}
                  className="mt-4 flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3 active:opacity-85"
                >
                  {previewingExternal ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <ExternalLink size={16} color="#ffffff" />
                  )}
                  <Text className="text-xs font-bold text-white">
                    {t('Open in PDF Viewer')}
                  </Text>
                </Pressable>
              ) : null}
              {externalViewUrl ? (
                <Pressable
                  onPress={handleOpenExternally}
                  className="mt-2.5 flex-row items-center justify-center gap-2 rounded-2xl bg-primary-soft py-3 active:opacity-85 dark:bg-primary/15"
                >
                  <ExternalLink size={16} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-bold text-primary">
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
          ) : null}

          {useNativePdf && totalPages > 0 && !loading && !failed ? (
            <View
              pointerEvents="none"
              className="absolute bottom-4 self-center rounded-full bg-navy/85 px-3.5 py-1.5"
            >
              <Text className="text-[11px] font-semibold text-white">
                {t('Page {{current}} of {{total}}', {
                  current: currentPage,
                  total: totalPages,
                })}
              </Text>
            </View>
          ) : null}

          {loading && !failed && canRenderAny ? (
            <View className="absolute inset-0 items-center justify-center bg-canvas/90 dark:bg-navy-dark/90">
              <ActivityIndicator size="large" color={PORTAL_COLORS.primary} />
              <Text className="mt-2.5 text-xs font-medium text-navy-muted dark:text-slate-300">
                {loadingLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
