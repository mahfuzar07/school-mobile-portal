export const SUPPORTED_LANGUAGES = ['en', 'bn'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export const DEFAULT_LANGUAGE: AppLanguage = 'en';

export const LANGUAGE_META: Record<
  AppLanguage,
  {
    code: AppLanguage;
    locale: string;
    nativeLabel: string;
    englishLabel: string;
    shortLabel: string;
  }
> = {
  en: {
    code: 'en',
    locale: 'en-BD',
    nativeLabel: 'English',
    englishLabel: 'English',
    shortLabel: 'EN',
  },
  bn: {
    code: 'bn',
    locale: 'bn-BD',
    nativeLabel: 'বাংলা',
    englishLabel: 'Bengali',
    shortLabel: 'বাং',
  },
};

export const MOBILE_I18N_NAMESPACES = [
  'common',
  'navigation',
  'auth',
  'home',
  'academic',
  'attendance',
  'results',
  'homework',
  'quizzes',
  'fees',
  'messages',
  'notices',
  'leaves',
  'campus',
  'profile',
  'teacher',
  'admin',
  'ai',
] as const;

export type MobileI18nNamespace = (typeof MOBILE_I18N_NAMESPACES)[number];

export function normalizeLanguage(value: unknown): AppLanguage {
  if (typeof value !== 'string') return DEFAULT_LANGUAGE;
  const lowered = value.trim().toLowerCase();
  if (lowered === 'bn' || lowered.startsWith('bn-') || lowered.startsWith('bn_')) {
    return 'bn';
  }
  return DEFAULT_LANGUAGE;
}

export function isSupportedLanguage(value: unknown): value is AppLanguage {
  return value === 'en' || value === 'bn';
}
