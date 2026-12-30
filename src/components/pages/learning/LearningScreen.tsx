import React, { useMemo, useState } from 'react';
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
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  Film,
  Presentation,
} from 'lucide-react-native';
import { NctbBooksSection } from '@/components/pages/learning/NctbBooksSection';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/tabs';
import { usePortalLearning } from '@/hooks/use-portal-data';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { PortalSyllabusItem } from '@/types/portal';
import { getAppLocale } from '@/i18n';

type LearningTab = 'books' | 'materials' | 'syllabus';

function materialIcon(type: string) {
  if (type === 'VIDEO_LINK') return Film;
  if (type === 'SLIDES') return Presentation;
  if (type === 'NOTES') return BookOpen;
  return FileText;
}

export default function LearningScreen() {
  const { t } = useTranslation();
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const [tab, setTab] = useState<LearningTab>('books');
  const { data, isLoading, isFetching, error, refetch } = usePortalLearning();

  const materials = data?.materials ?? [];
  const syllabus = data?.syllabus ?? [];

  const completedCount = useMemo(
    () => syllabus.filter((item) => Boolean(item.completedAt)).length,
    [syllabus],
  );
  const syllabusPct = syllabus.length
    ? Math.round((completedCount / syllabus.length) * 100)
    : 0;

  const groupedSyllabus = useMemo(() => {
    const groups = new Map<string, { subjectName: string; items: PortalSyllabusItem[] }>();
    for (const item of syllabus) {
      const key = item.schoolSubject.id;
      const group = groups.get(key) ?? { subjectName: item.schoolSubject.name, items: [] };
      group.items.push(item);
      groups.set(key, group);
    }
    return [...groups.values()];
  }, [syllabus]);

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Study Materials"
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
            { value: 'books', label: 'NCTB Books' },
            { value: 'materials', label: 'Materials' },
            { value: 'syllabus', label: 'Syllabus' },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel="Learning sections"
        />

        {tab === 'books' ? (
          <NctbBooksSection />
        ) : isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        ) : tab === 'materials' ? (
          materials.length ? (
            materials.map((item) => {
              const Icon = materialIcon(item.materialType);
              return (
                <AppCard key={item.id} className="gap-2.5">
                  <View className="flex-row items-start gap-3">
                    <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                      <Icon size={20} color={PORTAL_COLORS.primary} />
                    </View>
                    <View className="flex-1">
                      <Text className="text-sm font-bold text-navy dark:text-slate-100">
                        {item.title}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                        {item.schoolSubject.name} ·{' '}
                        {new Date(item.createdAt).toLocaleDateString(getAppLocale(), {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </Text>
                    </View>
                    <StatusBadge label={item.materialType.replaceAll('_', ' ')} tone="info" />
                  </View>
                  {item.description ? (
                    <Text className="text-xs leading-5 text-navy-muted dark:text-slate-300">
                      {item.description}
                    </Text>
                  ) : null}
                  {item.fileUrl ? (
                    <Pressable
                      onPress={() => void Linking.openURL(item.fileUrl)}
                      accessibilityRole="button"
                      className="flex-row items-center justify-center gap-1.5 rounded-2xl bg-primary-soft py-2.5 active:opacity-80 dark:bg-primary/15"
                    >
                      <ExternalLink size={14} color={PORTAL_COLORS.primary} />
                      <Text className="text-xs font-bold text-primary">
                        {t('Open material')}
                      </Text>
                    </Pressable>
                  ) : null}
                </AppCard>
              );
            })
          ) : (
            <EmptyState emptyText="No study materials uploaded for your class yet." />
          )
        ) : syllabus.length ? (
          <>
            <AppCard className="gap-3">
              <View className="flex-row items-center justify-between">
                <View>
                  <Text className="text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                    {t('Syllabus progress')}
                  </Text>
                  <Text className="mt-1 text-2xl font-bold text-navy dark:text-slate-100">
                    {completedCount}/{syllabus.length}
                  </Text>
                </View>
                <StatusBadge
                  label={`${syllabusPct}%`}
                  tone={syllabusPct >= 80 ? 'success' : 'info'}
                />
              </View>
              <ProgressBar
                label="Topics covered"
                valueText={`${syllabusPct}%`}
                percent={syllabusPct}
              />
            </AppCard>

            {groupedSyllabus.map((group) => (
              <View key={group.subjectName} className="gap-2">
                <Text className="px-1 text-xs font-bold uppercase tracking-widest text-navy-muted dark:text-slate-400">
                  {group.subjectName}
                </Text>
                {group.items.map((item) => {
                  const done = Boolean(item.completedAt);
                  return (
                    <AppCard key={item.id} className="gap-2">
                      <View className="flex-row items-start gap-2.5">
                        {done ? (
                          <CheckCircle2 size={18} color={PORTAL_COLORS.emerald} />
                        ) : (
                          <Circle size={18} color={PORTAL_COLORS.navyMuted} />
                        )}
                        <View className="flex-1">
                          <Text className="text-sm font-bold text-navy dark:text-slate-100">
                            {item.title}
                          </Text>
                          {item.description ? (
                            <Text className="mt-0.5 text-xs leading-5 text-navy-muted dark:text-slate-400">
                              {item.description}
                            </Text>
                          ) : null}
                        </View>
                        <StatusBadge
                          label={done ? 'Completed' : 'Upcoming'}
                          tone={done ? 'success' : 'neutral'}
                        />
                      </View>
                      {item.attachmentUrl ? (
                        <Pressable
                          onPress={() => {
                            if (item.attachmentUrl) void Linking.openURL(item.attachmentUrl);
                          }}
                          className="flex-row items-center gap-1.5 self-start rounded-xl bg-primary-soft px-2.5 py-1.5 dark:bg-white/5"
                        >
                          <ExternalLink size={12} color={PORTAL_COLORS.primary} />
                          <Text className="text-[11px] font-semibold text-primary">
                            {t('Open attachment')}
                          </Text>
                        </Pressable>
                      ) : null}
                    </AppCard>
                  );
                })}
              </View>
            ))}
          </>
        ) : (
          <EmptyState emptyText="No syllabus items published for your class yet." />
        )}
      </ScrollView>
    </View>
  );
}
