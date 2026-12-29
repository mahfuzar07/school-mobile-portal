import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { I18nManager } from 'react-native';
import { initReactI18next, useTranslation } from 'react-i18next';
import {
  type AppLanguage,
  DEFAULT_LANGUAGE,
  LANGUAGE_META,
  MOBILE_I18N_NAMESPACES,
  type MobileI18nNamespace,
  normalizeLanguage,
  SUPPORTED_LANGUAGES,
} from './config';

import enCommon from '@/locales/en/common.json';
import enNavigation from '@/locales/en/navigation.json';
import enAuth from '@/locales/en/auth.json';
import enHome from '@/locales/en/home.json';
import enAcademic from '@/locales/en/academic.json';
import enAttendance from '@/locales/en/attendance.json';
import enResults from '@/locales/en/results.json';
import enHomework from '@/locales/en/homework.json';
import enQuizzes from '@/locales/en/quizzes.json';
import enFees from '@/locales/en/fees.json';
import enMessages from '@/locales/en/messages.json';
import enNotices from '@/locales/en/notices.json';
import enLeaves from '@/locales/en/leaves.json';
import enCampus from '@/locales/en/campus.json';
import enProfile from '@/locales/en/profile.json';
import enTeacher from '@/locales/en/teacher.json';
import enAdmin from '@/locales/en/admin.json';
import enAi from '@/locales/en/ai.json';

import bnCommon from '@/locales/bn/common.json';
import bnNavigation from '@/locales/bn/navigation.json';
import bnAuth from '@/locales/bn/auth.json';
import bnHome from '@/locales/bn/home.json';
import bnAcademic from '@/locales/bn/academic.json';
import bnAttendance from '@/locales/bn/attendance.json';
import bnResults from '@/locales/bn/results.json';
import bnHomework from '@/locales/bn/homework.json';
import bnQuizzes from '@/locales/bn/quizzes.json';
import bnFees from '@/locales/bn/fees.json';
import bnMessages from '@/locales/bn/messages.json';
import bnNotices from '@/locales/bn/notices.json';
import bnLeaves from '@/locales/bn/leaves.json';
import bnCampus from '@/locales/bn/campus.json';
import bnProfile from '@/locales/bn/profile.json';
import bnTeacher from '@/locales/bn/teacher.json';
import bnAdmin from '@/locales/bn/admin.json';
import bnAi from '@/locales/bn/ai.json';

export type { AppLanguage, MobileI18nNamespace };
export {
  DEFAULT_LANGUAGE,
  LANGUAGE_META,
  MOBILE_I18N_NAMESPACES,
  normalizeLanguage,
  SUPPORTED_LANGUAGES,
};

const LANGUAGE_STORAGE_KEY = 'educore-app-language';

const resources = {
  en: {
    common: enCommon,
    navigation: enNavigation,
    auth: enAuth,
    home: enHome,
    academic: enAcademic,
    attendance: enAttendance,
    results: enResults,
    homework: enHomework,
    quizzes: enQuizzes,
    fees: enFees,
    messages: enMessages,
    notices: enNotices,
    leaves: enLeaves,
    campus: enCampus,
    profile: enProfile,
    teacher: enTeacher,
    admin: enAdmin,
    ai: enAi,
  },
  bn: {
    common: bnCommon,
    navigation: bnNavigation,
    auth: bnAuth,
    home: bnHome,
    academic: bnAcademic,
    attendance: bnAttendance,
    results: bnResults,
    homework: bnHomework,
    quizzes: bnQuizzes,
    fees: bnFees,
    messages: bnMessages,
    notices: bnNotices,
    leaves: bnLeaves,
    campus: bnCampus,
    profile: bnProfile,
    teacher: bnTeacher,
    admin: bnAdmin,
    ai: bnAi,
  },
};

if (!i18n.isInitialized) {
  i18n.use(initReactI18next).init({
    resources,
    ns: [...MOBILE_I18N_NAMESPACES],
    defaultNS: 'common',
    fallbackNS: [...MOBILE_I18N_NAMESPACES],
    lng: DEFAULT_LANGUAGE,
    fallbackLng: DEFAULT_LANGUAGE,
    supportedLngs: [...SUPPORTED_LANGUAGES],
    // Keep both separators disabled because mobile keys use natural sentences containing ':' and '.'.
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    react: { useSuspense: false },
  });
}

I18nManager.allowRTL(true);

export function getAppLocale(): string {
  const lang = normalizeLanguage(i18n.language);
  return LANGUAGE_META[lang].locale;
}

export function formatAppNumber(value: number): string {
  return new Intl.NumberFormat(getAppLocale()).format(value);
}

export function useMobileTranslation<
  Ns extends MobileI18nNamespace | readonly MobileI18nNamespace[] = 'common',
>(ns?: Ns) {
  return useTranslation(ns);
}

export async function initializeAppLanguage(): Promise<AppLanguage> {
  const saved = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY).catch(() => null);
  const detected = normalizeLanguage(getLocales()[0]?.languageTag);
  const language: AppLanguage = saved === 'bn' || saved === 'en' ? saved : detected;
  await i18n.changeLanguage(language);
  return language;
}

export async function applySchoolDefaultLanguage(language?: AppLanguage): Promise<void> {
  if (language !== 'en' && language !== 'bn') return;
  const saved = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY).catch(() => null);
  if (saved === 'bn' || saved === 'en') return;
  if (i18n.language !== language) {
    await i18n.changeLanguage(language);
  }
}

export async function changeAppLanguage(language: AppLanguage): Promise<void> {
  const next = normalizeLanguage(language);
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, next);
  await i18n.changeLanguage(next);
}

export default i18n;
