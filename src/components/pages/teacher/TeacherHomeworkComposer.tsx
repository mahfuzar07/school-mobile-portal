import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { Send } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatYmd, isValidYmd, shiftYmd } from '@/lib/teacher-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import type { TeacherSubjectAssignmentOption } from '@/lib/teacher-helpers';

interface TeacherHomeworkComposerProps {
  activeSessionId: string | null;
  teacherProfileId?: string;
  subjectOptions: TeacherSubjectAssignmentOption[];
  onCreated: () => Promise<unknown>;
}

function TeacherHomeworkComposerComponent({
  activeSessionId,
  teacherProfileId,
  subjectOptions,
  onCreated,
}: TeacherHomeworkComposerProps) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);

  const [selectedSubjectKey, setSelectedSubjectKey] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [dueDate, setDueDate] = useState(() => shiftYmd(formatYmd(new Date()), 2));
  const [maxMarks, setMaxMarks] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [creating, setCreating] = useState(false);

  const selectedOption = useMemo(
    () =>
      subjectOptions.find((opt) => opt.key === selectedSubjectKey) ??
      subjectOptions[0] ??
      null,
    [subjectOptions, selectedSubjectKey],
  );

  async function handleCreate() {
    if (!activeSessionId || !selectedOption) {
      showToast({ message: t('Select an assigned class & subject first.'), type: 'error' });
      return;
    }
    if (!title.trim() || !instructions.trim()) {
      showToast({ message: t('Title and instructions are required.'), type: 'error' });
      return;
    }
    if (!isValidYmd(dueDate)) {
      showToast({ message: t('Enter due date in YYYY-MM-DD format.'), type: 'error' });
      return;
    }
    const parsedMax = maxMarks.trim() ? Number(maxMarks.trim()) : undefined;
    if (parsedMax !== undefined && (!Number.isInteger(parsedMax) || parsedMax < 1)) {
      showToast({ message: t('Max marks must be a positive whole number.'), type: 'error' });
      return;
    }

    setCreating(true);
    try {
      await apiRequest(apiEndpoint.staffOps.homework, {
        method: 'POST',
        body: JSON.stringify({
          academicSessionId: selectedOption.academicSessionId ?? activeSessionId,
          schoolClassId: selectedOption.schoolClassId,
          classSectionId: selectedOption.classSectionId,
          schoolSubjectId: selectedOption.schoolSubjectId,
          teacherId: teacherProfileId,
          title: title.trim(),
          instructions: instructions.trim(),
          dueDate,
          ...(parsedMax ? { maxMarks: parsedMax } : {}),
          ...(attachmentUrl.trim() ? { attachmentUrl: attachmentUrl.trim() } : {}),
        }),
      });
      showToast({ message: t('Homework assigned successfully.'), type: 'success' });
      setTitle('');
      setInstructions('');
      setMaxMarks('');
      setAttachmentUrl('');
      await onCreated();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not create homework.'),
        type: 'error',
      });
    } finally {
      setCreating(false);
    }
  }

  return (
    <AppCard className="gap-3">
      <Text className="text-sm font-bold text-navy dark:text-slate-100">
        {t('Assign New Homework')}
      </Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View className="flex-row gap-1.5">
          {subjectOptions.map((opt) => {
            const active = opt.key === selectedOption?.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setSelectedSubjectKey(opt.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                className={`min-h-9 justify-center rounded-full border px-3 py-1.5 ${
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
      {!subjectOptions.length ? (
        <Text className="text-[11px] text-rose-600 dark:text-rose-400">
          {t('No class/subject assignments found in your timetable.')}
        </Text>
      ) : null}
      <TextInput
        value={title}
        onChangeText={setTitle}
        placeholder={t('Homework title')}
        placeholderTextColor="#94a3b8"
        className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
      />
      <TextInput
        value={instructions}
        onChangeText={setInstructions}
        placeholder={t('Instructions for students...')}
        placeholderTextColor="#94a3b8"
        multiline
        textAlignVertical="top"
        className="min-h-[76px] rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
      />
      <View className="flex-row gap-2">
        <TextInput
          value={dueDate}
          onChangeText={setDueDate}
          placeholder="YYYY-MM-DD"
          placeholderTextColor="#94a3b8"
          className="flex-1 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
        />
        <TextInput
          value={maxMarks}
          onChangeText={setMaxMarks}
          keyboardType="numeric"
          placeholder={t('Max marks (opt)')}
          placeholderTextColor="#94a3b8"
          className="w-32 rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
        />
      </View>
      <TextInput
        value={attachmentUrl}
        onChangeText={setAttachmentUrl}
        placeholder={t('Attachment URL (optional)')}
        placeholderTextColor="#94a3b8"
        autoCapitalize="none"
        className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
      />
      <Pressable
        disabled={creating || !subjectOptions.length}
        onPress={() => void handleCreate()}
        accessibilityRole="button"
        className={`min-h-11 flex-row items-center justify-center gap-1.5 rounded-2xl py-3 ${
          creating || !subjectOptions.length ? 'bg-primary/45' : 'bg-primary active:opacity-85'
        }`}
      >
        {creating ? (
          <ActivityIndicator color="#ffffff" />
        ) : (
          <>
            <Send size={14} color="#ffffff" />
            <Text className="text-xs font-bold text-white">
              {t('Publish Homework')}
            </Text>
          </>
        )}
      </Pressable>
    </AppCard>
  );
}

export const TeacherHomeworkComposer = React.memo(TeacherHomeworkComposerComponent);
