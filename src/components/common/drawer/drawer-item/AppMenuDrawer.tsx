import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Award,
  Bell,
  BookOpen,
  Bus,
  CalendarCheck,
  CalendarDays,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  Home,
  LogOut,
  MessageSquare,
  NotebookPen,
  Settings2,
  ShieldCheck,
  Sparkles,
  Timer,
  User,
  X,
  type LucideIcon,
} from 'lucide-react-native';
import { Avatar } from '@/components/ui/Avatar';
import { useMobileEntitlements } from '@/hooks/use-entitlements';
import { useSessionInfo } from '@/hooks/use-session-info';
import { formatShortDate } from '@/lib/formatters';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';
import type { AppRoute } from '@/stores/useMobileNavigationStore';

interface DrawerLink {
  route: AppRoute;
  label: string;
  Icon: LucideIcon;
  feature?: string | null;
}

interface DrawerSection {
  title: string;
  links: DrawerLink[];
}

const STUDENT_SECTIONS: DrawerSection[] = [
  {
    title: 'Overview',
    links: [
      { route: 'home', label: 'Dashboard', Icon: Home },
      { route: 'academic', label: 'Academic Hub', Icon: BookOpen },
    ],
  },
  {
    title: 'Academics',
    links: [
      { route: 'attendance', label: 'Attendance', Icon: CalendarCheck },
      { route: 'timetable', label: 'Class Routine', Icon: Clock },
      { route: 'results', label: 'Exam Results', Icon: Award },
      { route: 'homework', label: 'Homework', Icon: ClipboardList },
      { route: 'quizzes', label: 'Quizzes', Icon: Timer },
      { route: 'learning', label: 'Study Materials & Syllabus', Icon: BookOpen, feature: 'academics_learning' },
      { route: 'certificates', label: 'Certificates', Icon: FileText },
    ],
  },
  {
    title: 'School',
    links: [
      { route: 'fees', label: 'Fees & Tuition', Icon: CreditCard, feature: 'finance' },
      { route: 'leaves', label: 'Leave Requests', Icon: NotebookPen },
      { route: 'ptm', label: 'PTM Meetings', Icon: CalendarDays },
      { route: 'campus', label: 'Campus Services', Icon: Bus },
      { route: 'calendar', label: 'Calendar', Icon: CalendarDays, feature: 'school_calendar' },
      { route: 'notices', label: 'Notices & Events', Icon: Bell, feature: 'notices' },
      { route: 'message', label: 'Messages', Icon: MessageSquare, feature: 'live_chat' },
      { route: 'ai-assistant', label: 'AI Study Assistant', Icon: Sparkles },
    ],
  },
  {
    title: 'Account',
    links: [
      { route: 'notifications', label: 'Notifications', Icon: Bell },
      { route: 'profile', label: 'Profile', Icon: User },
      { route: 'settings', label: 'Settings', Icon: Settings2 },
    ],
  },
];

const TEACHER_SECTIONS: DrawerSection[] = [
  {
    title: 'Overview',
    links: [{ route: 'home', label: 'Teacher Workspace', Icon: Home }],
  },
  {
    title: 'Teaching',
    links: [
      { route: 'teacher-attendance', label: 'Take Attendance', Icon: CalendarCheck },
      { route: 'teacher-homework', label: 'Homework & Grading', Icon: ClipboardList, feature: 'academics_learning' },
      { route: 'teacher-lesson-plans', label: 'Lesson Plans', Icon: BookOpen, feature: 'academics_learning' },
      { route: 'teacher-learning', label: 'Materials & Syllabus', Icon: BookOpen, feature: 'academics_learning' },
      { route: 'teacher-quizzes', label: 'Online Quizzes', Icon: Timer, feature: 'academics_learning' },
      { route: 'teacher-exams', label: 'Exams & Marks', Icon: Award, feature: 'academics_exams' },
      { route: 'teacher-leaves', label: 'Leave Requests', Icon: NotebookPen },
      { route: 'teacher-ptm', label: 'PTM Schedule', Icon: CalendarDays },
      { route: 'driver-gps', label: 'Bus GPS Broadcaster', Icon: Bus, feature: 'transport' },
      { route: 'ai-assistant', label: 'AI Assistant', Icon: Sparkles },
    ],
  },
  {
    title: 'School',
    links: [
      { route: 'calendar', label: 'Calendar', Icon: CalendarDays, feature: 'school_calendar' },
      { route: 'notices', label: 'Notices & Events', Icon: Bell, feature: 'notices' },
      { route: 'message', label: 'Messages', Icon: MessageSquare, feature: 'live_chat' },
    ],
  },
  {
    title: 'Account',
    links: [
      { route: 'notifications', label: 'Notifications', Icon: Bell },
      { route: 'profile', label: 'Profile', Icon: User },
      { route: 'settings', label: 'Settings', Icon: Settings2 },
    ],
  },
];

