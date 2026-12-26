import { Platform, type ViewStyle } from 'react-native';

export type ModuleAccentKey =
  | 'amber'
  | 'indigo'
  | 'orange'
  | 'emerald'
  | 'violet'
  | 'sky'
  | 'cyan'
  | 'rose'
  | 'teal'
  | 'slate';

export interface ModuleAccentStyle {
  iconBg: string;
  iconColor: string;
  badgeBg: string;
  badgeText: string;
  railColor: string;
}

export const MODULE_ACCENTS: Record<ModuleAccentKey, ModuleAccentStyle> = {
  amber: {
    iconBg: 'bg-amber-500/14 dark:bg-amber-500/20',
    iconColor: '#b45309',
    badgeBg: 'bg-amber-500/14',
    badgeText: 'text-amber-700 dark:text-amber-300',
    railColor: '#f59e0b',
  },
  indigo: {
    iconBg: 'bg-indigo-500/12 dark:bg-indigo-500/20',
    iconColor: '#6366f1',
    badgeBg: 'bg-indigo-500/12',
    badgeText: 'text-indigo-700 dark:text-indigo-300',
    railColor: '#6366f1',
  },
  orange: {
    iconBg: 'bg-orange-500/12 dark:bg-orange-500/20',
    iconColor: '#c2410c',
    badgeBg: 'bg-orange-500/12',
    badgeText: 'text-orange-700 dark:text-orange-300',
    railColor: '#fe8f28',
  },
  emerald: {
    iconBg: 'bg-emerald-500/12 dark:bg-emerald-500/20',
    iconColor: '#10b981',
    badgeBg: 'bg-emerald-500/12',
    badgeText: 'text-emerald-700 dark:text-emerald-300',
    railColor: '#10b981',
  },
  violet: {
    iconBg: 'bg-violet-500/12 dark:bg-violet-500/20',
    iconColor: '#8b5cf6',
    badgeBg: 'bg-violet-500/12',
    badgeText: 'text-violet-700 dark:text-violet-300',
    railColor: '#8b5cf6',
  },
  sky: {
    iconBg: 'bg-sky-500/12 dark:bg-sky-500/20',
    iconColor: '#0369a1',
    badgeBg: 'bg-sky-500/12',
    badgeText: 'text-sky-700 dark:text-sky-300',
    railColor: '#0ea5e9',
  },
  cyan: {
    iconBg: 'bg-cyan-500/12 dark:bg-cyan-500/20',
    iconColor: '#0e7490',
    badgeBg: 'bg-cyan-500/12',
    badgeText: 'text-cyan-700 dark:text-cyan-300',
    railColor: '#06b6d4',
  },
  rose: {
    iconBg: 'bg-rose-500/12 dark:bg-rose-500/20',
    iconColor: '#f43f5e',
    badgeBg: 'bg-rose-500/12',
    badgeText: 'text-rose-700 dark:text-rose-300',
    railColor: '#f43f5e',
  },
  teal: {
    iconBg: 'bg-teal-500/12 dark:bg-teal-500/20',
    iconColor: '#0f766e',
    badgeBg: 'bg-teal-500/12',
    badgeText: 'text-teal-700 dark:text-teal-300',
    railColor: '#14b8a6',
  },
  slate: {
    iconBg: 'bg-slate-500/12 dark:bg-slate-500/20',
    iconColor: '#64748b',
    badgeBg: 'bg-slate-500/12',
    badgeText: 'text-slate-700 dark:text-slate-300',
    railColor: '#64748b',
  },
};

export const CARD_SHADOW: {
  subtle: ViewStyle;
  light: ViewStyle;
  hero: ViewStyle;
  darkSubtle: ViewStyle;
} = {
  subtle:
    Platform.OS === 'ios'
      ? {
          shadowColor: '#0f172a',
          shadowOpacity: 0.04,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 3 },
        }
      : { elevation: 0 },
  light:
    Platform.OS === 'ios'
      ? {
          shadowColor: '#0f172a',
          shadowOpacity: 0.06,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 5 },
        }
      : { elevation: 0 },
  hero:
    Platform.OS === 'ios'
      ? {
          shadowColor: '#0f172a',
          shadowOpacity: 0.18,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
        }
      : { elevation: 0 },
  darkSubtle:
    Platform.OS === 'ios'
      ? {
          shadowColor: '#000000',
          shadowOpacity: 0.2,
          shadowRadius: 10,
          shadowOffset: { width: 0, height: 3 },
        }
      : { elevation: 0 },
};
