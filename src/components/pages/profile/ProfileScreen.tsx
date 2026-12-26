import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeftRight,
  CalendarDays,
  CheckCircle2,
  Droplet,
  QrCode,
  Sparkles,
} from 'lucide-react-native';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { ScreenSkeleton } from '@/components/ui/ScreenSkeleton';
import { Tabs } from '@/components/ui/tabs';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAppData } from '@/hooks/use-appdata';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { formatShortDate } from '@/lib/formatters';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { getAppLocale } from '@/i18n';
import type {
  StudentPortalProfile,
  TeacherTimetableSlot,
} from '@/types/portal';
import ProfileAcademicTab from './ProfileAcademicTab';
import ProfileContactsTab from './ProfileContactsTab';
import ProfileDocumentsTab from './ProfileDocumentsTab';
import ProfileHistoryTab from './ProfileHistoryTab';
import ProfilePersonalTab from './ProfilePersonalTab';
import ProfileTeacherView from './ProfileTeacherView';
import { StudentIdCardModal } from './StudentIdCardModal';

type ProfileTab =
  | 'personal'
  | 'academic'
  | 'contacts'
  | 'documents'
  | 'disciplinary';

const TABS: Array<{ key: ProfileTab; label: string }> = [
  { key: 'personal', label: 'Basics' },
  { key: 'academic', label: 'School' },
  { key: 'contacts', label: 'Contacts' },
  { key: 'documents', label: 'Documents' },
  { key: 'disciplinary', label: 'History' },
];

function HeaderChip({
  icon,
  label,
}: {
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <View className="flex-row items-center gap-1.5 rounded-full border border-canvas-border bg-white px-3 py-1.5 dark:border-white/10 dark:bg-white/[0.06]">
      {icon}
      <Text className="text-[11px] font-semibold text-navy dark:text-slate-200">
        {label}
      </Text>
    </View>
  );
}

function formatDate(value?: string | null) {
  return formatShortDate(value, getAppLocale());
}