const ADMIN_SECTIONS: DrawerSection[] = [
  {
    title: 'Overview',
    links: [
      { route: 'home', label: 'Executive Dashboard', Icon: ShieldCheck },
      { route: 'notices', label: 'Notices & Broadcasts', Icon: Bell, feature: 'notices' },
      { route: 'calendar', label: 'School Calendar', Icon: CalendarDays, feature: 'school_calendar' },
    ],
  },
  {
    title: 'Operations',
    links: [
      { route: 'teacher-leaves', label: 'Leave Approvals', Icon: NotebookPen },
      { route: 'teacher-attendance', label: 'Attendance Register', Icon: CalendarCheck },
      { route: 'teacher-exams', label: 'Exams & Merit Lists', Icon: Award, feature: 'academics_exams' },
      { route: 'teacher-lesson-plans', label: 'Lesson Plans', Icon: BookOpen, feature: 'academics_learning' },
      { route: 'teacher-ptm', label: 'PTM Schedule', Icon: CalendarDays },
      { route: 'driver-gps', label: 'Bus GPS Broadcaster', Icon: Bus, feature: 'transport' },
      { route: 'ai-assistant', label: 'AI Assistant', Icon: Sparkles },
    ],
  },
  {
    title: 'Account',
    links: [
      { route: 'notifications', label: 'Notifications', Icon: Bell },
      { route: 'profile', label: 'Profile', Icon: User },
      { route: 'settings', label: 'Settings', Icon: Settings2 },
    ],
  },
];

