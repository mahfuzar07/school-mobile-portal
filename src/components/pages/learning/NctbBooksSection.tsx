import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { BookOpen, Download, Search } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import { API_ORIGIN } from '@/config/config';
import { usePortalTextbooks } from '@/hooks/use-portal-data';
import { getAppLocale } from '@/i18n';
import { downloadAndShareDocument } from '@/lib/documentDownload';
import {
  formatClassGradeLabel,
  getTextbookCacheFileName,
  resolveMobileTextbookDownloadUrl,
  resolveMobileTextbookPdfUrl,
} from '@/lib/textbook-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalTextbook } from '@/types/portal';
import { TextbookReaderModal } from './TextbookReaderModal';

function TextbookCoverThumbnail({ uri }: { uri: string | null }) {
  const [failed, setFailed] = useState(false);

  if (!uri || failed) {
    return (
      <View className="h-16 w-12 items-center justify-center rounded-xl bg-primary-soft dark:bg-primary/15">
        <BookOpen size={22} color={PORTAL_COLORS.primary} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      onError={() => setFailed(true)}
      className="h-16 w-12 rounded-xl bg-canvas"
      resizeMode="cover"
    />
  );
}

export function NctbBooksSection() {
  const { t } = useTranslation();
  const locale = getAppLocale();
  const isBn = locale.startsWith('bn');
  const showToast = useLayoutStore((s) => s.showToast);

  const [version, setVersion] = useState<'ALL' | 'BANGLA' | 'ENGLISH'>('ALL');
  const [search, setSearch] = useState('');
  const [activeBook, setActiveBook] = useState<PortalTextbook | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Server strictly scopes textbooks to the active student's own class.
  const baseQuery = usePortalTextbooks({ version, search });
  const recommended = baseQuery.data?.recommendedClassGrade ?? null;
  const studentClassName = baseQuery.data?.studentClassName ?? null;
  const books = baseQuery.data?.books ?? [];

  async function handleDownload(book: PortalTextbook) {
    if (downloadingId) return;
    const url = resolveMobileTextbookDownloadUrl(
      book.downloadUrl || book.pdfUrl,
      API_ORIGIN,
    );
    if (!url) return;

    if (Platform.OS === 'web') {
      void Linking.openURL(url);
      return;
    }

    setDownloadingId(book.id);
    try {
      await downloadAndShareDocument({
        url,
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
      setDownloadingId(null);
    }
  }

  return (
    <View className="gap-3.5">
      {/* Assigned Class Header Badge (Read-only — scoped server-side) */}
      {recommended !== null || studentClassName ? (
        <View className="flex-row items-center justify-between rounded-2xl border border-primary/20 bg-primary-soft/60 px-3.5 py-2.5 dark:border-primary/25 dark:bg-primary/10">
          <View className="flex-row items-center gap-2">
            <BookOpen size={15} color={PORTAL_COLORS.primary} />
            <Text className="text-xs font-bold text-primary">
              {t('My Class')}:{' '}
              {recommended !== null
                ? formatClassGradeLabel(recommended, locale)
                : studentClassName}
            </Text>
          </View>
          <StatusBadge label={`${books.length}`} tone="info" />
        </View>
      ) : null}

      {/* Search box */}
      <View className="flex-row items-center gap-2 rounded-2xl border border-canvas-border bg-white px-3.5 py-2.5 dark:border-white/10 dark:bg-[#182034]">
        <Search size={16} color={PORTAL_COLORS.navyMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={t('Search textbook or subject...')}
          className="flex-1 text-xs text-navy dark:text-slate-100"
        />
      </View>

      {/* Version filter */}
      <View className="flex-row gap-2">
        {(['ALL', 'BANGLA', 'ENGLISH'] as const).map((item) => {
          const active = version === item;
          const label =
            item === 'ALL'
              ? t('All Versions')
              : item === 'BANGLA'
                ? t('Bangla Version')
                : t('English Version');
          return (
            <Pressable
              key={item}
              onPress={() => setVersion(item)}
              className={`rounded-xl px-3 py-1.5 ${
                active
                  ? 'bg-primary-soft dark:bg-primary/20'
                  : 'border border-canvas-border bg-white dark:border-white/10 dark:bg-[#182034]'
              }`}
            >
              <Text
                className={`text-[11px] font-bold ${
                  active ? 'text-primary' : 'text-navy-muted dark:text-slate-300'
                }`}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Book list */}
      {baseQuery.isLoading || baseQuery.error ? (
        <EmptyState
          loading={baseQuery.isLoading}
          error={baseQuery.error?.message ?? null}
          onRetry={() => void baseQuery.refetch()}
        />
      ) : books.length === 0 ? (
        <EmptyState emptyText="No NCTB textbooks published for this class yet." />
      ) : (
        books.map((book) => {
          const title = isBn && book.titleBn ? book.titleBn : book.title;
          const subject =
            isBn && book.subjectNameBn ? book.subjectNameBn : book.subjectName;
          const coverUrl = resolveMobileTextbookPdfUrl(
            book.resolvedCoverUrl || book.autoCoverUrl || book.coverUrl,
            API_ORIGIN,
          );

          return (
            <AppCard key={book.id} className="gap-3">
              <View className="flex-row items-start gap-3">
                <TextbookCoverThumbnail uri={coverUrl || null} />

                <View className="flex-1 gap-0.5">
                  <Text
                    numberOfLines={2}
                    className="text-sm font-bold text-navy dark:text-slate-100"
                  >
                    {title}
                  </Text>
                  <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                    {subject} · {formatClassGradeLabel(book.classGrade, locale)} ·{' '}
                    {book.academicYear}
                  </Text>
                  <View className="mt-1 flex-row flex-wrap gap-1.5">
                    <StatusBadge
                      label={book.version === 'ENGLISH' ? 'EV' : 'BN'}
                      tone="info"
                    />
                    {book.pageCount ? (
                      <StatusBadge label={`${book.pageCount}p`} tone="neutral" />
                    ) : null}
                    {book.fileSizeMb ? (
                      <StatusBadge label={`${book.fileSizeMb} MB`} tone="neutral" />
                    ) : null}
                  </View>
                </View>
              </View>

              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => setActiveBook(book)}
                  accessibilityRole="button"
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-2xl bg-primary py-2.5 active:opacity-85"
                >
                  <BookOpen size={14} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">
                    {t('Read Book')}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => void handleDownload(book)}
                  disabled={downloadingId === book.id}
                  accessibilityRole="button"
                  className="flex-row items-center justify-center gap-1.5 rounded-2xl bg-primary-soft px-4 py-2.5 active:opacity-80 dark:bg-primary/15"
                >
                  {downloadingId === book.id ? (
                    <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
                  ) : (
                    <Download size={14} color={PORTAL_COLORS.primary} />
                  )}
                  <Text className="text-xs font-bold text-primary">
                    {t('Download PDF')}
                  </Text>
                </Pressable>
              </View>
            </AppCard>
          );
        })
      )}

      <TextbookReaderModal
        book={activeBook}
        visible={Boolean(activeBook)}
        onClose={() => setActiveBook(null)}
      />
    </View>
  );
}
