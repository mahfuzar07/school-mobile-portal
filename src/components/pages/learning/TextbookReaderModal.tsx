import { requireOptionalNativeModule } from 'expo';
import { Directory, File, FileMode, Paths } from 'expo-file-system';
import React, { useEffect, useRef, useState } from 'react';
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
import type { PdfProps, PdfRef } from 'react-native-pdf';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  RefreshCw,
} from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { StatusBadge } from '@/components/ui/StatusBadge';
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
import { useThemeStore } from '@/stores/useThemeStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalTextbook } from '@/types/portal';

const TEXTBOOK_CACHE_FOLDER = 'nctb-textbooks';
const MIN_VALID_PDF_BYTES = 1024;

type PdfComponentType = React.ForwardRefExoticComponent<
  PdfProps & React.RefAttributes<PdfRef>
>;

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
  const isDark = useThemeStore((s) => s.isDark);
  const showToast = useLayoutStore((s) => s.showToast);
  const isBn = getAppLocale().startsWith('bn');
  const pdfRef = useRef<PdfRef | null>(null);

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
  const iconAccent = isDark ? PORTAL_COLORS.primary : '#ea580c';
  const mutedIconColor = isDark ? '#94a3b8' : PORTAL_COLORS.navyMuted;
  const readerSurface = isDark ? '#0b101d' : '#f4eee6';
  const pagePercent = totalPages > 0 ? Math.round((currentPage / totalPages) * 100) : 0;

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

  function handleJumpPage(targetPage: number) {
    if (totalPages <= 0) return;
    const clamped = Math.min(totalPages, Math.max(1, targetPage));
    if (clamped === currentPage) return;
    setCurrentPage(clamped);
    pdfRef.current?.setPage(clamped);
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
      <SafeAreaView className="flex-1 bg-[#fdfbf8] dark:bg-[#151b2b]">
        {/* Theme-matched Reader Header */}
        <View className="border-b border-[#ece5dc] bg-[#fdfbf8] px-3.5 py-2.5 dark:border-white/10 dark:bg-[#151b2b]">
          <View className="flex-row items-center gap-2.5">
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('Close')}
              hitSlop={6}
              className="h-10 w-10 items-center justify-center rounded-full bg-[#fff1e2] active:opacity-75 dark:bg-primary/15"
            >
              <ArrowLeft size={19} strokeWidth={2.2} color={iconAccent} />
            </Pressable>

            <View className="flex-1 px-0.5">
              <Text
                numberOfLines={1}
                className="text-[14px] font-bold text-navy dark:text-slate-100"
              >
                {title}
              </Text>
              <View className="mt-0.5 flex-row items-center gap-1.5">
                <Text
                  numberOfLines={1}
                  className="shrink text-[11px] font-medium text-navy-muted dark:text-slate-400"
                >
                  {subject} · {book.classLabel} · {book.academicYear}
                </Text>
                <StatusBadge
                  label={book.version === 'ENGLISH' ? 'EV' : 'BN'}
                  tone="info"
                />
              </View>
            </View>

            <Pressable
              onPress={() => void handleDownload()}
              disabled={downloading}
              accessibilityRole="button"
              accessibilityLabel={t('Download PDF')}
              hitSlop={4}
              className="h-9 w-9 items-center justify-center rounded-full border border-[#ece5dc] bg-white active:opacity-75 dark:border-white/10 dark:bg-white/5"
            >
              {downloading ? (
                <ActivityIndicator size="small" color={iconAccent} />
              ) : (
                <Download size={16} strokeWidth={2.1} color={iconAccent} />
              )}
            </Pressable>

            <Pressable
              onPress={handleOpenExternally}
              accessibilityRole="button"
              accessibilityLabel={t('Open externally')}
              hitSlop={4}
              className="h-9 w-9 items-center justify-center rounded-full border border-[#ece5dc] bg-white active:opacity-75 dark:border-white/10 dark:bg-white/5"
            >
              <ExternalLink size={15} strokeWidth={2.1} color={mutedIconColor} />
            </Pressable>
          </View>
        </View>

        {/* Top Download Progress Strip */}
        {loading && downloadProgress !== null && downloadProgress > 0 ? (
          <View className="h-1 w-full bg-[#fff1e2] dark:bg-white/10">
            <View
              className="h-full bg-primary"
              style={{ width: `${Math.min(100, Math.max(4, downloadProgress))}%` }}
            />
          </View>
        ) : null}

        {/* Reader Canvas */}
        <View
          className="relative flex-1"
          style={{ backgroundColor: readerSurface }}
        >
          {useNativePdf && NativePdfComp && localPdfUri && !failed ? (
            <NativePdfComp
              ref={pdfRef}
              key={`${localPdfUri}-${retryKey}`}
              source={{ uri: localPdfUri, cache: false }}
              style={{ flex: 1, backgroundColor: readerSurface }}
              fitPolicy={0}
              minScale={1}
              maxScale={4}
              spacing={10}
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
            <View className="flex-1 items-center justify-center px-5">
              <View className="w-full max-w-sm rounded-3xl border border-[#ece5dc] bg-[#fdfbf8] p-6 dark:border-white/10 dark:bg-[#151b2b]">
                <View className="items-center">
                  <View className="h-16 w-16 items-center justify-center rounded-2xl bg-[#fff1e2] dark:bg-primary/15">
                    <BookOpen size={28} strokeWidth={1.9} color={iconAccent} />
                  </View>
                  <Text
                    numberOfLines={2}
                    className="mt-4 text-center text-base font-bold text-navy dark:text-slate-100"
                  >
                    {title}
                  </Text>
                  <Text className="mt-1 text-center text-xs font-medium text-navy-muted dark:text-slate-400">
                    {subject} · {book.classLabel} · {book.academicYear}
                  </Text>
                  <Text className="mt-3 text-center text-xs leading-5 text-navy-muted dark:text-slate-400">
                    {t('Inline PDF preview is unavailable on this device. Tap below to download and read.')}
                  </Text>
                </View>

                <View className="mt-5 gap-2.5">
                  {!isWeb && downloadUrl ? (
                    <Pressable
                      onPress={() => void handlePreviewInSystemViewer()}
                      disabled={previewingExternal}
                      accessibilityRole="button"
                      className="flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 active:opacity-85"
                    >
                      {previewingExternal ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <BookOpen size={16} color="#ffffff" />
                      )}
                      <Text className="text-xs font-bold text-white">
                        {t('Open in PDF Viewer')}
                      </Text>
                    </Pressable>
                  ) : null}

                  <View className="flex-row gap-2.5">
                    <Pressable
                      onPress={() => void handleDownload()}
                      disabled={downloading}
                      accessibilityRole="button"
                      className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-[#ece5dc] bg-[#fff1e2] py-3 active:opacity-80 dark:border-primary/20 dark:bg-primary/15"
                    >
                      {downloading ? (
                        <ActivityIndicator size="small" color={iconAccent} />
                      ) : (
                        <Download size={15} color={iconAccent} />
                      )}
                      <Text className="text-xs font-bold text-[#ea580c] dark:text-primary">
                        {t('Download PDF')}
                      </Text>
                    </Pressable>

                    {externalViewUrl ? (
                      <Pressable
                        onPress={handleOpenExternally}
                        accessibilityRole="button"
                        className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl border border-[#ece5dc] bg-white py-3 active:opacity-80 dark:border-white/10 dark:bg-white/5"
                      >
                        <ExternalLink size={15} color={mutedIconColor} />
                        <Text className="text-xs font-bold text-navy dark:text-slate-200">
                          {t('Open externally')}
                        </Text>
                      </Pressable>
                    ) : null}
                  </View>

                  {failed ? (
                    <Pressable
                      onPress={handleRetry}
                      accessibilityRole="button"
                      className="mt-1 flex-row items-center justify-center gap-1.5 py-2 active:opacity-70"
                    >
                      <RefreshCw size={13} color={mutedIconColor} />
                      <Text className="text-xs font-semibold text-navy-muted dark:text-slate-300">
                        {t('Retry')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
          ) : null}

          {/* Floating Theme-matched Page Control Pill */}
          {useNativePdf && totalPages > 0 && !loading && !failed ? (
            <View className="absolute bottom-4 left-0 right-0 items-center px-4">
              <View className="overflow-hidden rounded-full border border-[#ece5dc] bg-[#fdfbf8]/95 shadow-sm dark:border-white/15 dark:bg-[#151b2b]/95">
                <View className="flex-row items-center gap-1 px-2 py-1.5">
                  <Pressable
                    onPress={() => handleJumpPage(currentPage - 1)}
                    disabled={currentPage <= 1}
                    accessibilityRole="button"
                    accessibilityLabel={t('Previous page')}
                    hitSlop={6}
                    className={`h-8 w-8 items-center justify-center rounded-full ${
                      currentPage <= 1
                        ? 'opacity-35'
                        : 'bg-[#fff1e2] active:opacity-75 dark:bg-primary/15'
                    }`}
                  >
                    <ChevronLeft size={16} strokeWidth={2.2} color={iconAccent} />
                  </Pressable>

                  <View className="min-w-[116px] items-center px-2">
                    <Text className="text-xs font-bold text-navy dark:text-slate-100">
                      {t('Page {{current}} of {{total}}', {
                        current: currentPage,
                        total: totalPages,
                      })}
                    </Text>
                  </View>

                  <Pressable
                    onPress={() => handleJumpPage(currentPage + 1)}
                    disabled={currentPage >= totalPages}
                    accessibilityRole="button"
                    accessibilityLabel={t('Next page')}
                    hitSlop={6}
                    className={`h-8 w-8 items-center justify-center rounded-full ${
                      currentPage >= totalPages
                        ? 'opacity-35'
                        : 'bg-[#fff1e2] active:opacity-75 dark:bg-primary/15'
                    }`}
                  >
                    <ChevronRight size={16} strokeWidth={2.2} color={iconAccent} />
                  </Pressable>
                </View>
                <View className="h-0.5 w-full bg-[#ece5dc] dark:bg-white/10">
                  <View
                    className="h-full bg-primary"
                    style={{ width: `${pagePercent}%` }}
                  />
                </View>
              </View>
            </View>
          ) : null}

          {/* Theme-matched Loading Card */}
          {loading && !failed && canRenderAny ? (
            <View
              className="absolute inset-0 items-center justify-center px-6"
              style={{ backgroundColor: isDark ? 'rgba(11, 16, 29, 0.92)' : 'rgba(251, 247, 242, 0.94)' }}
            >
              <View className="w-full max-w-xs items-center rounded-3xl border border-[#ece5dc] bg-[#fdfbf8] p-6 dark:border-white/10 dark:bg-[#151b2b]">
                <View className="h-14 w-14 items-center justify-center rounded-2xl bg-[#fff1e2] dark:bg-primary/15">
                  <BookOpen size={24} strokeWidth={1.9} color={iconAccent} />
                </View>
                <Text
                  numberOfLines={1}
                  className="mt-3.5 text-center text-sm font-bold text-navy dark:text-slate-100"
                >
                  {title}
                </Text>
                <Text className="mt-1 text-center text-xs font-medium text-navy-muted dark:text-slate-400">
                  {loadingLabel}
                </Text>

                {useNativePdf && downloadProgress !== null ? (
                  <View className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#fff1e2] dark:bg-white/10">
                    <View
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${Math.min(100, Math.max(4, downloadProgress))}%`,
                      }}
                    />
                  </View>
                ) : (
                  <ActivityIndicator
                    size="small"
                    color={iconAccent}
                    style={{ marginTop: 14 }}
                  />
                )}
              </View>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}
