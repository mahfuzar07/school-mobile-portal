import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, Text, TextInput, View } from 'react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ProgressBar } from '@/components/ui/ProgressBar';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  PortalAttendanceRecord,
  PortalExamResult,
  PortalHomeworkItem,
} from '@/types/portal';
import { getAppLocale } from '@/i18n';

interface PortalCertificate {
  id: string;
  type: string;
  certificateNumber: string;
  verificationCode: string;
  issuedAt: string;
  examination?: { id: string; name: string } | null;
  academicSession?: { id: string; name: string } | null;
}

export default function AcademicScreen() {
  const { t } = useTranslation();
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const showToast = useLayoutStore((s) => s.showToast);
  const queryParams = selectedStudentId ? { studentId: selectedStudentId } : undefined;
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [answerMap, setAnswerMap] = useState<Record<string, string>>({});

  async function submitHw(assignmentId: string) {
    const text = (answerMap[assignmentId] ?? '').trim();
    if (!text) return;
    setSubmittingId(assignmentId);
    try {
      const qs = selectedStudentId ? `?studentId=${encodeURIComponent(selectedStudentId)}` : '';
      await apiRequest(`${apiEndpoint.portal.submitHomework(assignmentId)}${qs}`, {
        method: 'POST',
        body: JSON.stringify({ submissionText: text }),
      });
      showToast({ message: t('Homework submitted.'), type: 'success' });
      setAnswerMap((prev) => ({ ...prev, [assignmentId]: '' }));
      await homeworkQuery.refetch();
    } catch (err) {
      showToast({
        message: err instanceof Error ? err.message : 'Unable to submit homework.',
        type: 'error',
      });
    } finally {
      setSubmittingId(null);
    }
  }

  const resultsQuery = useAppData<PortalExamResult, 'array'>({
    key: ['portal-results', selectedStudentId],
    api: apiEndpoint.portal.results,
    queryParams,
    responseType: 'array',
  });

  const homeworkQuery = useAppData<PortalHomeworkItem, 'array'>({
    key: ['portal-homework', selectedStudentId],
    api: apiEndpoint.portal.homework,
    queryParams,
    responseType: 'array',
  });

  const attendanceQuery = useAppData<PortalAttendanceRecord, 'array'>({
    key: ['portal-attendance', selectedStudentId],
    api: apiEndpoint.portal.attendance,
    queryParams,
    responseType: 'array',
  });

  const certificatesQuery = useAppData<PortalCertificate, 'array'>({
    key: ['portal-certificates', selectedStudentId],
    api: apiEndpoint.portal.certificates,
    queryParams,
    responseType: 'array',
  });

  const results = resultsQuery.data ?? [];
  const homework = homeworkQuery.data ?? [];
  const attendance = attendanceQuery.data ?? [];
  const certificates = certificatesQuery.data ?? [];
  const submittedHomework = homework.filter((item) => item.submissions?.[0]).length;
  const homeworkPct = homework.length ? Math.round((submittedHomework / homework.length) * 100) : 0;

  const isLoading =
    resultsQuery.isLoading || homeworkQuery.isLoading || attendanceQuery.isLoading;
  const isFetching =
    resultsQuery.isFetching || homeworkQuery.isFetching || attendanceQuery.isFetching;
  const error = resultsQuery.error ?? homeworkQuery.error ?? attendanceQuery.error;

  const refetchAll = async () => {
    await Promise.all([
      resultsQuery.refetch(),
      homeworkQuery.refetch(),
      attendanceQuery.refetch(),
      certificatesQuery.refetch(),
    ]);
  };

  const latestResult = results[0];
  const presentCount = attendance.filter(
    (a) => a.status === 'PRESENT' || a.status === 'LATE',
  ).length;
  const attendancePct = attendance.length
    ? Math.round((presentCount / attendance.length) * 100)
    : 0;

  return (
		<View className="flex-1 bg-canvas dark:bg-navy-dark">
			<ScreenHeader title="Academic" subtitle="Track learning progress, results & homework" />

			<ScrollView
				className="flex-1 px-5 pt-4"
				contentContainerStyle={{ paddingBottom: 24, gap: 16 }}
				refreshControl={
					<RefreshControl refreshing={isFetching && !isLoading} onRefresh={() => void refetchAll()} tintColor={PORTAL_COLORS.primary} />
				}
			>
				{isLoading || error ? (
					<EmptyState loading={isLoading} error={error?.message ?? null} onRetry={() => void refetchAll()} />
				) : (
					<>
						<AppCard className="gap-4">
							<ProgressBar label="Attendance Progress" valueText={`${attendancePct}%`} percent={attendancePct} />
							<View className="flex-row gap-2.5">
								<View className="flex-1 rounded-md bg-primary/5 p-3 dark:bg-white/5">
									<Text className="text-lg font-bold text-navy dark:text-slate-100">
										{latestResult ? new Intl.NumberFormat(getAppLocale(), { maximumFractionDigits: 2 }).format(Number(latestResult.gpa)) : '—'}
									</Text>
									<Text className="text-[11px] text-navy-muted dark:text-slate-400">{t('Latest GPA')}</Text>
								</View>
								<View className="flex-1 rounded-md bg-primary/5  p-3 dark:bg-white/5">
									<Text className="text-lg font-bold text-navy dark:text-slate-100">{attendancePct}%</Text>
									<Text className="text-[11px] text-navy-muted dark:text-slate-400">{t('Attendance')}</Text>
								</View>
								<View className="flex-1 rounded-md bg-primary/5 p-3 dark:bg-white/5">
									<Text className="text-lg font-bold text-navy dark:text-slate-100">{homework.length}</Text>
									<Text className="text-[11px] text-navy-muted dark:text-slate-400">{t('Homework')}</Text>
								</View>
							</View>
						</AppCard>

						<View className="gap-2.5">
							<Text className="text-sm font-bold text-navy dark:text-slate-100">{t('Published Results')}</Text>
							{results.length ? (
								results.map((item) => (
									<AppCard key={item.id} className="gap-2">
										<View className="flex-row items-center justify-between">
											<Text className="text-sm font-semibold text-navy dark:text-slate-100">{item.examination.name}</Text>
											<StatusBadge label={`${item.letterGrade} · GPA ${item.gpa}`} tone={item.passed ? 'success' : 'danger'} />
										</View>
										<Text className="text-xs text-navy-muted dark:text-slate-400">
											{item.schoolClass.name} {t('· Marks')} {item.totalMarksObtained}/{item.totalMaxMarks} ({item.percentage}%)
										</Text>
									</AppCard>
								))
							) : (
								<EmptyState emptyText="No published exam results yet." />
							)}
						</View>

						<View className="gap-2.5">
							<Text className="text-sm font-bold text-navy dark:text-slate-100">{t('Certificates & Admit Cards')}</Text>
							{certificates.length ? (
								certificates.map((cert) => (
									<AppCard key={cert.id} className="gap-1.5">
										<View className="flex-row items-center justify-between">
											<StatusBadge label={cert.type.replaceAll('_', ' ')} tone={cert.type === 'ADMIT_CARD' ? 'info' : 'success'} />
											<Text className="text-[11px] text-navy-muted dark:text-slate-400">{new Date(cert.issuedAt).toLocaleDateString(getAppLocale())}</Text>
										</View>
										<Text className="text-sm font-semibold text-navy dark:text-slate-100">{cert.examination?.name ?? cert.academicSession?.name ?? cert.type}</Text>
										<Text className="text-xs text-navy-muted dark:text-slate-400">{cert.certificateNumber} · {t('Code')} {cert.verificationCode}</Text>
									</AppCard>
								))
							) : (
								<EmptyState emptyText={t('No certificates or admit cards issued yet.')} />
							)}
						</View>

						<View className="gap-2.5">
							<Text className="text-sm font-bold text-navy dark:text-slate-100">{t('Homework & Assignments')}</Text>
							{homework.length > 0 && (
								<ProgressBar label={t('Homework Completion')} valueText={`${submittedHomework}/${homework.length} · ${homeworkPct}%`} percent={homeworkPct} />
							)}
							{homework.length ? (
								homework.map((hw) => {
									const sub = hw.submissions?.[0];
									return (
										<AppCard key={hw.id} className="gap-2">
											<View className="flex-row items-center justify-between">
												<StatusBadge label={hw.schoolSubject.name} tone="info" />
												<Text className="text-[11px] text-navy-muted dark:text-slate-400">
													{t('Due')} {new Date(hw.dueDate).toLocaleDateString(getAppLocale())}
												</Text>
											</View>
											<Text className="text-sm font-semibold text-navy dark:text-slate-100">{hw.title}</Text>
											<Text className="text-xs text-navy-muted dark:text-slate-400">{hw.instructions}</Text>
											{sub ? (
												<View className="rounded-xl bg-emerald-500/10 p-2.5">
													<Text className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
														{t('Submitted')}
														{sub.marksAwarded != null ? ` · Marks: ${sub.marksAwarded}` : ' · Pending review'}
													</Text>
													{sub.feedback ? (
														<Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-300">
															{t('Feedback:')} {sub.feedback}
														</Text>
													) : null}
												</View>
											) : (
												<View className="gap-2 pt-1">
													<TextInput
														value={answerMap[hw.id] ?? ''}
														onChangeText={(txt) => setAnswerMap((p) => ({ ...p, [hw.id]: txt }))}
														placeholder={t('Write answer or Google Drive / file link...')}
														placeholderTextColor="#64748b"
														className="rounded-xl border border-canvas-border bg-canvas px-3 py-2 text-xs text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
													/>
													<Pressable
														disabled={submittingId === hw.id || !(answerMap[hw.id] ?? '').trim()}
														onPress={() => void submitHw(hw.id)}
														className="self-start rounded-xl bg-primary px-3.5 py-2"
													>
														<Text className="text-xs font-semibold text-white">{submittingId === hw.id ? 'Submitting…' : 'Submit Answer'}</Text>
													</Pressable>
												</View>
											)}
										</AppCard>
									);
								})
							) : (
								<EmptyState emptyText="No homework assignments posted." />
							)}
						</View>
					</>
				)}
			</ScrollView>
		</View>
	);
}
