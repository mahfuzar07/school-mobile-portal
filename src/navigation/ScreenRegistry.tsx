import React from 'react';
import AcademicScreen from '@/components/pages/academic/AcademicScreen';
import AdminWorkspaceScreen from '@/components/pages/admin/AdminWorkspaceScreen';
import AiAssistantScreen from '@/components/pages/ai/AiAssistantScreen';
import AttendanceScreen from '@/components/pages/attendance/AttendanceScreen';
import CalendarScreen from '@/components/pages/calendar/CalendarScreen';
import CampusServicesScreen from '@/components/pages/campus/CampusServicesScreen';
import CertificatesScreen from '@/components/pages/certificates/CertificatesScreen';
import FeesScreen from '@/components/pages/fees/FeesScreen';
import HomeScreen from '@/components/pages/home/HomeScreen';
import HomeworkScreen from '@/components/pages/homework/HomeworkScreen';
import LearningScreen from '@/components/pages/learning/LearningScreen';
import LeavesScreen from '@/components/pages/leaves/LeavesScreen';
import MessagesScreen from '@/components/pages/messages/MessagesScreen';
import NoticesScreen from '@/components/pages/notices/NoticesScreen';
import NotificationsScreen from '@/components/pages/notices/NotificationsScreen';
import ProfileScreen from '@/components/pages/profile/ProfileScreen';
import PtmScreen from '@/components/pages/ptm/PtmScreen';
import SettingsScreen from '@/components/pages/profile/SettingsScreen';
import QuizzesScreen from '@/components/pages/quizzes/QuizzesScreen';
import ResultsScreen from '@/components/pages/results/ResultsScreen';
import DriverGpsScreen from '@/components/pages/teacher/DriverGpsScreen';
import TeacherAttendanceScreen from '@/components/pages/teacher/TeacherAttendanceScreen';
import TeacherExamMarksScreen from '@/components/pages/teacher/TeacherExamMarksScreen';
import TeacherHomeworkScreen from '@/components/pages/teacher/TeacherHomeworkScreen';
import TeacherLearningScreen from '@/components/pages/teacher/TeacherLearningScreen';
import TeacherLessonPlansScreen from '@/components/pages/teacher/TeacherLessonPlansScreen';
import TeacherLeavesScreen from '@/components/pages/teacher/TeacherLeavesScreen';
import TeacherPtmScreen from '@/components/pages/teacher/TeacherPtmScreen';
import TeacherQuizzesScreen from '@/components/pages/teacher/TeacherQuizzesScreen';
import TeacherWorkspaceScreen from '@/components/pages/teacher/TeacherWorkspaceScreen';
import TimetableScreen from '@/components/pages/timetable/TimetableScreen';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import type { PortalUserType } from '@/types/portal';

interface ScreenRegistryProps {
  activeTab: AppRoute;
  userType: PortalUserType;
  onNavigate: (route: AppRoute) => void;
  onGoBack: () => void;
}

export function ScreenRegistry({
  activeTab,
  userType,
  onNavigate,
  onGoBack,
}: ScreenRegistryProps) {
  switch (activeTab) {
    case 'home':
      return userType === 'ADMIN' ? (
        <AdminWorkspaceScreen onNavigate={onNavigate} />
      ) : userType === 'TEACHER' ? (
        <TeacherWorkspaceScreen onNavigate={onNavigate} />
      ) : (
        <HomeScreen onNavigate={onNavigate} />
      );
    case 'admin-home':
      return <AdminWorkspaceScreen onNavigate={onNavigate} />;
    case 'ai-assistant':
      return <AiAssistantScreen />;
    case 'message':
      return <MessagesScreen />;
    case 'calendar':
      return <CalendarScreen />;
    case 'academic':
      return <AcademicScreen onNavigate={onNavigate} />;
    case 'attendance':
      return <AttendanceScreen />;
    case 'timetable':
      return <TimetableScreen />;
    case 'results':
      return <ResultsScreen />;
    case 'homework':
      return <HomeworkScreen />;
    case 'quizzes':
      return <QuizzesScreen />;
    case 'learning':
      return <LearningScreen />;
    case 'leaves':
      return <LeavesScreen />;
    case 'campus':
      return <CampusServicesScreen />;
    case 'ptm':
      return <PtmScreen />;
    case 'certificates':
      return <CertificatesScreen />;
    case 'teacher-attendance':
      return <TeacherAttendanceScreen />;
    case 'teacher-homework':
      return <TeacherHomeworkScreen />;
    case 'teacher-leaves':
      return <TeacherLeavesScreen />;
    case 'teacher-exams':
      return <TeacherExamMarksScreen />;
    case 'teacher-learning':
      return <TeacherLearningScreen />;
    case 'teacher-lesson-plans':
      return <TeacherLessonPlansScreen />;
    case 'teacher-ptm':
      return <TeacherPtmScreen />;
    case 'driver-gps':
      return <DriverGpsScreen />;
    case 'teacher-quizzes':
      return <TeacherQuizzesScreen />;
    case 'fees':
      return <FeesScreen />;
    case 'notices':
      return <NoticesScreen />;
    case 'notifications':
      return <NotificationsScreen onBack={onGoBack} />;
    case 'profile':
      return <ProfileScreen />;
    case 'settings':
      return <SettingsScreen onBack={onGoBack} />;
    default:
      return null;
  }
}
