import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import * as DocumentPicker from 'expo-document-picker';
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Link as LinkIcon,
  Plus,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { Tabs } from '@/components/ui/tabs';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { deriveTeacherSubjectOptions } from '@/lib/teacher-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  TeacherStudyMaterial,
  TeacherSyllabusItem,
  TeacherTimetableSlot,
} from '@/types/portal';

const MATERIAL_TYPES = ['PDF', 'NOTES', 'VIDEO_LINK', 'SLIDES'] as const;

interface AcademicSessionOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

export default function TeacherLearningScreen() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const showToast = useLayoutStore((s) => s.showToast);
  const teacherProfileId = user?.teacherProfile?.id;

  const [tab, setTab] = useState<'syllabus' | 'materials'>('syllabus');
  const [formOpen, setFormOpen] = useState(false);
  const [selectedPairKey, setSelectedPairKey] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [materialType, setMaterialType] =
    useState<(typeof MATERIAL_TYPES)[number]>('NOTES');
  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const sessionsQuery = useAppData<AcademicSessionOption, 'array'>({
    key: ['teacher-attendance-sessions'],
    api: apiEndpoint.staffOps.sessions,
    responseType: 'array',
  });
  const activeSession = useMemo(() => {
    const list = sessionsQuery.data ?? [];
    return list.find((s) => s.isCurrent) ?? list[0] ?? null;
  }, [sessionsQuery.data]);

  const slotsQuery = useAppData<TeacherTimetableSlot, 'array'>({
    key: ['teacher-mobile-timetable', user?.id, teacherProfileId ?? 'all'],
    api: apiEndpoint.staffOps.timetable,
    queryParams: teacherProfileId ? { teacherId: teacherProfileId } : undefined,
    responseType: 'array',
  });
  const subjectOptions = useMemo(
    () => deriveTeacherSubjectOptions(slotsQuery.data ?? []),
    [slotsQuery.data],
  );
  const selectedSubject =
    subjectOptions.find((o) => o.key === selectedPairKey) ??
    subjectOptions[0] ??
    null;

  const syllabusQuery = useAppData<TeacherSyllabusItem, 'array'>({
    key: ['teacher-syllabus', activeSession?.id],
    api: apiEndpoint.staffOps.syllabus,
    queryParams: activeSession ? { academicSessionId: activeSession.id } : undefined,
    responseType: 'array',
    enabled: Boolean(activeSession),
  });

  const materialsQuery = useAppData<TeacherStudyMaterial, 'array'>({
    key: ['teacher-materials', activeSession?.id],
    api: apiEndpoint.staffOps.materials,
    queryParams: activeSession ? { academicSessionId: activeSession.id } : undefined,
    responseType: 'array',
    enabled: Boolean(activeSession),
  });

  const activeQuery = tab === 'syllabus' ? syllabusQuery : materialsQuery;

  async function handleSave() {
    if (!activeSession?.id || !selectedSubject) {
      showToast({
        message: t('No assigned class/subject found.'),
        type: 'error',
      });
      return;
    }
    if (title.trim().length < 2) {
      showToast({ message: t('Enter a title first.'), type: 'error' });
      return;
    }
    if (tab === 'materials' && !fileUrl.trim()) {
      showToast({
        message: t('Provide a resource link or file URL.'),
        type: 'error',
      });
      return;
    }
    setSaving(true);
    try {
      if (tab === 'syllabus') {
        await apiRequest(apiEndpoint.staffOps.syllabus, {
          method: 'POST',
          body: JSON.stringify({
            academicSessionId: activeSession.id,
            schoolClassId: selectedSubject.schoolClassId,
            schoolSubjectId: selectedSubject.schoolSubjectId,
            title: title.trim(),
            description: description.trim() || undefined,
          }),
        });
        showToast({ message: t('Syllabus topic added.'), type: 'success' });
        await syllabusQuery.refetch();
      } else {
        await apiRequest(apiEndpoint.staffOps.materials, {
          method: 'POST',
          body: JSON.stringify({
            academicSessionId: activeSession.id,
            schoolClassId: selectedSubject.schoolClassId,
            schoolSubjectId: selectedSubject.schoolSubjectId,
            title: title.trim(),
            description: description.trim() || undefined,
            fileUrl: fileUrl.trim(),
            materialType,
          }),
        });
        showToast({ message: t('Study material added.'), type: 'success' });
        await materialsQuery.refetch();
      }
      setTitle('');
      setDescription('');
      setFileUrl('');
      setFormOpen(false);
    } catch (err) {
      showToast({
        message:
          err instanceof Error ? err.message : t('Unable to save item.'),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handlePickAndUpload() {
    if (!activeSession?.id || !selectedSubject) {
      showToast({
        message: t('No assigned class/subject found.'),
        type: 'error',
      });
      return;
    }
    const result = await DocumentPicker.getDocumentAsync({
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setUploadingFile(true);
    try {
      const form = new FormData();
      form.append('file', {
        uri: asset.uri,
        name: asset.name || 'material.pdf',
        type: asset.mimeType || 'application/octet-stream',
      } as unknown as Blob);
      form.append('academicSessionId', activeSession.id);
      form.append('schoolClassId', selectedSubject.schoolClassId);
      form.append('schoolSubjectId', selectedSubject.schoolSubjectId);
      form.append('title', title.trim() || asset.name || 'Study Material');
      if (description.trim()) form.append('description', description.trim());
      form.append('materialType', materialType);

      await apiRequest(apiEndpoint.staffOps.uploadMaterial, {
        method: 'POST',
        body: form,
      });
      showToast({ message: t('File uploaded successfully.'), type: 'success' });
      setTitle('');
      setDescription('');
      setFileUrl('');
      setFormOpen(false);
      await materialsQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('File upload failed.'),
        type: 'error',
      });
    } finally {
      setUploadingFile(false);
    }
  }

  async function toggleSyllabusItem(item: TeacherSyllabusItem) {
    setTogglingId(item.id);
    try {
      await apiRequest(apiEndpoint.staffOps.syllabusCompletion(item.id), {
        method: 'PATCH',
        body: JSON.stringify({ completed: !item.completedAt }),
      });
      await syllabusQuery.refetch();
    } catch (err) {
      showToast({
        message:
          err instanceof Error ? err.message : t('Could not update topic.'),
        type: 'error',
      });
    } finally {
      setTogglingId(null);
    }
  }

  async function deleteMaterial(id: string) {
    setTogglingId(id);
    try {
      await apiRequest(apiEndpoint.staffOps.material(id), {
        method: 'DELETE',
      });
      showToast({ message: t('Study material removed.'), type: 'success' });
      await materialsQuery.refetch();
    } catch (err) {
      showToast({
        message:
          err instanceof Error ? err.message : t('Could not remove material.'),
        type: 'error',
      });
    } finally {
      setTogglingId(null);
    }
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Materials & Syllabus"
        onBackPress={() => goBack(user?.type)}
      />

      <View className="px-5 pt-3 gap-3">
        <Tabs
          items={[
            { value: 'syllabus', label: 'Syllabus' },
            { value: 'materials', label: 'Study Materials' },
          ]}
          value={tab}
          onChange={(next) => {
            setTab(next);
            setFormOpen(false);
          }}
          accessibilityLabel="Materials and syllabus sections"
        />
        <Pressable
          onPress={() => setFormOpen((o) => !o)}
          accessibilityRole="button"
          className={`flex-row items-center justify-center gap-2 rounded-2xl py-2.5 active:opacity-85 ${
            formOpen
              ? 'border border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'
              : 'bg-primary'
          }`}
        >
          {formOpen ? (
            <>
              <X size={16} color={PORTAL_COLORS.navyMuted} />
              <Text className="text-xs font-bold text-navy-muted dark:text-slate-300">
                {t('Close Form')}
              </Text>
            </>
          ) : (
            <>
              <Plus size={16} color="#ffffff" />
              <Text className="text-xs font-bold text-white">{t('Add Material')}</Text>
            </>
          )}
        </Pressable>
      </View>

      <KeyboardAwareScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 28, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={activeQuery.isFetching && !activeQuery.isLoading}
            onRefresh={() => void activeQuery.refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {formOpen ? (
          <AppCard className="gap-3">
            <Text className="text-sm font-bold text-navy dark:text-slate-100">
              {t(tab === 'syllabus' ? 'Add Syllabus Topic' : 'Add Study Material')}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View className="flex-row gap-1.5">
                {subjectOptions.map((opt) => {
                  const active = opt.key === selectedSubject?.key;
                  return (
                    <Pressable
                      key={opt.key}
                      onPress={() => setSelectedPairKey(opt.key)}
                      className={`rounded-full border px-3 py-1.5 ${
                        active
                          ? 'border-primary bg-primary'
                          : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold ${
                          active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                        }`}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder={t('Title')}
              className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder={t('Description (optional)')}
              multiline
              className="min-h-16 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
            />
            {tab === 'materials' ? (
              <>
                <View className="flex-row flex-wrap gap-1.5">
                  {MATERIAL_TYPES.map((type) => {
                    const active = materialType === type;
                    return (
                      <Pressable
                        key={type}
                        onPress={() => setMaterialType(type)}
                        className={`rounded-full border px-3 py-1 ${
                          active
                            ? 'border-primary bg-primary'
                            : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                        }`}
                      >
                        <Text
                          className={`text-[10.5px] font-semibold ${
                            active ? 'text-white' : 'text-navy-muted dark:text-slate-300'
                          }`}
                        >
                          {type}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  value={fileUrl}
                  onChangeText={setFileUrl}
                  placeholder="https://..."
                  autoCapitalize="none"
                  className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                />
                <Pressable
                  disabled={uploadingFile || saving}
                  onPress={() => void handlePickAndUpload()}
                  className="flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-primary/50 bg-primary-soft py-2.5 active:opacity-80 dark:bg-primary/15"
                >
                  {uploadingFile ? (
                    <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
                  ) : (
                    <>
                      <Upload size={14} color={PORTAL_COLORS.primary} />
                      <Text className="text-xs font-bold text-primary">
                        {t('Pick & Upload File')}
                      </Text>
                    </>
                  )}
                </Pressable>
              </>
            ) : null}
            <Pressable
              disabled={saving}
              onPress={() => void handleSave()}
              className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
            >
              {saving ? (
                <ActivityIndicator color="#ffffff" size="small" />
              ) : (
                <>
                  <Plus size={15} color="#ffffff" />
                  <Text className="text-xs font-bold text-white">{t('Save')}</Text>
                </>
              )}
            </Pressable>
          </AppCard>
        ) : null}

        {activeQuery.isLoading ? (
          <EmptyState loading />
        ) : activeQuery.isError ? (
          <EmptyState
            error={activeQuery.error?.message ?? t('Could not load data.')}
            onRetry={() => void activeQuery.refetch()}
          />
        ) : tab === 'syllabus' ? (
          (syllabusQuery.data ?? []).length ? (
            (syllabusQuery.data ?? []).map((item) => {
              const done = Boolean(item.completedAt);
              return (
                <Pressable
                  key={item.id}
                  disabled={togglingId === item.id}
                  onPress={() => void toggleSyllabusItem(item)}
                  className="active:opacity-85"
                >
                  <AppCard className="flex-row items-start gap-3 py-3.5">
                    {done ? (
                      <CheckCircle2 size={20} color={PORTAL_COLORS.emerald} />
                    ) : (
                      <Circle size={20} color={PORTAL_COLORS.navyMuted} />
                    )}
                    <View className="flex-1 gap-1">
                      <Text
                        className={`text-sm font-bold ${
                          done
                            ? 'text-navy-muted line-through dark:text-slate-400'
                            : 'text-navy dark:text-slate-100'
                        }`}
                      >
                        {item.title}
                      </Text>
                      {item.description ? (
                        <Text className="text-xs text-navy-muted dark:text-slate-400">
                          {item.description}
                        </Text>
                      ) : null}
                      <Text className="text-[10.5px] text-navy-muted dark:text-slate-500">
                        {[item.schoolSubject?.name, item.schoolClass?.name]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    </View>
                    <StatusBadge
                      label={done ? 'Done' : 'Pending'}
                      tone={done ? 'success' : 'warning'}
                    />
                  </AppCard>
                </Pressable>
              );
            })
          ) : (
            <EmptyState emptyText="No syllabus topics added yet." />
          )
        ) : (materialsQuery.data ?? []).length ? (
          (materialsQuery.data ?? []).map((item) => (
            <AppCard key={item.id} className="gap-2 py-3.5">
              <View className="flex-row items-start justify-between gap-2">
                <View className="flex-1 gap-1">
                  <View className="flex-row items-center gap-2">
                    <BookOpen size={14} color={PORTAL_COLORS.primary} />
                    <StatusBadge label={item.materialType} tone="info" />
                  </View>
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {item.title}
                  </Text>
                  {item.description ? (
                    <Text className="text-xs text-navy-muted dark:text-slate-400">
                      {item.description}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  disabled={togglingId === item.id}
                  onPress={() => void deleteMaterial(item.id)}
                  className="h-9 w-9 items-center justify-center rounded-full bg-rose-500/10"
                >
                  <Trash2 size={15} color="#e11d48" />
                </Pressable>
              </View>
              <View className="flex-row items-center gap-1.5 border-t border-canvas-border pt-2 dark:border-white/10">
                <LinkIcon size={12} color={PORTAL_COLORS.navyMuted} />
                <Text
                  numberOfLines={1}
                  className="flex-1 text-[11px] text-primary"
                >
                  {item.fileUrl}
                </Text>
              </View>
            </AppCard>
          ))
        ) : (
          <EmptyState emptyText="No study materials uploaded yet." />
        )}
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
