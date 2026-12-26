import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { CalendarDays, ContactRound, FileText, GraduationCap, MapPin, Settings2, ShieldAlert, UserRound } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ScreenSkeleton } from '@/components/ui/ScreenSkeleton';
import { Tabs } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { StudentPortalProfile, TeacherTimetableSlot } from '@/types/portal';
import { getAppLocale } from '@/i18n';

type ProfileTab = 'personal' | 'academic' | 'contacts' | 'documents' | 'disciplinary';
const tabs: Array<{ key: ProfileTab; label: string }> = [
  { key: 'personal', label: 'Basics' },
  { key: 'academic', label: 'School' },
  { key: 'contacts', label: 'Contacts' },
  { key: 'documents', label: 'Documents' },
  { key: 'disciplinary', label: 'History' },
];

function InfoRow({ label, value }: { label: string; value?: string | number | null }) {
  const { t } = useTranslation();
  if (value === null || value === undefined || value === '') return null;
  return (
    <View className="flex-row items-start justify-between gap-4 border-b border-canvas-border py-3 last:border-b-0 dark:border-white/10">
      <Text className="flex-1 text-xs text-navy-muted dark:text-slate-400">{t(label)}</Text>
      <Text className="flex-1 text-right text-xs font-semibold text-navy dark:text-slate-100">{value}</Text>
    </View>
  );
}

function formatDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(getAppLocale());
}

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { user, selectedStudentId } = useAuthStore();
  const { openDrawer } = useLayoutStore();
  const navigate = useMobileNavigationStore((s) => s.setActiveTab);
  const [tab, setTab] = useState<ProfileTab>('personal');
  const teacherProfileId = user?.teacherProfile?.id;
  const teacherSlotsQuery = useAppData<TeacherTimetableSlot, 'array'>({
    key: ['teacher-mobile-timetable', user?.id, teacherProfileId ?? 'all'],
    api: apiEndpoint.staffOps.timetable,
    queryParams: teacherProfileId ? { teacherId: teacherProfileId } : undefined,
    responseType: 'array',
    enabled: user?.type === 'TEACHER',
  });
  const profileQuery = useAppData<StudentPortalProfile, 'single'>({
    key: ['portal-profile', selectedStudentId],
    api: apiEndpoint.portal.profile,
    queryParams: selectedStudentId ? { studentId: selectedStudentId } : undefined,
    responseType: 'single',
    enabled: Boolean(selectedStudentId && user?.type !== 'TEACHER'),
  });
  const student = profileQuery.data;
  const displayName = student
    ? `${student.firstName} ${student.lastName}`.trim()
    : user?.type === 'TEACHER'
      ? `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || 'Teacher'
      : user?.parentProfile?.fullName ?? 'Student';
  const children = user?.parentProfile?.students ?? [];
  const selectedChild = children.find((child) => child.student.id === selectedStudentId) ?? children[0];

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={displayName}
        subtitle={student?.admissionNumber ? `ID-${student.admissionNumber}` : user?.employeeIDCard ? `ID-${user.employeeIDCard}` : user?.phone ?? user?.email ?? 'Projuktik School account'}
        avatarName={displayName}
        avatarUrl={student?.photoUrl}
        headerMeta={
          <>
            <View className="rounded-full bg-white/75 px-3 py-1 dark:bg-white/10">
              <Text className="text-[11px] font-semibold text-primary">
                {user?.type === 'PARENT' ? `${t('Parent')} · ${selectedChild?.relation ?? t('Family account')}` : t(user?.type ?? 'ACCOUNT')}
              </Text>
            </View>
            <StatusBadge label={student?.status ?? user?.type ?? 'ACCOUNT'} tone={student?.status === 'ACTIVE' ? 'success' : 'info'} />
            {student?.gender ? <View className="rounded-full bg-white/75 px-3 py-1 dark:bg-white/10"><Text className="text-[11px] font-medium text-foreground">{t(student.gender)}</Text></View> : null}
            {student?.bloodGroup ? <View className="rounded-full bg-white/75 px-3 py-1 dark:bg-white/10"><Text className="text-[11px] font-medium text-foreground">{student.bloodGroup}</Text></View> : null}
            {user?.type === 'PARENT' && children.length > 1 ? (
              <Pressable onPress={() => openDrawer({ drawerType: 'child-switcher' })} className="rounded-full bg-primary px-3 py-1.5 active:opacity-80"><Text className="text-[11px] font-bold text-white">{t('Switch child')}</Text></Pressable>
            ) : null}
          </>
        }
      />

      {profileQuery.isLoading && user?.type !== 'TEACHER' ? <ScreenSkeleton /> : profileQuery.isError ? (
        <EmptyState loading={false} error={profileQuery.error?.message ?? 'Could not load student profile.'} onRetry={() => void profileQuery.refetch()} />
      ) : (
        <ScrollView className="flex-1 px-5 pt-4" contentContainerStyle={{ paddingBottom: 28, gap: 16 }}>
          {student ? (
            <>
              <Tabs
                items={tabs.map(({ key, label }) => ({ value: key, label }))}
                value={tab}
                onChange={setTab}
                accessibilityLabel="Student profile sections"
              />

              {tab === 'personal' ? (
                <View className="gap-3">
                  <AppCard>
                    <View className="mb-1 flex-row items-center gap-2"><UserRound size={17} color={PORTAL_COLORS.primary} /><Text className="text-sm font-bold text-navy dark:text-slate-100">{t("Personal information")}</Text></View>
                    <Text className="mb-1 text-[11px] text-navy-muted dark:text-slate-400">{t("Details recorded by your school")}</Text>
                    <InfoRow label="Date of birth" value={formatDate(student.dateOfBirth)} />
                    <InfoRow label="Gender" value={student.gender} />
                    <InfoRow label="Blood group" value={student.bloodGroup} />
                    <InfoRow label="Religion" value={student.religion} />
                    <InfoRow label="Nationality" value={student.nationality} />
                    <InfoRow label="Birth registration" value={student.birthRegNumber} />
                  </AppCard>
                  <AppCard>
                    <View className="mb-1 flex-row items-center gap-2"><MapPin size={17} color={PORTAL_COLORS.primary} /><Text className="text-sm font-bold text-navy dark:text-slate-100">{t("Addresses")}</Text></View>
                    <InfoRow label="Present address" value={student.presentAddress} />
                    <InfoRow label="Permanent address" value={student.permanentAddress} />
                    {!student.presentAddress && !student.permanentAddress ? <Text className="py-3 text-xs text-navy-muted dark:text-slate-400">{t("No address has been added to your profile.")}</Text> : null}
                  </AppCard>
                  <AppCard>
                    <View className="mb-1 flex-row items-center gap-2"><CalendarDays size={17} color={PORTAL_COLORS.primary} /><Text className="text-sm font-bold text-navy dark:text-slate-100">{t("School record")}</Text></View>
                    <InfoRow label="Admission number" value={student.admissionNumber} />
                    <InfoRow label="Admission date" value={formatDate(student.admittedAt)} />
                    <InfoRow label="Student status" value={student.status} />
                  </AppCard>
                </View>
              ) : tab === 'academic' ? (
                <View className="gap-3">
                  <AppCard>
                    <View className="mb-1 flex-row items-center gap-2"><GraduationCap size={18} color={PORTAL_COLORS.primary} /><Text className="text-sm font-bold text-navy dark:text-slate-100">{t("Enrollment history")}</Text></View>
                    {student.enrollments.length ? student.enrollments.map((entry) => (
                      <View key={entry.id} className="border-b border-canvas-border py-3 last:border-b-0 dark:border-white/10">
                        <View className="flex-row items-center justify-between gap-3"><Text className="flex-1 text-sm font-semibold text-navy dark:text-slate-100">{entry.schoolClass.name} · {entry.classSection.name}</Text><StatusBadge label={entry.status} tone={entry.status === 'ACTIVE' ? 'success' : 'neutral'} /></View>
                        <Text className="mt-1 text-xs text-navy-muted dark:text-slate-400">{entry.academicSession.name}{entry.academicGroup?.name ? ` · ${entry.academicGroup.name}` : ''}{entry.rollNumber ? ` · Roll ${entry.rollNumber}` : ''}</Text>
                        <Text className="mt-1 text-[11px] text-navy-muted dark:text-slate-400">{formatDate(entry.startsOn)}{entry.endsOn ? ` — ${formatDate(entry.endsOn)}` : ''}</Text>
                      </View>
                    )) : <Text className="py-4 text-xs text-navy-muted dark:text-slate-400">{t("No enrollment history available.")}</Text>}
                  </AppCard>
                </View>
              ) : tab === 'contacts' ? (
                <View className="gap-3">
                  <AppCard>
                    <View className="mb-1 flex-row items-center gap-2"><ContactRound size={17} color={PORTAL_COLORS.primary} /><Text className="text-sm font-bold text-navy dark:text-slate-100">{t("Account contact")}</Text></View>
                    <InfoRow label="Phone" value={user?.phone} />
                    <InfoRow label="Email" value={user?.email} />
                  </AppCard>
                  <AppCard>
                    <View className="mb-1 flex-row items-center gap-2"><ContactRound size={17} color={PORTAL_COLORS.primary} /><Text className="text-sm font-bold text-navy dark:text-slate-100">{t("Parent & guardian contacts")}</Text></View>
                    {student.parents.length ? student.parents.map((item, index) => (
                    <View key={`${item.parent.fullName}-${index}`} className="border-b border-canvas-border py-3 last:border-b-0 dark:border-white/10">
                      <Text className="text-sm font-semibold text-navy dark:text-slate-100">{item.parent.fullName}</Text>
                      <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">{item.relation}</Text>
                      <InfoRow label="Phone" value={item.parent.phone} />
                      <InfoRow label="Email" value={item.parent.email} />
                    </View>
                    )) : <Text className="py-4 text-xs text-navy-muted dark:text-slate-400">{t("No guardian records available.")}</Text>}
                    {student.emergencyContacts.length ? (
                    <View className="mt-4 border-t border-canvas-border pt-4 dark:border-white/10">
                      <Text className="mb-1 text-sm font-bold text-navy dark:text-slate-100">{t("Emergency contacts")}</Text>
                      {student.emergencyContacts.map((contact) => (
                        <View key={contact.id} className="border-b border-canvas-border py-3 last:border-b-0 dark:border-white/10">
                          <View className="flex-row items-center justify-between gap-3"><Text className="flex-1 text-sm font-semibold text-navy dark:text-slate-100">{contact.fullName}</Text><Text className="text-[11px] text-navy-muted dark:text-slate-400">{t("Priority")}{' '}{contact.priority}</Text></View>
                          <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">{contact.relation}{contact.canPickup ? ' · Can pick up student' : ''}</Text>
                          <InfoRow label="Phone" value={contact.phone} />
                        </View>
                      ))}
                    </View>
                    ) : null}
                  </AppCard>
                </View>
              ) : tab === 'documents' ? (
                <AppCard>
                  <View className="mb-1 flex-row items-center gap-2"><FileText size={17} color={PORTAL_COLORS.primary} /><Text className="text-sm font-bold text-navy dark:text-slate-100">{t("School documents")}</Text></View>
                  {student.documents.length ? student.documents.map((document) => (
                    <View key={document.id} className="border-b border-canvas-border py-3 last:border-b-0 dark:border-white/10">
                      <View className="flex-row items-center justify-between gap-3"><Text numberOfLines={2} className="flex-1 text-sm font-semibold text-navy dark:text-slate-100">{document.title}</Text>{document.isVerified ? <StatusBadge label="Verified" tone="success" /> : null}</View>
                      <Text className="mt-1 text-xs text-navy-muted dark:text-slate-400">{document.documentType.replaceAll('_', ' ')} {t("· Added")}{' '}{formatDate(document.uploadedAt)}</Text>
                      {document.mimeType ? <Text className="mt-1 text-[11px] text-navy-muted dark:text-slate-400">{document.mimeType}</Text> : null}
                    </View>
                  )) : null}
                  {student.certificates.length ? (
                    <View className="mt-4 border-t border-canvas-border pt-4 dark:border-white/10">
                      <Text className="mb-1 text-sm font-bold text-navy dark:text-slate-100">{t("Issued certificates")}</Text>
                      {student.certificates.map((certificate) => (
                        <View key={certificate.id} className="border-b border-canvas-border py-3 last:border-b-0 dark:border-white/10">
                          <Text className="text-sm font-semibold text-navy dark:text-slate-100">{t("Certificate")}{' '}{certificate.certificateNumber}</Text>
                          <Text className="mt-1 text-xs text-navy-muted dark:text-slate-400">{certificate.studentEnrollment.schoolClass.name} · {certificate.studentEnrollment.academicSession.name} {t("· Issued")}{' '}{formatDate(certificate.issuedAt)}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {student.documents.length === 0 && student.certificates.length === 0 ? <Text className="py-4 text-xs text-navy-muted dark:text-slate-400">{t("No documents or certificates have been added to your profile.")}</Text> : null}
                </AppCard>
              ) : (
                <AppCard>
                  <View className="mb-1 flex-row items-center gap-2"><ShieldAlert size={17} color={PORTAL_COLORS.primary} /><Text className="text-sm font-bold text-navy dark:text-slate-100">{t("Disciplinary history")}</Text></View>
                  {student.disciplinaryRecords.length ? student.disciplinaryRecords.map((record) => (
                    <View key={record.id} className="border-b border-canvas-border py-3 last:border-b-0 dark:border-white/10">
                      <View className="flex-row items-center justify-between gap-3"><Text className="text-sm font-semibold text-navy dark:text-slate-100">{formatDate(record.incidentDate)}</Text><StatusBadge label={record.severity} tone={record.severity === 'MINOR' ? 'neutral' : 'warning'} /></View>
                      <Text className="mt-2 text-xs leading-5 text-navy dark:text-slate-200">{record.summary}</Text>
                      <InfoRow label="Action taken" value={record.actionTaken} />
                    </View>
                  )) : <Text className="py-4 text-xs text-navy-muted dark:text-slate-400">{t("No disciplinary records are available.")}</Text>}
                </AppCard>
              )}
            </>
          ) : user?.type === 'TEACHER' ? (
            <View className="gap-3">
              <AppCard>
                <View className="mb-1 flex-row items-center gap-2">
                  <UserRound size={17} color={PORTAL_COLORS.primary} />
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {t('Faculty profile')}
                  </Text>
                </View>
                <InfoRow label="Employee ID" value={user.employeeIDCard} />
                <InfoRow label="Teacher code" value={user.teacherProfile?.teacherCode} />
                <InfoRow label="Department" value={user.teacherProfile?.department} />
                <InfoRow label="Email" value={user.email} />
                <InfoRow label="Phone" value={user.phone} />
              </AppCard>
              <AppCard className="gap-2.5">
                <View className="flex-row items-center gap-2">
                  <GraduationCap size={18} color={PORTAL_COLORS.primary} />
                  <Text className="text-sm font-bold text-navy dark:text-slate-100">
                    {t('Teaching load')}
                  </Text>
                </View>
                <InfoRow
                  label="Weekly periods"
                  value={String((teacherSlotsQuery.data ?? []).length)}
                />
                <View className="flex-row flex-wrap gap-1.5 pt-1">
                  {[
                    ...new Set(
                      (teacherSlotsQuery.data ?? [])
                        .map((s) => s.schoolSubject?.name)
                        .filter((name): name is string => Boolean(name)),
                    ),
                  ].map((subject) => (
                    <StatusBadge key={subject} label={subject} tone="info" />
                  ))}
                </View>
              </AppCard>
              <Pressable
                onPress={() => navigate('settings')}
                className="flex-row items-center justify-center gap-2 rounded-2xl border border-canvas-border bg-white py-3.5 dark:border-white/10 dark:bg-navy-card"
              >
                <Settings2 size={16} color={PORTAL_COLORS.primary} />
                <Text className="text-xs font-bold text-primary">
                  {t('Open App Settings')}
                </Text>
              </Pressable>
            </View>
          ) : <AppCard><Text className="text-sm font-semibold text-navy dark:text-slate-100">{t("Student profile unavailable")}</Text></AppCard>}
        </ScrollView>
      )}
    </View>
  );
}
