import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { I18nManager } from 'react-native';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import bn from './locales/bn.json';

export type AppLanguage = 'en' | 'bn';
const LANGUAGE_STORAGE_KEY = 'educore-app-language';

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    bn: { translation: bn },
  },
  lng: 'en',
  fallbackLng: 'en',
  keySeparator: false,
  interpolation: { escapeValue: false },
  react: { useSuspense: false },
});

I18nManager.allowRTL(true);

export function getAppLocale(): string {
  return i18n.language === 'bn' ? 'bn-BD' : 'en-BD';
}

export function formatAppNumber(value: number): string {
  return new Intl.NumberFormat(getAppLocale()).format(value);
}

export async function initializeAppLanguage(): Promise<AppLanguage> {
  const saved = await AsyncStorage.getItem(LANGUAGE_STORAGE_KEY).catch(() => null);
  const detected = getLocales()[0]?.languageTag?.toLowerCase().startsWith('bn')
    ? 'bn'
    : 'en';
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
  await AsyncStorage.setItem(LANGUAGE_STORAGE_KEY, language);
  await i18n.changeLanguage(language);
}

export default i18n;