export default function ProfileScreen() {
  const { t } = useTranslation();
  const { user, selectedStudentId } = useAuthStore();
  const { openDrawer } = useLayoutStore();
  const navigate = useMobileNavigationStore((s) => s.setActiveTab);
  const [tab, setTab] = useState<ProfileTab>('personal');
  const [idCardOpen, setIdCardOpen] = useState(false);

  const isStaff = user?.type === 'TEACHER' || user?.type === 'ADMIN';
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
    enabled: Boolean(selectedStudentId && !isStaff),
  });

  const student = profileQuery.data;
  const currentEnrollment =
    student?.enrollments.find((entry) => entry.status === 'ACTIVE') ??
    student?.enrollments[0];
  const schoolClassLabel = currentEnrollment
    ? `${currentEnrollment.schoolClass.name} · ${currentEnrollment.classSection.name}`
    : null;
  const displayName = student
    ? `${student.firstName} ${student.lastName}`.trim()
    : isStaff
      ? `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() ||
        (user?.type === 'ADMIN' ? 'Principal / Admin' : 'Teacher')
      : user?.parentProfile?.fullName ?? 'Student';

  const children = user?.parentProfile?.students ?? [];
  const selectedChild =
    children.find((child) => child.student.id === selectedStudentId) ??
    children[0];

  const roleLabel =
    user?.type === 'PARENT'
      ? `${t('Parent')} · ${selectedChild?.relation ?? t('Family account')}`
      : user?.type === 'ADMIN'
        ? t('Principal / Admin')
        : user?.type === 'TEACHER'
          ? t('Teacher')
          : t('Student');

  const subtitle = student?.admissionNumber
    ? `ID-${student.admissionNumber}`
    : user?.employeeIDCard
      ? `ID-${user.employeeIDCard}`
      : user?.phone ?? user?.email ?? t('Projuktik School account');

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title={displayName}
        subtitle={subtitle}
        avatarName={displayName}
        avatarUrl={student?.photoUrl}
        headerMeta={
          <>
            <View className="flex-row items-center gap-1.5 rounded-full bg-primary-soft px-3 py-1.5 dark:bg-primary/15">
              <Sparkles size={12} color="#ea580c" />
              <Text className="text-[11px] font-bold text-primary">
                {roleLabel}
              </Text>
            </View>
            <StatusBadge
              label={student?.status ?? user?.type ?? 'ACCOUNT'}
              tone={student?.status === 'ACTIVE' ? 'success' : 'info'}
            />
            {student?.gender ? (
              <HeaderChip label={t(student.gender)} icon={null} />
            ) : null}
            {student?.bloodGroup ? (
              <HeaderChip
                label={student.bloodGroup}
                icon={<Droplet size={11} color="#e11d48" />}
              />
            ) : null}
            {user?.type === 'PARENT' && children.length > 1 ? (
              <Pressable
                onPress={() => openDrawer({ drawerType: 'child-switcher' })}
                accessibilityRole="button"
                accessibilityLabel={t('Switch child')}
                className="flex-row items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 active:opacity-80"
              >
                <ArrowLeftRight size={12} color="#ffffff" />
                <Text className="text-[11px] font-bold text-white">
                  {t('Switch child')}
                </Text>
              </Pressable>
            ) : null}
          </>
        }
      />

      {profileQuery.isLoading && !isStaff ? (
        <ScreenSkeleton />
      ) : profileQuery.isError ? (
        <EmptyState
          loading={false}
          error={profileQuery.error?.message ?? 'Could not load student profile.'}
          onRetry={() => void profileQuery.refetch()}
        />
      ) : (
        <ScrollView
          className="flex-1 px-5 pt-4"
          contentContainerStyle={{ paddingBottom: 32, gap: 14 }}
          showsVerticalScrollIndicator={false}
        >
          {student ? (
            <>
              <View className="flex-row items-center gap-2.5 rounded-2xl border border-canvas-border bg-white px-4 py-3 dark:border-white/10 dark:bg-navy-card">
                <View className="h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/12">
                  <CheckCircle2 size={18} color="#059669" />
                </View>
                <View className="min-w-0 flex-1">
                  <Text className="text-xs font-bold text-navy dark:text-slate-100">
                    {schoolClassLabel ?? t('Student profile')}
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                    {t('Admitted')} {formatDate(student.admittedAt)}
                    {student.admissionNumber
                      ? ` · ${t('Admission number')} ${student.admissionNumber}`
                      : ''}
                  </Text>
                </View>
                <CalendarDays size={17} color="#64748b" />
              </View>

              <Pressable
                onPress={() => setIdCardOpen(true)}
                accessibilityRole="button"
                className="flex-row items-center justify-center gap-2 rounded-2xl border border-primary/25 bg-primary-soft py-3 active:opacity-85 dark:bg-primary/15"
              >
                <QrCode size={16} color="#ea580c" />
                <Text className="text-xs font-bold text-primary">
                  {t('View Digital ID Card (QR)')}
                </Text>
              </Pressable>

              <StudentIdCardModal
                visible={idCardOpen}
                student={student}
                classLabel={schoolClassLabel}
                onClose={() => setIdCardOpen(false)}
              />

              <Tabs
                items={TABS.map(({ key, label }) => ({ value: key, label }))}
                value={tab}
                onChange={setTab}
                accessibilityLabel="Student profile sections"
              />

              {tab === 'personal' ? (
                <ProfilePersonalTab student={student} />
              ) : tab === 'academic' ? (
                <ProfileAcademicTab student={student} />
              ) : tab === 'contacts' ? (
                <ProfileContactsTab student={student} user={user} />
              ) : tab === 'documents' ? (
                <ProfileDocumentsTab student={student} />
              ) : (
                <ProfileHistoryTab student={student} />
              )}
            </>
          ) : isStaff ? (
            <ProfileTeacherView
              user={user}
              slots={teacherSlotsQuery.data ?? []}
              onOpenSettings={() => navigate('settings')}
            />
          ) : (
            <EmptyState emptyText="Student profile unavailable" />
          )}
        </ScrollView>
      )}
    </View>
  );
}
