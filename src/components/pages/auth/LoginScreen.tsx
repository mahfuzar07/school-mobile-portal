import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  View,
} from 'react-native';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { Text } from '@/components/ui/AppText';
import { BrandLogo } from '@/components/ui/BrandLogo';
import {
  ArrowRight,
  Building2,
  Eye,
  EyeOff,
  GraduationCap,
  Search,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react-native';
import { AuthBackButton } from './AuthBackButton';
import { Input } from '@/components/ui/input';
import { SchoolSelectionRequiredError } from '@/lib/school-selection';
import { getSchoolInitials } from '@/lib/tenant-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { AuthRole } from '@/types/auth';
import type { ResolvedTenantWorkspace } from '@/types/saas';

const roleContent: Record<AuthRole, { label: string; credential: string; placeholder: string; description: string; Icon: typeof GraduationCap }> = {
  STUDENT: { label: 'Student', credential: 'Student ID', placeholder: 'Enter your school-issued Student ID', description: 'Use the Student ID and password provided by your school.', Icon: GraduationCap },
  PARENT: { label: 'Parent', credential: 'Mobile number', placeholder: '01XXXXXXXXX', description: 'Use the mobile number registered with your school.', Icon: Users },
  TEACHER: { label: 'Teacher', credential: 'Official email', placeholder: 'name@school.edu', description: 'Use your official school email and staff password.', Icon: UserRound },
  ADMIN: { label: 'Principal / Admin', credential: 'Official email', placeholder: 'principal@school.edu', description: 'Use your school owner or admin email and password.', Icon: ShieldCheck },
};

function MiniSchoolAvatar({ school }: { school: ResolvedTenantWorkspace }) {
  if (school.branding?.logoUrl) {
    return (
      <Image
        source={{ uri: school.branding.logoUrl }}
        className="h-11 w-11 rounded-xl bg-primary-soft"
        resizeMode="cover"
        accessibilityLabel={school.name}
      />
    );
  }
  return (
    <View className="h-11 w-11 items-center justify-center rounded-xl bg-primary">
      <Text className="text-sm font-bold text-white">{getSchoolInitials(school.name)}</Text>
    </View>
  );
}

export default function LoginScreen({
  role,
  onBack,
  onForgot,
  onChangeSchool,
}: {
  role: AuthRole;
  onBack: () => void;
  onForgot: () => void;
  onChangeSchool?: () => void;
}) {
  const { t } = useTranslation();
  const { signIn, signInTeacher } = useAuthStore();
  const tenant = useTenantStore((s) => s.tenant);
  const setTenant = useTenantStore((s) => s.setTenant);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingSchools, setPendingSchools] = useState<ResolvedTenantWorkspace[] | null>(null);
  const content = roleContent[role];

  async function performSignIn(selectedTenantSlug?: string) {
    setPending(true);
    try {
      if (role === 'TEACHER' || role === 'ADMIN') {
        await signInTeacher(identifier.trim(), password, selectedTenantSlug, role);
      } else {
        await signIn(identifier.trim(), password, role, selectedTenantSlug);
      }
      setPendingSchools(null);
    } catch (err) {
      if (err instanceof SchoolSelectionRequiredError) {
        setError(null);
        setPendingSchools(err.schools);
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to sign in. Check your credentials and try again.',
        );
      }
    } finally {
      setPending(false);
    }
  }

  async function handleSignIn() {
    if (!identifier.trim() || !password) {
      setError(t('Enter your {{credential}} and password.', { credential: t(content.credential).toLowerCase() }));
      return;
    }
    setError(null);
    await performSignIn();
  }

  async function handleChooseSchool(school: ResolvedTenantWorkspace) {
    setError(null);
    setPending(true);
    try {
      await setTenant(school);
    } catch {
      setError(t('Could not select this school. Please try again.'));
      setPending(false);
      return;
    }
    setPendingSchools(null);
    await performSignIn(school.slug);
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <KeyboardAwareScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View className="mb-5 self-start"><AuthBackButton onPress={onBack} /></View>
        <View className="items-center">
          {!pendingSchools && tenant?.branding?.logoUrl ? (
            <Image
              source={{ uri: tenant.branding.logoUrl }}
              className="h-[62px] w-[62px] rounded-[22px] bg-primary-soft"
              resizeMode="cover"
              accessibilityLabel={tenant.name}
            />
          ) : !pendingSchools && tenant ? (
            <View className="h-[62px] w-[62px] items-center justify-center rounded-[22px] bg-primary shadow-sm">
              <Text className="text-xl font-bold text-white">{getSchoolInitials(tenant.name)}</Text>
            </View>
          ) : (
            <BrandLogo size={84} />
          )}
          <Text className="mt-5 text-center text-[25px] font-bold tracking-tight text-navy dark:text-slate-100">
            {pendingSchools ? t('Choose your school') : (tenant?.name ?? t('Welcome back'))}
          </Text>
          <Text className="mt-1 text-center text-sm text-navy-muted dark:text-slate-400">
            {pendingSchools
              ? t('Your password was verified for more than one school. Select the school you want to open.')
              : t('Sign in to your {{role}} account.', { role: t(content.label).toLowerCase() })}
          </Text>
        </View>

        {pendingSchools ? (
          <View className="mt-7 rounded-3xl border border-canvas-border bg-white p-5 dark:border-white/10 dark:bg-navy-card">
            <View className="gap-2.5">
              {pendingSchools.map((school) => (
                <Pressable
                  key={school.id}
                  accessibilityRole="button"
                  disabled={pending}
                  onPress={() => void handleChooseSchool(school)}
                  className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-canvas px-3 py-2.5 active:opacity-80 dark:border-white/10 dark:bg-navy-dark"
                >
                  <MiniSchoolAvatar school={school} />
                  <View className="flex-1">
                    <Text numberOfLines={1} className="text-sm font-bold text-navy dark:text-slate-100">
                      {school.name}
                    </Text>
                    <Text numberOfLines={1} className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                      {[school.area, school.code].filter(Boolean).join(' · ') || school.slug}
                    </Text>
                  </View>
                  {pending ? (
                    <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
                  ) : (
                    <ArrowRight size={15} color={PORTAL_COLORS.navyMuted} />
                  )}
                </Pressable>
              ))}
            </View>
            {error ? (
              <View className="mt-3 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 py-2.5">
                <Text className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</Text>
              </View>
            ) : null}
            <Pressable
              onPress={() => {
                setPendingSchools(null);
                setError(null);
              }}
              className="mt-4 self-center py-1"
            >
              <Text className="text-xs font-semibold text-primary">{t('Back to sign in')}</Text>
            </Pressable>
          </View>
        ) : (
          <View className="mt-7 rounded-3xl border border-canvas-border bg-white p-5 dark:border-white/10 dark:bg-navy-card">
            {tenant ? (
              <View className="mb-2.5 flex-row items-center gap-2 rounded-xl border border-canvas-border bg-canvas px-3 py-2 dark:border-white/10 dark:bg-navy-dark">
                <Building2 size={14} color={PORTAL_COLORS.primary} />
                <Text numberOfLines={1} className="flex-1 text-xs font-medium text-navy dark:text-slate-200">
                  {tenant.name}
                </Text>
                {onChangeSchool ? (
                  <Pressable onPress={onChangeSchool}>
                    <Text className="text-xs font-semibold text-primary">{t('Change school')}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : onChangeSchool ? (
              <Pressable
                onPress={onChangeSchool}
                className="mb-2.5 flex-row items-center gap-2 rounded-xl border border-dashed border-canvas-border bg-canvas px-3 py-2 active:opacity-80 dark:border-white/10 dark:bg-navy-dark"
              >
                <Search size={14} color={PORTAL_COLORS.primary} />
                <Text className="flex-1 text-xs font-medium text-navy-muted dark:text-slate-300">
                  {t('Find your school')}
                </Text>
                <Text className="text-xs font-semibold text-primary">{t('Select')}</Text>
              </Pressable>
            ) : null}

            <View className="mb-4 flex-row items-center gap-2 rounded-xl bg-primary-soft px-3 py-2.5 dark:bg-navy-dark">
              <content.Icon size={16} color={PORTAL_COLORS.primary} />
              <Text className="text-xs font-semibold text-navy dark:text-slate-200">{t(content.label)} {t("sign in")}</Text>
              <Pressable onPress={onBack} className="ml-auto"><Text className="text-xs font-semibold text-primary">{t("Change")}</Text></Pressable>
            </View>

            <View className="gap-4">
              <View className="gap-1.5">
                <Text className="text-xs font-semibold text-navy dark:text-slate-200">{t(content.credential)}</Text>
                <Input
                  className="h-12 rounded-2xl border-canvas-border px-4 text-sm dark:border-white/10"
                  placeholder={t(content.placeholder)}
                  keyboardType={role === 'PARENT' ? 'phone-pad' : role === 'TEACHER' ? 'email-address' : 'default'}
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={identifier}
                  onChangeText={setIdentifier}
                  returnKeyType="next"
                />
              </View>

              <View className="gap-1.5">
                <Text className="text-xs font-semibold text-navy dark:text-slate-200">{t("Password")}</Text>
                <View className="flex-row items-center rounded-2xl border border-canvas-border bg-background pr-3 dark:border-white/10 dark:bg-navy-dark">
                  <Input
                    className="h-12 flex-1 border-0 bg-transparent px-4 text-sm shadow-none dark:bg-transparent"
                    placeholder={t('Enter your password')}
                    autoCapitalize="none"
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                    onSubmitEditing={() => void handleSignIn()}
                    returnKeyType="go"
                  />
                  <Pressable onPress={() => setShowPassword((visible) => !visible)} accessibilityLabel={t(showPassword ? 'Hide password' : 'Show password')} className="h-10 w-10 items-center justify-center">
                    {showPassword ? <EyeOff size={18} color={PORTAL_COLORS.navyMuted} /> : <Eye size={18} color={PORTAL_COLORS.navyMuted} />}
                  </Pressable>
                </View>
              </View>

              <Pressable onPress={onForgot} className="self-end py-1"><Text className="text-xs font-semibold text-primary">{t("Forgot password?")}</Text></Pressable>
              {error ? <View className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 py-2.5"><Text className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</Text></View> : null}

              <Pressable onPress={() => void handleSignIn()} disabled={pending} className="min-h-12 items-center justify-center rounded-2xl bg-primary active:bg-primary-dark">
                {pending ? <ActivityIndicator color="#ffffff" /> : <Text className="text-sm font-semibold text-white">{t("Sign in")}</Text>}
              </Pressable>
            </View>
          </View>
        )}

        <Text className="mt-5 px-4 text-center text-xs leading-5 text-navy-muted dark:text-slate-400">{t(content.description)} {t("If you need access, contact your school.")}</Text>
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
