import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { TextInput } from '@/components/ui/AppTextInput';
import { Plus, X } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatYmd, isValidYmd, shiftYmd } from '@/lib/teacher-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import type { TeacherExamination, TeacherTimetableSlot } from '@/types/portal';

const EXAM_TYPES = ['TERM', 'MIDTERM', 'FINAL', 'CLASS_TEST'] as const;

interface AcademicSessionOption {
  id: string;
  name: string;
  isCurrent?: boolean;
}

interface TeacherExamComposerProps {
  mode: 'exam' | 'schedule';
  activeExam: TeacherExamination | null;
  slots: TeacherTimetableSlot[];
  onClose: () => void;
  onExamCreated: (examId?: string) => Promise<void>;
  onScheduleCreated: () => Promise<void>;
}

export function TeacherExamComposer({
  mode,
  activeExam,
  slots,
  onClose,
  onExamCreated,
  onScheduleCreated,
}: TeacherExamComposerProps) {
  const { t } = useTranslation();
  const showToast = useLayoutStore((s) => s.showToast);

  const sessionsQuery = useAppData<AcademicSessionOption, 'array'>({
    key: ['teacher-attendance-sessions'],
    api: apiEndpoint.staffOps.sessions,
    responseType: 'array',
  });
  const activeSession = useMemo(() => {
    const list = sessionsQuery.data ?? [];
    return list.find((s) => s.isCurrent) ?? list[0] ?? null;
  }, [sessionsQuery.data]);

  const classSubjectOptions = useMemo(() => {
    const seen = new Set<string>();
    const options: Array<{
      key: string;
      schoolClassId: string;
      className: string;
      schoolSubjectId: string;
      subjectName: string;
    }> = [];
    for (const slot of slots) {
      if (!slot.schoolClass?.id || !slot.schoolSubject?.id) continue;
      const key = `${slot.schoolClass.id}:${slot.schoolSubject.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      options.push({
        key,
        schoolClassId: slot.schoolClass.id,
        className: slot.schoolClass.name,
        schoolSubjectId: slot.schoolSubject.id,
        subjectName: slot.schoolSubject.name,
      });
    }
    return options;
  }, [slots]);

  // Create Exam state
  const [name, setName] = useState('');
  const [examType, setExamType] = useState<(typeof EXAM_TYPES)[number]>('TERM');
  const [startsOn, setStartsOn] = useState(() => formatYmd(new Date()));
  const [endsOn, setEndsOn] = useState(() => shiftYmd(formatYmd(new Date()), 7));

  // Add Schedule state
  const [selectedPairKey, setSelectedPairKey] = useState<string>(
    () => classSubjectOptions[0]?.key ?? '',
  );
  const [examDate, setExamDate] = useState(
    () => activeExam?.startsOn?.slice(0, 10) ?? formatYmd(new Date()),
  );
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [writtenMax, setWrittenMax] = useState('70');
  const [mcqMax, setMcqMax] = useState('30');
  const [practicalMax, setPracticalMax] = useState('0');
  const [passMarks, setPassMarks] = useState('33');
  const [saving, setSaving] = useState(false);

  async function handleCreateExam() {
    if (!activeSession?.id) {
      showToast({ message: t('No active academic session found.'), type: 'error' });
      return;
    }
    if (name.trim().length < 2) {
      showToast({ message: t('Enter an examination name.'), type: 'error' });
      return;
    }
    if (!isValidYmd(startsOn) || !isValidYmd(endsOn) || endsOn < startsOn) {
      showToast({ message: t('Enter a valid date range (YYYY-MM-DD).'), type: 'error' });
      return;
    }
    setSaving(true);
    try {
      const created = await apiRequest<{ id?: string }>(
        apiEndpoint.staffOps.examinations,
        {
          method: 'POST',
          body: JSON.stringify({
            academicSessionId: activeSession.id,
            name: name.trim(),
            examType,
            startsOn,
            endsOn,
            isFinalExam: examType === 'FINAL',
          }),
        },
      );
      showToast({ message: t('Examination created and announced.'), type: 'success' });
      await onExamCreated(created?.id);
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not create examination.'),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSchedule() {
    if (!activeExam?.id) return;
    const pair =
      classSubjectOptions.find((o) => o.key === selectedPairKey) ??
      classSubjectOptions[0];
    if (!pair) {
      showToast({ message: t('No assigned class/subject found.'), type: 'error' });
      return;
    }
    if (!isValidYmd(examDate)) {
      showToast({ message: t('Enter valid dates in YYYY-MM-DD format.'), type: 'error' });
      return;
    }
    setSaving(true);
    try {
      await apiRequest(apiEndpoint.staffOps.examSchedules(activeExam.id), {
        method: 'POST',
        body: JSON.stringify({
          schoolClassId: pair.schoolClassId,
          schoolSubjectId: pair.schoolSubjectId,
          examDate,
          startTime: startTime.trim() || undefined,
          endTime: endTime.trim() || undefined,
          writtenMax: Math.max(0, Number(writtenMax) || 0),
          mcqMax: Math.max(0, Number(mcqMax) || 0),
          practicalMax: Math.max(0, Number(practicalMax) || 0),
          passMarks: Math.max(0, Number(passMarks) || 0),
        }),
      });
      showToast({ message: t('Exam schedule saved.'), type: 'success' });
      await onScheduleCreated();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : t('Could not save schedule.'),
        type: 'error',
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppCard className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text className="text-sm font-bold text-navy dark:text-slate-100">
          {t(mode === 'exam' ? 'Create Examination' : 'Add Subject Schedule')}
        </Text>
        <Pressable
          onPress={onClose}
          accessibilityRole="button"
          className="h-8 w-8 items-center justify-center rounded-full bg-canvas dark:bg-white/10"
        >
          <X size={16} color="#64748b" />
        </Pressable>
      </View>

      {mode === 'exam' ? (
        <>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder={t('Exam name (e.g. Midterm 2026)')}
            className="rounded-xl border border-canvas-border bg-canvas px-3 py-2.5 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
          />
          <View className="flex-row flex-wrap gap-1.5">
            {EXAM_TYPES.map((type) => {
              const active = examType === type;
              return (
                <Pressable
                  key={type}
                  onPress={() => setExamType(type)}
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
                    {type}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View className="flex-row gap-2">
            <View className="flex-1 gap-1">
              <Text className="text-[10.5px] font-semibold text-navy-muted dark:text-slate-400">
                {t('Start date')}
              </Text>
              <TextInput
                value={startsOn}
                onChangeText={setStartsOn}
                placeholder="YYYY-MM-DD"
                className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[10.5px] font-semibold text-navy-muted dark:text-slate-400">
                {t('End date')}
              </Text>
              <TextInput
                value={endsOn}
                onChangeText={setEndsOn}
                placeholder="YYYY-MM-DD"
                className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
          </View>
          <Pressable
            disabled={saving}
            onPress={() => void handleCreateExam()}
            className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
          >
            {saving ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <Plus size={15} color="#ffffff" />
                <Text className="text-xs font-bold text-white">{t('Create Exam')}</Text>
              </>
            )}
          </Pressable>
        </>
      ) : (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="flex-row gap-1.5">
              {classSubjectOptions.map((opt) => {
                const active = opt.key === (selectedPairKey || classSubjectOptions[0]?.key);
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
                      {opt.subjectName} · {opt.className}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <View className="flex-row gap-2">
            <View className="flex-1 gap-1">
              <Text className="text-[10.5px] font-semibold text-navy-muted dark:text-slate-400">
                {t('Exam date')}
              </Text>
              <TextInput
                value={examDate}
                onChangeText={setExamDate}
                placeholder="YYYY-MM-DD"
                className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[10.5px] font-semibold text-navy-muted dark:text-slate-400">
                {t('Start time')}
              </Text>
              <TextInput
                value={startTime}
                onChangeText={setStartTime}
                placeholder="10:00"
                className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[10.5px] font-semibold text-navy-muted dark:text-slate-400">
                {t('End time')}
              </Text>
              <TextInput
                value={endTime}
                onChangeText={setEndTime}
                placeholder="13:00"
                className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
          </View>
          <View className="flex-row gap-2">
            <View className="flex-1 gap-1">
              <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">{t('Written')}</Text>
              <TextInput
                value={writtenMax}
                onChangeText={setWrittenMax}
                keyboardType="numeric"
                className="rounded-xl border border-canvas-border bg-canvas px-2.5 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">{t('MCQ')}</Text>
              <TextInput
                value={mcqMax}
                onChangeText={setMcqMax}
                keyboardType="numeric"
                className="rounded-xl border border-canvas-border bg-canvas px-2.5 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">{t('Practical')}</Text>
              <TextInput
                value={practicalMax}
                onChangeText={setPracticalMax}
                keyboardType="numeric"
                className="rounded-xl border border-canvas-border bg-canvas px-2.5 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
            <View className="flex-1 gap-1">
              <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-400">{t('Pass')}</Text>
              <TextInput
                value={passMarks}
                onChangeText={setPassMarks}
                keyboardType="numeric"
                className="rounded-xl border border-canvas-border bg-canvas px-2.5 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
              />
            </View>
          </View>
          <Pressable
            disabled={saving}
            onPress={() => void handleAddSchedule()}
            className="flex-row items-center justify-center gap-2 rounded-xl bg-primary py-3 active:opacity-85"
          >
            {saving ? (
              <ActivityIndicator color="#ffffff" size="small" />
            ) : (
              <>
                <Plus size={15} color="#ffffff" />
                <Text className="text-xs font-bold text-white">{t('Save Schedule')}</Text>
              </>
            )}
          </Pressable>
        </>
      )}
    </AppCard>
  );
}
