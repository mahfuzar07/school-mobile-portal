import {
  Award,
  BookOpen,
  Bus,
  CalendarCheck,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  NotebookPen,
  Timer,
  type LucideIcon,
} from 'lucide-react-native';
import type { AppRoute } from '@/stores/useMobileNavigationStore';
import type { ModuleAccentKey } from '@/theme/designSystem';

export interface StudentModuleConfig {
  route: AppRoute;
  label: string;
  shortLabel: string;
  subtitle: string;
  accent: ModuleAccentKey;
  Icon: LucideIcon;
  feature?: string | null;
  group: 'learning' | 'records' | 'school';
}

export const STUDENT_MODULES: StudentModuleConfig[] = [
  {
    route: 'homework',
    label: 'Homework',
    shortLabel: 'Homework',
    subtitle: 'Tasks & feedback',
    accent: 'amber',
    Icon: ClipboardList,
    group: 'learning',
  },
  {
    route: 'timetable',
    label: 'Class Routine',
    shortLabel: 'Routine',
    subtitle: 'Weekly timetable',
    accent: 'indigo',
    Icon: Clock,
    group: 'learning',
  },
  {
    route: 'results',
    label: 'Exam Results',
    shortLabel: 'Results',
    subtitle: 'Grades & marksheet',
    accent: 'orange',
    Icon: Award,
    group: 'learning',
  },
  {
    route: 'attendance',
    label: 'Attendance',
    shortLabel: 'Attendance',
    subtitle: 'Daily punctuality',
    accent: 'emerald',
    Icon: CalendarCheck,
    group: 'records',
  },
  {
    route: 'quizzes',
    label: 'Quizzes',
    shortLabel: 'Quizzes',
    subtitle: 'Practice & scores',
    accent: 'violet',
    Icon: Timer,
    group: 'learning',
  },
  {
    route: 'fees',
    label: 'Fees & Tuition',
    shortLabel: 'Fees',
    subtitle: 'Invoices & receipts',
    accent: 'sky',
    Icon: CreditCard,
    feature: 'school_fees',
    group: 'school',
  },
  {
    route: 'learning',
    label: 'Study Materials',
    shortLabel: 'Materials',
    subtitle: 'Notes & syllabus',
    accent: 'cyan',
    Icon: BookOpen,
    feature: 'academics_learning',
    group: 'learning',
  },
  {
    route: 'leaves',
    label: 'Leave Requests',
    shortLabel: 'Leaves',
    subtitle: 'Apply & track approval',
    accent: 'rose',
    Icon: NotebookPen,
    group: 'records',
  },
  {
    route: 'campus',
    label: 'Campus Services',
    shortLabel: 'Campus',
    subtitle: 'Library, bus & hostel info',
    accent: 'teal',
    Icon: Bus,
    group: 'records',
  },
  {
    route: 'certificates',
    label: 'Certificates',
    shortLabel: 'Certificates',
    subtitle: 'Admit cards & certificates',
    accent: 'slate',
    Icon: FileText,
    group: 'records',
  },
];

export const HOME_QUICK_ROUTES: AppRoute[] = [
  'homework',
  'timetable',
  'results',
  'attendance',
  'quizzes',
  'fees',
  'learning',
  'leaves',
  'campus',
];

export const PARENT_HOME_QUICK_ROUTES: AppRoute[] = [
  'fees',
  'attendance',
  'results',
  'campus',
  'homework',
  'timetable',
  'quizzes',
  'leaves',
];

export const ACADEMIC_RECORD_ROUTES: AppRoute[] = [
  'attendance',
  'leaves',
  'campus',
  'certificates',
];
