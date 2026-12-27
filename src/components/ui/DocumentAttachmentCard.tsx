import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Pressable,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Paperclip,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { API_ORIGIN } from '@/config/config';
import {
  extractDocumentNameFromUrl,
  formatDocumentSize,
  getDocumentTypeMeta,
  resolvePublicAssetUrl,
} from '@/lib/document-helpers';
import { downloadAndShareDocument } from '@/lib/documentDownload';
import { useLayoutStore } from '@/stores/global/useLayoutStore';

export interface DocumentAttachmentCardProps {
  url?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
  fileSizeBytes?: number | null;
  /** Visual style for standalone cards vs chat bubbles. */
  variant?: 'card' | 'bubble-mine' | 'bubble-other';
  /** Set true for protected endpoints requiring Bearer auth. */
  authenticated?: boolean;
  /** External download busy state when parent handles download. */
  downloading?: boolean;
  /** Custom download handler; defaults to `downloadAndShareDocument`. */
  onDownload?: () => Promise<void> | void;
  /** Optional Change button (uploader mode). */
  onChange?: () => void;
  /** Optional Remove button (uploader mode). */
  onRemove?: () => void;
  statusLabel?: string;
}

export function DocumentAttachmentCard({
  url,
  fileName,
  mimeType,
  fileSizeBytes,
  variant = 'card',
  authenticated = false,
  downloading: externalDownloading = false,
  onDownload,
  onChange,
  onRemove,
  statusLabel,
}: DocumentAttachmentCardProps) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);
  const [localDownloading, setLocalDownloading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [thumbFailed, setThumbFailed] = useState(false);

  const displayName = useMemo(
    () => fileName?.trim() || extractDocumentNameFromUrl(url, t('Document')),
    [fileName, t, url],
  );
  const meta = useMemo(
    () => getDocumentTypeMeta(displayName, mimeType),
    [displayName, mimeType],
  );
  const sizeLabel = useMemo(
    () => formatDocumentSize(fileSizeBytes),
    [fileSizeBytes],
  );

  const resolvedImageUri = useMemo(() => {
    if (authenticated || !url || meta.category !== 'image') return '';
    return resolvePublicAssetUrl(url, API_ORIGIN);
  }, [authenticated, meta.category, url]);

  const isBusy = externalDownloading || localDownloading;
  const isBubbleMine = variant === 'bubble-mine';
  const isBubbleOther = variant === 'bubble-other';

  const handleDownload = async () => {
    if (isBusy) return;
    if (onDownload) {
      await onDownload();
      return;
    }
    if (!url) return;
    setLocalDownloading(true);
    try {
      await downloadAndShareDocument({
        url,
        fileName: displayName,
        mimeType,
        authenticated,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : t('Unable to download file.');
      showToast({ message, type: 'error' });
    } finally {
      setLocalDownloading(false);
    }
  };

  const handleView = () => {
    if (resolvedImageUri && !thumbFailed) {
      setPreviewOpen(true);
      return;
    }
    void handleDownload();
  };

  const renderIcon = (size: number, color: string) => {
    if (meta.category === 'image') return <ImageIcon size={size} color={color} />;
    if (meta.category === 'spreadsheet') {
      return <FileSpreadsheet size={size} color={color} />;
    }
    if (meta.category === 'pdf' || meta.category === 'word') {
      return <FileText size={size} color={color} />;
    }
    return <Paperclip size={size} color={color} />;
  };

  const shellClass = isBubbleMine
    ? 'border-white/25 bg-white/15'
    : isBubbleOther
      ? 'border-[#e5ddd2] bg-white dark:border-white/12 dark:bg-[#111827]'
      : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card';

  const dividerClass = isBubbleMine
    ? 'border-white/20'
    : 'border-canvas-border dark:border-white/10';

  const primaryTextClass = isBubbleMine
    ? 'text-white'
    : 'text-navy dark:text-slate-100';

  const mutedTextClass = isBubbleMine
    ? 'text-white/80'
    : 'text-navy-muted dark:text-slate-400';

  const iconColor = isBubbleMine ? '#ffffff' : meta.accentColor;

  const canDownload = Boolean(onDownload || url);

  return (
    <>
      <View className={`overflow-hidden rounded-2xl border ${shellClass}`}>
        <Pressable
          onPress={handleView}
          accessibilityRole="button"
          accessibilityLabel={displayName}
          className="flex-row items-center gap-3 p-3"
        >
          <View
            className="h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl"
            style={{
              backgroundColor: isBubbleMine
                ? 'rgba(255,255,255,0.18)'
                : meta.badgeBgLight,
            }}
          >
            {resolvedImageUri && !thumbFailed ? (
              <Image
                source={{ uri: resolvedImageUri }}
                className="h-12 w-12"
                resizeMode="cover"
                onError={() => setThumbFailed(true)}
              />
            ) : (
              renderIcon(22, iconColor)
            )}
          </View>

          <View className="min-w-0 flex-1">
            <Text
              numberOfLines={1}
              className={`text-[13px] font-semibold ${primaryTextClass}`}
            >
              {displayName}
            </Text>
            <View className="mt-1 flex-row flex-wrap items-center gap-1.5">
              <View
                className="rounded px-1.5 py-0.5"
                style={{
                  backgroundColor: isBubbleMine
                    ? 'rgba(255,255,255,0.22)'
                    : meta.badgeBgLight,
                }}
              >
                <Text
                  className="text-[10px] font-bold"
                  style={{ color: isBubbleMine ? '#ffffff' : meta.accentColor }}
                >
                  {meta.extLabel}
                </Text>
              </View>
              {sizeLabel ? (
                <Text className={`text-[11px] ${mutedTextClass}`}>
                  {sizeLabel}
                </Text>
              ) : null}
              {statusLabel ? (
                <Text
                  className={`text-[11px] font-medium ${
                    isBubbleMine ? 'text-emerald-100' : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  · {statusLabel}
                </Text>
              ) : null}
            </View>
          </View>
        </Pressable>

        <View className={`flex-row border-t ${dividerClass}`}>
          <Pressable
            onPress={handleView}
            disabled={isBusy}
            accessibilityRole="button"
            className="flex-1 flex-row items-center justify-center gap-1.5 py-2.5 active:opacity-75"
          >
            <Eye size={14} color={iconColor} />
            <Text className={`text-[11.5px] font-semibold ${primaryTextClass}`}>
              {t('View')}
            </Text>
          </Pressable>

          {canDownload ? (
            <Pressable
              onPress={() => void handleDownload()}
              disabled={isBusy}
              accessibilityRole="button"
              className={`flex-1 flex-row items-center justify-center gap-1.5 border-l py-2.5 active:opacity-75 ${dividerClass}`}
            >
              {isBusy ? (
                <ActivityIndicator size="small" color={iconColor} />
              ) : (
                <Download size={14} color={iconColor} />
              )}
              <Text className={`text-[11.5px] font-semibold ${primaryTextClass}`}>
                {isBusy ? t('Downloading...') : t('Download')}
              </Text>
            </Pressable>
          ) : null}

          {onChange ? (
            <Pressable
              onPress={onChange}
              accessibilityRole="button"
              className={`flex-1 flex-row items-center justify-center gap-1.5 border-l py-2.5 active:opacity-75 ${dividerClass}`}
            >
              <RefreshCw size={13} color={iconColor} />
              <Text className={`text-[11.5px] font-semibold ${primaryTextClass}`}>
                {t('Change')}
              </Text>
            </Pressable>
          ) : null}

          {onRemove ? (
            <Pressable
              onPress={onRemove}
              accessibilityRole="button"
              className={`flex-1 flex-row items-center justify-center gap-1.5 border-l py-2.5 active:opacity-75 ${dividerClass}`}
            >
              <Trash2 size={13} color={isBubbleMine ? '#ffffff' : '#e11d48'} />
              <Text
                className={`text-[11.5px] font-semibold ${
                  isBubbleMine ? 'text-white' : 'text-rose-600 dark:text-rose-400'
                }`}
              >
                {t('Remove')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {resolvedImageUri ? (
        <Modal
          visible={previewOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewOpen(false)}
        >
          <View className="flex-1 bg-black/92">
            <View className="flex-row items-center justify-between px-4 pb-3 pt-12">
              <Text
                numberOfLines={1}
                className="flex-1 pr-3 text-sm font-semibold text-white"
              >
                {displayName}
              </Text>
              <View className="flex-row items-center gap-2">
                <Pressable
                  onPress={() => void handleDownload()}
                  disabled={isBusy}
                  className="flex-row items-center gap-1.5 rounded-full bg-primary px-3.5 py-2"
                >
                  {isBusy ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Download size={14} color="#ffffff" />
                  )}
                  <Text className="text-xs font-semibold text-white">
                    {t('Download')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setPreviewOpen(false)}
                  className="h-9 w-9 items-center justify-center rounded-full bg-white/15"
                >
                  <X size={18} color="#ffffff" />
                </Pressable>
              </View>
            </View>
            <View className="flex-1 items-center justify-center p-4">
              <Image
                source={{ uri: resolvedImageUri }}
                className="h-full w-full"
                resizeMode="contain"
              />
            </View>
          </View>
        </Modal>
      ) : null}
    </>
  );
}
