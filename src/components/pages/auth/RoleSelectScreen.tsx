import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { GraduationCap, Users, UserRound, ArrowRight, Building2, ShieldCheck } from 'lucide-react-native';
import { AuthBackButton } from './AuthBackButton';
import { getSchoolInitials } from '@/lib/tenant-helpers';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { AuthRole } from '@/types/auth';

const roles: Array<{ key: AuthRole; title: string; description: string; Icon: typeof GraduationCap }> = [
  { key: 'STUDENT', title: 'Student', description: 'Your learning, results and school day.', Icon: GraduationCap },
  { key: 'PARENT', title: 'Parent', description: 'Stay close to your child’s progress.', Icon: Users },
  { key: 'TEACHER', title: 'Teacher', description: 'Your classes, schedule and school work.', Icon: UserRound },
  { key: 'ADMIN', title: 'Principal / Admin', description: 'School overview, approvals & broadcasts.', Icon: ShieldCheck },
];

export default function RoleSelectScreen({
  onBack,
  onContinue,
  onChangeSchool,
  onFindSchool,
}: {
  onBack: () => void;
  onContinue: (role: AuthRole) => void;
  onChangeSchool?: () => void;
  onFindSchool?: () => void;
}) {
  const { t } = useTranslation();
  const tenant = useTenantStore((s) => s.tenant);
  const [selected, setSelected] = useState<AuthRole | null>(null);

  return (
    <View className="flex-1 bg-canvas px-5 pb-6 pt-12 dark:bg-navy-dark">
      <AuthBackButton onPress={onBack} />
      <ScrollView className="mt-5 flex-1" contentContainerStyle={{ flexGrow: 1, paddingBottom: 10 }} showsVerticalScrollIndicator={false}>
        {tenant ? (
          <View className="mb-4 flex-row items-center gap-2.5 rounded-2xl border border-canvas-border bg-white px-3 py-2.5 dark:border-white/10 dark:bg-navy-card">
            {tenant.branding?.logoUrl ? (
              <Image
                source={{ uri: tenant.branding.logoUrl }}
                className="h-9 w-9 rounded-xl bg-primary-soft"
                resizeMode="cover"
              />
            ) : (
              <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
                <Text className="text-xs font-bold text-primary">{getSchoolInitials(tenant.name)}</Text>
              </View>
            )}
            <View className="flex-1">
              <Text numberOfLines={1} className="text-xs font-bold text-navy dark:text-slate-100">{tenant.name}</Text>
              <View className="flex-row items-center gap-1">
                <Building2 size={10} color={PORTAL_COLORS.navyMuted} />
                <Text className="text-[11px] text-navy-muted dark:text-slate-400">{tenant.code}</Text>
              </View>
            </View>
            {onChangeSchool ? (
              <Pressable onPress={onChangeSchool} className="px-2 py-1">
                <Text className="text-xs font-semibold text-primary">{t('Change')}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : onFindSchool ? (
          <Pressable
            onPress={onFindSchool}
            accessibilityRole="button"
            className="mb-4 flex-row items-center gap-2.5 rounded-2xl border border-dashed border-canvas-border bg-white px-3 py-3 active:opacity-80 dark:border-white/10 dark:bg-navy-card"
          >
            <View className="h-9 w-9 items-center justify-center rounded-xl bg-primary-soft dark:bg-white/10">
              <Building2 size={17} color={PORTAL_COLORS.primary} />
            </View>
            <View className="flex-1">
              <Text className="text-xs font-bold text-navy dark:text-slate-100">
                {t('Find or select your school')}
              </Text>
              <Text className="mt-0.5 text-[11px] leading-4 text-navy-muted dark:text-slate-400">
                {t('Optional — you can sign in directly and we will find your school.')}
              </Text>
            </View>
            <ArrowRight size={15} color={PORTAL_COLORS.navyMuted} />
          </Pressable>
        ) : null}

        <View className="mt-2 items-center">
          <View className="mb-3 items-center justify-center">
            <BrandLogo size={80} />
          </View>
          <Text className="text-center text-[25px] font-bold tracking-tight text-navy dark:text-slate-100">{t("Tell us about yourself")}</Text>
          <Text className="mt-2 max-w-[300px] text-center text-sm leading-5 text-navy-muted dark:text-slate-400">
            {tenant
              ? t('Choose your role to sign in to {{school}}.', { school: tenant.name })
              : t('Choose how you use Projuktik School to continue to your school sign-in.')}
          </Text>
        </View>

        <View className="mt-7 flex-row flex-wrap justify-between gap-y-3">
          {roles.map(({ key, title, description, Icon }) => {
            const active = selected === key;
            return (
              <Pressable
                key={key}
                accessibilityRole="radio"
                accessibilityState={{ selected: active }}
                onPress={() => setSelected(key)}
                className={`min-h-[150px] w-[48.2%] rounded-3xl border p-4 ${active ? 'border-primary bg-primary-soft dark:bg-navy-card' : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-card'}`}
              >
                <View className={`h-12 w-12 items-center justify-center rounded-2xl ${active ? 'bg-primary' : 'bg-primary-soft dark:bg-white/10'}`}><Icon size={23} color={active ? '#ffffff' : PORTAL_COLORS.primary} /></View>
                <Text className="mt-3 text-base font-bold text-navy dark:text-slate-100">{t(title)}</Text>
                <Text className="mt-1 text-xs leading-4 text-navy-muted dark:text-slate-400">{t(description)}</Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <Pressable
        accessibilityRole="button"
        disabled={!selected}
        onPress={() => selected && onContinue(selected)}
        className={`mt-3 min-h-14 flex-row items-center justify-center gap-2 rounded-2xl ${selected ? 'bg-primary active:bg-primary-dark' : 'bg-muted'}`}
      >
        <Text className={`text-sm font-semibold ${selected ? 'text-white' : 'text-muted-foreground'}`}>{t("Continue")}</Text>
        <ArrowRight size={17} color={selected ? '#ffffff' : PORTAL_COLORS.navyMuted} />
      </Pressable>
    </View>
  );
}
