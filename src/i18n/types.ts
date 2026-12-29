import type common from '@/locales/en/common.json';
import type navigation from '@/locales/en/navigation.json';
import type auth from '@/locales/en/auth.json';
import type home from '@/locales/en/home.json';
import type academic from '@/locales/en/academic.json';
import type attendance from '@/locales/en/attendance.json';
import type results from '@/locales/en/results.json';
import type homework from '@/locales/en/homework.json';
import type quizzes from '@/locales/en/quizzes.json';
import type fees from '@/locales/en/fees.json';
import type messages from '@/locales/en/messages.json';
import type notices from '@/locales/en/notices.json';
import type leaves from '@/locales/en/leaves.json';
import type campus from '@/locales/en/campus.json';
import type profile from '@/locales/en/profile.json';
import type teacher from '@/locales/en/teacher.json';
import type admin from '@/locales/en/admin.json';
import type ai from '@/locales/en/ai.json';

export interface MobileTranslationResources {
  common: typeof common;
  navigation: typeof navigation;
  auth: typeof auth;
  home: typeof home;
  academic: typeof academic;
  attendance: typeof attendance;
  results: typeof results;
  homework: typeof homework;
  quizzes: typeof quizzes;
  fees: typeof fees;
  messages: typeof messages;
  notices: typeof notices;
  leaves: typeof leaves;
  campus: typeof campus;
  profile: typeof profile;
  teacher: typeof teacher;
  admin: typeof admin;
  ai: typeof ai;
}

export type MobileTranslationKey = {
  [Ns in keyof MobileTranslationResources]: keyof MobileTranslationResources[Ns];
}[keyof MobileTranslationResources];
