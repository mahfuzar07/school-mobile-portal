import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Megaphone, MessageSquare, Users, X } from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { Input } from '@/components/ui/input';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { communicationErrorKey } from '@/lib/communication-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationConversationView,
  CommunicationGroupAudience,
  CommunicationGroupPostingMode,
  CommunicationGroupTarget,
} from '@/types/communication';

const ALL_SECTIONS = '__ALL__';

const AUDIENCE_OPTIONS: Array<{ value: CommunicationGroupAudience; label: string }> = [
  { value: 'STUDENTS_AND_PARENTS', label: 'Both' },
  { value: 'STUDENTS', label: 'Students' },
  { value: 'PARENTS', label: 'Parents' },
];

const POSTING_MODES: Array<{
  value: CommunicationGroupPostingMode;
  label: string;
  hint: string;
}> = [
  {
    value: 'EVERYONE',
    label: 'Two-way chat',
    hint: 'Staff, teachers, and group members can reply.',
  },
  {
    value: 'STAFF_ONLY',
    label: 'Announcement only',
    hint: 'Only staff and teachers can post updates.',
  },
];

interface CreateClassGroupSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreated: (conversation: CommunicationConversationView) => void;
}

export default function CreateClassGroupSheet({
  visible,
  onClose,
  onCreated,
}: CreateClassGroupSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const showToast = useLayoutStore((s) => s.showToast);

  const [classId, setClassId] = useState('');
  const [sectionId, setSectionId] = useState(ALL_SECTIONS);
  const [audience, setAudience] =
    useState<CommunicationGroupAudience>('STUDENTS_AND_PARENTS');
  const [postingMode, setPostingMode] =
    useState<CommunicationGroupPostingMode>('EVERYONE');
  const [title, setTitle] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const targetsQuery = useQuery({
    queryKey: ['communication', 'group-targets'],
    queryFn: () =>
      apiRequest<{ classes: CommunicationGroupTarget[] }>(
        apiEndpoint.communication.groupTargets,
      ),
    enabled: visible,
    staleTime: 30_000,
  });

  useEffect(() => {
    if (!visible) {
      setClassId('');
      setSectionId(ALL_SECTIONS);
      setAudience('STUDENTS_AND_PARENTS');
      setPostingMode('EVERYONE');
      setTitle('');
    }
  }, [visible]);

  const classes = targetsQuery.data?.classes ?? [];
  const selectedClass = useMemo(
    () => classes.find((item) => item.id === classId) ?? null,
    [classes, classId],
  );
  const hasSections = Boolean(selectedClass && selectedClass.sections.length > 0);
  const selectedSection = useMemo(() => {
    if (!hasSections || !selectedClass || sectionId === ALL_SECTIONS) return null;
    return selectedClass.sections.find((sec) => sec.id === sectionId) ?? null;
  }, [hasSections, selectedClass, sectionId]);

  const studentCount = selectedSection
    ? selectedSection.studentCount
    : selectedClass?.studentCount ?? 0;
  const parentCount = selectedSection
    ? selectedSection.parentCount
    : selectedClass?.parentCount ?? 0;

  async function handleSubmit() {
    if (!classId || submitting) return;
    setSubmitting(true);
    try {
      const res = await apiRequest<{ conversation: CommunicationConversationView }>(
        apiEndpoint.communication.groups,
        {
          method: 'POST',
          body: JSON.stringify({
            schoolClassId: classId,
            classSectionId:
              hasSections && sectionId !== ALL_SECTIONS ? sectionId : null,
            audience,
            postingMode,
            ...(title.trim() ? { title: title.trim() } : {}),
          }),
        },
      );
      await queryClient.invalidateQueries({
        queryKey: ['communication', 'conversations'],
      });
      showToast({ message: t('Class group is ready.'), type: 'success' });
      onCreated(res.conversation);
      onClose();
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/45">
        <Pressable className="flex-1" onPress={onClose} />
        <View
          className="max-h-[88%] rounded-t-3xl bg-white dark:bg-[#151b2b]"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
        >
          <View className="flex-row items-center justify-between border-b border-[#ece5dc] px-5 py-4 dark:border-white/10">
            <View className="flex-row items-center gap-2.5">
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary/10">
                <Users size={18} color={PORTAL_COLORS.primary} />
              </View>
              <Text className="text-base font-bold text-navy dark:text-slate-100">
                {t('New Class & Section Group')}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('Close')}
              className="h-8 w-8 items-center justify-center rounded-full bg-black/5 dark:bg-white/10"
            >
              <X size={16} color={PORTAL_COLORS.navyMuted} />
            </Pressable>
          </View>

          <ScrollView
            className="px-5 pt-4"
            contentContainerStyle={{ gap: 16, paddingBottom: 16 }}
            keyboardShouldPersistTaps="handled"
          >
            <Text className="text-xs leading-5 text-navy-muted dark:text-slate-400">
              {t('Only students and parents actively enrolled in the selected class and section will see this group.')}
            </Text>

            {targetsQuery.isLoading ? (
              <View className="items-center py-8">
                <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
              </View>
            ) : classes.length === 0 ? (
              <Text className="py-6 text-center text-xs text-navy-muted dark:text-slate-400">
                {t('No active classes are available for group messaging.')}
              </Text>
            ) : (
              <>
                <View className="gap-2">
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {t('Class')}
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {classes.map((cls) => {
                      const active = classId === cls.id;
                      return (
                        <Pressable
                          key={cls.id}
                          onPress={() => {
                            setClassId(cls.id);
                            setSectionId(ALL_SECTIONS);
                          }}
                          className={`rounded-xl border px-3 py-2 ${
                            active
                              ? 'border-primary bg-primary/10'
                              : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-white/5'
                          }`}
                        >
                          <Text
                            className={`text-xs font-semibold ${
                              active ? 'text-primary' : 'text-navy dark:text-slate-200'
                            }`}
                          >
                            {cls.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {hasSections && selectedClass ? (
                  <View className="gap-2">
                    <Text className="text-xs font-bold text-navy dark:text-slate-100">
                      {t('Section')}
                    </Text>
                    <View className="flex-row flex-wrap gap-2">
                      <Pressable
                        onPress={() => setSectionId(ALL_SECTIONS)}
                        className={`rounded-xl border px-3 py-2 ${
                          sectionId === ALL_SECTIONS
                            ? 'border-primary bg-primary/10'
                            : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-white/5'
                        }`}
                      >
                        <Text
                          className={`text-xs font-semibold ${
                            sectionId === ALL_SECTIONS
                              ? 'text-primary'
                              : 'text-navy dark:text-slate-200'
                          }`}
                        >
                          {t('All Sections')}
                        </Text>
                      </Pressable>
                      {selectedClass.sections.map((sec) => {
                        const active = sectionId === sec.id;
                        return (
                          <Pressable
                            key={sec.id}
                            onPress={() => setSectionId(sec.id)}
                            className={`rounded-xl border px-3 py-2 ${
                              active
                                ? 'border-primary bg-primary/10'
                                : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-white/5'
                            }`}
                          >
                            <Text
                              className={`text-xs font-semibold ${
                                active ? 'text-primary' : 'text-navy dark:text-slate-200'
                              }`}
                            >
                              {sec.name}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                ) : null}

                {selectedClass ? (
                  <View className="flex-row items-center gap-2 rounded-2xl border border-primary/20 bg-primary/5 px-3.5 py-2.5">
                    <Users size={15} color={PORTAL_COLORS.primary} />
                    <Text className="text-xs font-semibold text-navy dark:text-slate-100">
                      {studentCount} {t('Students')} · {parentCount} {t('Parents')}
                    </Text>
                  </View>
                ) : null}

                <View className="gap-2">
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {t('Who receives messages?')}
                  </Text>
                  <View className="flex-row gap-2">
                    {AUDIENCE_OPTIONS.map((item) => {
                      const active = audience === item.value;
                      return (
                        <Pressable
                          key={item.value}
                          onPress={() => setAudience(item.value)}
                          className={`flex-1 items-center rounded-xl border py-2.5 ${
                            active
                              ? 'border-primary bg-primary/10'
                              : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-white/5'
                          }`}
                        >
                          <Text
                            className={`text-xs font-semibold ${
                              active ? 'text-primary' : 'text-navy dark:text-slate-200'
                            }`}
                          >
                            {t(item.label)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View className="gap-2">
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {t('Who can send messages?')}
                  </Text>
                  <View className="gap-2">
                    {POSTING_MODES.map((mode) => {
                      const active = postingMode === mode.value;
                      const isAnnouncement = mode.value === 'STAFF_ONLY';
                      return (
                        <Pressable
                          key={mode.value}
                          onPress={() => setPostingMode(mode.value)}
                          className={`flex-row items-start gap-2.5 rounded-2xl border p-3 ${
                            active
                              ? 'border-primary bg-primary/8'
                              : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-white/5'
                          }`}
                        >
                          <View
                            className={`mt-0.5 h-7 w-7 items-center justify-center rounded-lg ${
                              active ? 'bg-primary' : 'bg-black/5 dark:bg-white/10'
                            }`}
                          >
                            {isAnnouncement ? (
                              <Megaphone
                                size={14}
                                color={active ? '#ffffff' : PORTAL_COLORS.navyMuted}
                              />
                            ) : (
                              <MessageSquare
                                size={14}
                                color={active ? '#ffffff' : PORTAL_COLORS.navyMuted}
                              />
                            )}
                          </View>
                          <View className="flex-1">
                            <Text className="text-xs font-bold text-navy dark:text-slate-100">
                              {t(mode.label)}
                            </Text>
                            <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                              {t(mode.hint)}
                            </Text>
                          </View>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <View className="gap-1.5">
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {t('Group title (optional)')}
                  </Text>
                  <Input
                    value={title}
                    maxLength={120}
                    onChangeText={setTitle}
                    placeholder={t('Auto-generated from class and section')}
                    className="h-11 rounded-xl border border-canvas-border bg-canvas px-3 text-sm dark:border-white/10 dark:bg-white/5"
                  />
                </View>
              </>
            )}
          </ScrollView>

          <View className="flex-row gap-2.5 border-t border-[#ece5dc] px-5 pt-3 dark:border-white/10">
            <Pressable
              onPress={onClose}
              disabled={submitting}
              className="flex-1 items-center justify-center rounded-xl border border-canvas-border py-3 dark:border-white/10"
            >
              <Text className="text-xs font-bold text-navy dark:text-slate-200">
                {t('Cancel')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => void handleSubmit()}
              disabled={!classId || submitting || classes.length === 0}
              className={`flex-1 flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 ${
                !classId || submitting || classes.length === 0 ? 'opacity-50' : ''
              }`}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : null}
              <Text className="text-xs font-bold text-white">
                {t('Open Group')}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