export default function AppMenuDrawer() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const selectedStudentId = useAuthStore((s) => s.selectedStudentId);
  const selectStudent = useAuthStore((s) => s.selectStudent);
  const signOut = useAuthStore((s) => s.signOut);
  const tenant = useTenantStore((s) => s.tenant);
  const activeTab = useMobileNavigationStore((s) => s.activeTab);
  const openScreen = useMobileNavigationStore((s) => s.openScreen);
  const { closeDrawer, showToast } = useLayoutStore();
  const { isFeatureEnabled } = useMobileEntitlements();
  const session = useSessionInfo();

  const isTeacher = user?.type === 'TEACHER';
  const isAdmin = user?.type === 'ADMIN';
  const children = user?.parentProfile?.students ?? [];
  const sections = (isAdmin ? ADMIN_SECTIONS : isTeacher ? TEACHER_SECTIONS : STUDENT_SECTIONS)
    .map((section) => ({
      ...section,
      links: section.links.filter((link) => isFeatureEnabled(link.feature)),
    }))
    .filter((section) => section.links.length > 0);

  const displayName = isTeacher || isAdmin
    ? `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim() || t(isAdmin ? 'Principal / Admin' : 'Teacher')
    : user?.parentProfile?.fullName ||
      [user?.firstName, user?.lastName].filter(Boolean).join(' ') ||
      t('Student');

  const roleLabel = isAdmin
    ? t('Principal / Admin')
    : isTeacher
      ? t('Teacher')
      : user?.type === 'PARENT'
        ? t('Parent account')
        : t('Student account');

  const sessionExpiry = formatShortDate(session?.expiresAt ?? null, getAppLocale());

  function goTo(route: AppRoute) {
    closeDrawer();
    setTimeout(() => openScreen(route), 90);
  }

  return (
    <View
      className="h-full flex-col bg-canvas dark:bg-navy-dark"
      style={{ paddingBottom: Math.max(insets.bottom, 14) }}
    >
      <View
        className="rounded-br-[28px] bg-[#16233d] px-5 pb-5 dark:bg-navy-card"
        style={{ paddingTop: Math.max(insets.top, 16) + 10 }}
      >
        <View className="flex-row items-center gap-3">
          <Avatar name={displayName} size="md" />
          <View className="flex-1">
            <Text numberOfLines={1} className="text-base font-bold text-white">
              {displayName}
            </Text>
            <Text numberOfLines={1} className="mt-0.5 text-[11px] font-medium text-slate-300">
              {roleLabel}
              {user?.employeeIDCard
                ? ` · ${user.employeeIDCard}`
                : user?.email
                  ? ` · ${user.email}`
                  : user?.phone
                    ? ` · ${user.phone}`
                    : ''}
            </Text>
          </View>
          <Pressable
            onPress={closeDrawer}
            accessibilityRole="button"
            accessibilityLabel={t('Close navigation menu')}
            className="h-9 w-9 items-center justify-center rounded-full bg-white/10"
          >
            <X size={17} color="#ffffff" />
          </Pressable>
        </View>

        <View className="mt-4 rounded-2xl bg-white/10 p-3">
          <Text className="text-[9.5px] font-bold uppercase tracking-widest text-slate-300">
            {t('School workspace')}
          </Text>
          <Text numberOfLines={1} className="mt-0.5 text-sm font-bold text-white">
            {tenant?.name ?? t('Projuktik School')}
          </Text>
        </View>

        {children.length > 1 ? (
          <View className="mt-3">
            <Text className="mb-1.5 text-[9.5px] font-bold uppercase tracking-widest text-slate-300">
              {t('Linked children')}
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {children.map(({ student }) => {
                const active = student.id === selectedStudentId;
                return (
                  <Pressable
                    key={student.id}
                    onPress={() => {
                      if (!active) {
                        selectStudent(student.id);
                        showToast({
                          message: t('Switched to {{name}}', {
                            name: `${student.firstName} ${student.lastName}`,
                          }),
                          type: 'info',
                        });
                      }
                      closeDrawer();
                    }}
                    className={`rounded-full border px-3 py-1.5 ${
                      active
                        ? 'border-primary bg-primary'
                        : 'border-white/15 bg-white/5'
                    }`}
                  >
                    <Text
                      numberOfLines={1}
                      className={`text-[11px] font-semibold ${
                        active ? 'text-white' : 'text-slate-200'
                      }`}
                    >
                      {student.firstName} {student.lastName}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>

      <ScrollView
        className="flex-1 px-3.5 pt-3"
        contentContainerStyle={{ paddingBottom: 14, gap: 10 }}
        showsVerticalScrollIndicator={false}
      >
        {sections.map((section) => (
          <View key={section.title} className="gap-1">
            <Text className="px-2 pb-1 text-[10px] font-bold uppercase tracking-widest text-navy-muted dark:text-slate-500">
              {t(section.title)}
            </Text>
            {section.links.map(({ route, label, Icon }) => {
              const active = activeTab === route;
              return (
                <Pressable
                  key={route}
                  onPress={() => goTo(route)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={t(label)}
                  className={`min-h-11 flex-row items-center gap-3 rounded-2xl px-2.5 py-2 active:opacity-80 ${
                    active ? 'bg-primary-soft dark:bg-white/10' : ''
                  }`}
                >
                  {active ? (
                    <View className="absolute left-1 h-5 w-[3px] rounded-full bg-[#c2410c] dark:bg-primary" />
                  ) : null}
                  <View
                    className={`h-9 w-9 items-center justify-center rounded-xl ${
                      active ? 'bg-primary' : 'bg-primary-soft dark:bg-white/5'
                    }`}
                  >
                    <Icon
                      size={17}
                      color={active ? '#ffffff' : PORTAL_COLORS.primary}
                      strokeWidth={active ? 2.3 : 2}
                    />
                  </View>
                  <Text
                    numberOfLines={1}
                    className={`flex-1 text-[13px] ${
                      active
                        ? 'font-bold text-primary-text dark:text-primary'
                        : 'font-semibold text-navy dark:text-slate-200'
                    }`}
                  >
                    {t(label)}
                  </Text>
                  {active ? (
                    <View className="h-1.5 w-1.5 rounded-full bg-primary" />
                  ) : (
                    <ChevronRight size={14} color={PORTAL_COLORS.navyMuted} />
                  )}
                </Pressable>
              );
            })}
          </View>
        ))}
      </ScrollView>

      <View className="border-t border-canvas-border px-4 pt-3 dark:border-white/10">
        <Text className="mb-2 text-[10px] text-navy-muted dark:text-slate-400">
          {sessionExpiry
            ? t('Session stays signed in until {{date}}', { date: sessionExpiry })
            : t('Protected session · refresh happens automatically')}
        </Text>
        <Pressable
          onPress={() => {
            closeDrawer();
            void signOut();
          }}
          accessibilityRole="button"
          accessibilityLabel={t('Sign out')}
          className="flex-row items-center justify-center gap-2 rounded-2xl border border-rose-500/25 bg-rose-500/10 py-3"
        >
          <LogOut size={16} color="#be123c" />
          <Text className="text-sm font-bold text-rose-700 dark:text-rose-400">
            {t('Sign out')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
