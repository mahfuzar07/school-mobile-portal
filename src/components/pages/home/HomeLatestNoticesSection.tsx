import React from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { CalendarDays, ChevronRight, Megaphone, Paperclip } from 'lucide-react-native';
import { AnimatedPressable } from '@/components/ui/AnimatedPressable';
import { AppCard } from '@/components/ui/AppCard';
import { Text } from '@/components/ui/AppText';
import { EmptyState } from '@/components/ui/EmptyState';
import { SectionHeading } from '@/components/ui/SectionHeading';
import { getAppLocale } from '@/i18n';
import { PORTAL_COLORS } from '@/theme/tokens';

export interface HomeNoticeItem {
  id: string;
  title: string;
  content?: string | null;
  type: 'NOTICE' | 'EVENT';
  publishedAt: string | null;
  startsAt?: string | null;
  attachmentUrl?: string | null;
  attachmentName?: string | null;
  attachmentMimeType?: string | null;
  attachmentSizeBytes?: number | null;
}

interface HomeLatestNoticesSectionProps {
  title: string;
  notices: HomeNoticeItem[];
  onSeeAll?: () => void;
  onSelectNotice: (notice: HomeNoticeItem) => void;
}

function parseValidDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export const HomeLatestNoticesSection = React.memo(
  function HomeLatestNoticesSection({
    title,
    notices,
    onSeeAll,
    onSelectNotice,
  }: HomeLatestNoticesSectionProps) {
    const { t } = useTranslation();
    const locale = getAppLocale();
    const items = notices.slice(0, 3);

    return (
      <View className="gap-2.5">
        <SectionHeading
          title={title}
          actionLabel={onSeeAll ? 'See all' : undefined}
          onAction={onSeeAll}
        />

        {items.length ? (
          <AppCard className="overflow-hidden p-0">
            {items.map((notice, index) => {
              const isEvent = notice.type === 'EVENT';
              const isLast = index === items.length - 1;
              const date = parseValidDate(
                isEvent
                  ? (notice.startsAt ?? notice.publishedAt)
                  : (notice.publishedAt ?? notice.startsAt),
              );
              const preview = notice.content?.replace(/\s+/g, ' ').trim();
              const showPreview = Boolean(
                preview && preview !== notice.title.trim(),
              );

              return (
                <AnimatedPressable
                  key={notice.id}
                  onPress={() => onSelectNotice(notice)}
                  accessibilityRole="button"
                  accessibilityLabel={notice.title}
                  scaleTo={0.985}
                  className={`flex-row items-center gap-3.5 px-4 py-3.5 active:bg-canvas/70 dark:active:bg-white/5 ${
                    isLast
                      ? ''
                      : 'border-b border-canvas-border dark:border-white/10'
                  }`}
                >
                  <View
                    className={`w-12 shrink-0 items-center justify-center rounded-2xl py-2 ${
                      isEvent
                        ? 'bg-sky-500/10 dark:bg-sky-500/15'
                        : 'bg-primary-soft/90 dark:bg-primary/15'
                    }`}
                  >
                    {date ? (
                      <>
                        <Text
                          style={{ fontVariant: ['tabular-nums'] }}
                          className={`text-[15px] font-bold leading-5 ${
                            isEvent
                              ? 'text-sky-700 dark:text-sky-300'
                              : 'text-[#c2410c] dark:text-primary'
                          }`}
                        >
                          {date.toLocaleDateString(locale, { day: '2-digit' })}
                        </Text>
                        <Text
                          numberOfLines={1}
                          className={`text-[9.5px] font-semibold uppercase tracking-wider ${
                            isEvent
                              ? 'text-sky-700/80 dark:text-sky-300/90'
                              : 'text-[#c2410c]/85 dark:text-primary/90'
                          }`}
                        >
                          {date.toLocaleDateString(locale, { month: 'short' })}
                        </Text>
                      </>
                    ) : isEvent ? (
                      <CalendarDays size={18} color="#0284c7" />
                    ) : (
                      <Megaphone size={18} color={PORTAL_COLORS.primary} />
                    )}
                  </View>

                  <View className="flex-1 gap-1">
                    <View className="flex-row items-center gap-1.5">
                      <View
                        className={`h-1.5 w-1.5 rounded-full ${
                          isEvent
                            ? 'bg-sky-500 dark:bg-sky-400'
                            : 'bg-[#ea580c] dark:bg-primary'
                        }`}
                      />
                      <Text
                        className={`text-[11px] font-semibold ${
                          isEvent
                            ? 'text-sky-700 dark:text-sky-300'
                            : 'text-[#c2410c] dark:text-primary'
                        }`}
                      >
                        {t(isEvent ? 'Event' : 'Notice')}
                      </Text>
                      {date ? (
                        <Text
                          numberOfLines={1}
                          className="text-[11px] font-medium text-navy-muted dark:text-slate-400"
                        >
                          ·{' '}
                          {date.toLocaleDateString(locale, {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </Text>
                      ) : null}
                    </View>

                    <Text
                      numberOfLines={2}
                      className="text-[13.5px] font-bold leading-[19px] text-navy dark:text-slate-100"
                    >
                      {notice.title}
                    </Text>

                    {showPreview ? (
                      <Text
                        numberOfLines={2}
                        className="text-xs leading-[18px] text-navy-muted dark:text-slate-400"
                      >
                        {preview}
                      </Text>
                    ) : null}

                    {notice.attachmentUrl ? (
                      <View className="mt-0.5 flex-row items-center gap-1 self-start rounded-full bg-primary-soft px-2 py-0.5 dark:bg-white/10">
                        <Paperclip size={10} color={PORTAL_COLORS.primary} />
                        <Text className="text-[10px] font-semibold text-primary">
                          {t('Attachment')}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <ChevronRight size={16} color={PORTAL_COLORS.navyMuted} />
                </AnimatedPressable>
              );
            })}
          </AppCard>
        ) : (
          <EmptyState emptyText="No published notices yet." />
        )}
      </View>
    );
  },
);
