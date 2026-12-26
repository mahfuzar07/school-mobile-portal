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
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Globe,
  Search,
} from 'lucide-react-native';
import { AuthBackButton } from './AuthBackButton';
import { Input } from '@/components/ui/input';
import { useTenantSearch } from '@/hooks/use-tenant-search';
import {
  getSchoolInitials,
  parseSchoolLookupInput,
} from '@/lib/tenant-helpers';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { ResolvedTenantWorkspace } from '@/types/saas';

function SchoolAvatar({
  school,
  size = 'md',
}: {
  school: ResolvedTenantWorkspace;
  size?: 'sm' | 'md';
}) {
  const dimension = size === 'sm' ? 'h-11 w-11 rounded-xl' : 'h-14 w-14 rounded-2xl';
  if (school.branding?.logoUrl) {
    return (
      <Image
        source={{ uri: school.branding.logoUrl }}
        className={`${dimension} bg-primary-soft`}
        resizeMode="cover"
        accessibilityLabel={school.name}
      />
    );
  }
  return (
    <View className={`${dimension} items-center justify-center bg-primary`}>
      <Text className="text-sm font-bold text-white">
        {getSchoolInitials(school.name)}
      </Text>
    </View>
  );
}

export default function SchoolSelectScreen({
  onBack,
  onContinue,
}: {
  onBack: () => void;
  onContinue: (tenant: ResolvedTenantWorkspace) => void;
}) {
  const { t } = useTranslation();
  const { tenant, resolving, error, resolveSchool, setTenant, clearError } =
    useTenantStore();
  const [schoolInput, setSchoolInput] = useState('');
  const { results, searching, error: searchError } = useTenantSearch(schoolInput);
  const [localError, setLocalError] = useState<string | null>(null);
  const [connectingSlug, setConnectingSlug] = useState<string | null>(null);

  const trimmedInput = schoolInput.trim();
  const parsedInput = parseSchoolLookupInput(trimmedInput);
  const canDirectLookup =
    Boolean(parsedInput) &&
    (parsedInput?.kind !== 'slug' || !/\s/.test(trimmedInput));
  const displayError = localError ?? error ?? searchError;
  const showResults = trimmedInput.length >= 2;

  async function selectSchool(school: ResolvedTenantWorkspace) {
    setLocalError(null);
    setConnectingSlug(school.slug);
    try {
      await setTenant(school);
      onContinue(school);
    } catch {
      setLocalError(t('Could not select this school. Please try again.'));
    } finally {
      setConnectingSlug(null);
    }
  }

  async function handleDirectLookup() {
    if (!trimmedInput) return;
    setLocalError(null);
    try {
      const resolved = await resolveSchool(trimmedInput);
      onContinue(resolved);
    } catch {
      // Error message is stored in `useTenantStore` and rendered inline below.
    }
  }

  function handleSubmit() {
    if (canDirectLookup) {
      void handleDirectLookup();
    } else if (results[0]) {
      void selectSchool(results[0]);
    }
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <KeyboardAwareScrollView
        contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 48, paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="mb-5 self-start">
          <AuthBackButton onPress={onBack} />
        </View>

        <View className="items-center">
          <View className="mb-3 h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft dark:bg-white/10">
            <Building2 size={24} color={PORTAL_COLORS.primary} />
          </View>
          <Text className="text-center text-[25px] font-bold tracking-tight text-navy dark:text-slate-100">
            {t('Find your school')}
          </Text>
          <Text className="mt-2 max-w-[300px] text-center text-sm leading-5 text-navy-muted dark:text-slate-400">
            {t('Search by school name or area, or connect with your school code or domain.')}
          </Text>
        </View>

        <View className="mt-7 gap-3 rounded-3xl border border-canvas-border bg-white p-5 dark:border-white/10 dark:bg-navy-card">
          <View className="gap-1.5">
            <Text className="text-xs font-semibold text-navy dark:text-slate-200">
              {t('School name, area, code, or domain')}
            </Text>
            <Input
              className="h-12 rounded-2xl border-canvas-border px-4 text-sm dark:border-white/10"
              placeholder={t('e.g. Greenfield High or Dhaka')}
              autoCapitalize="none"
              autoCorrect={false}
              value={schoolInput}
              onChangeText={(value) => {
                setSchoolInput(value);
                setLocalError(null);
                if (error) clearError();
              }}
              onSubmitEditing={handleSubmit}
              returnKeyType="search"
            />
          </View>

          {displayError ? (
            <View className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 py-2.5">
              <Text className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {t(displayError)}
              </Text>
            </View>
          ) : null}

          {canDirectLookup && trimmedInput.length > 0 ? (
            <Pressable
              accessibilityRole="button"
              disabled={resolving}
              onPress={() => void handleDirectLookup()}
              className="min-h-11 flex-row items-center justify-center gap-2 rounded-2xl bg-primary-soft active:opacity-80 dark:bg-white/10"
            >
              {resolving ? (
                <ActivityIndicator color={PORTAL_COLORS.primary} />
              ) : (
                <>
                  <Search size={15} color={PORTAL_COLORS.primary} />
                  <Text className="text-xs font-semibold text-primary">
                    {t('Connect by code or domain')}
                  </Text>
                </>
              )}
            </Pressable>
          ) : null}

          {showResults ? (
            <View className="gap-2">
              {searching ? (
                <View className="flex-row items-center justify-center gap-2 py-3">
                  <ActivityIndicator color={PORTAL_COLORS.primary} />
                  <Text className="text-xs text-navy-muted dark:text-slate-400">
                    {t('Searching schools...')}
                  </Text>
                </View>
              ) : results.length > 0 ? (
                results.map((school) => {
                  const connecting = connectingSlug === school.slug;
                  return (
                    <Pressable
                      key={school.id}
                      accessibilityRole="button"
                      disabled={connectingSlug !== null}
                      onPress={() => void selectSchool(school)}
                      className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-canvas px-3 py-2.5 active:opacity-80 dark:border-white/10 dark:bg-navy-dark"
                    >
                      <SchoolAvatar school={school} size="sm" />
                      <View className="flex-1">
                        <Text numberOfLines={1} className="text-sm font-bold text-navy dark:text-slate-100">
                          {school.name}
                        </Text>
                        <Text numberOfLines={1} className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                          {[school.area, school.code].filter(Boolean).join(' · ') || school.slug}
                        </Text>
                      </View>
                      {connecting ? (
                        <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
                      ) : (
                        <ArrowRight size={15} color={PORTAL_COLORS.navyMuted} />
                      )}
                    </Pressable>
                  );
                })
              ) : !displayError ? (
                <Text className="py-2 text-center text-xs text-navy-muted dark:text-slate-400">
                  {t('No schools found. Try a different school name or area.')}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>

        {tenant ? (
          <View className="mt-5 rounded-3xl border border-emerald-500/30 bg-white p-5 dark:border-emerald-400/25 dark:bg-navy-card">
            <View className="flex-row items-center gap-3">
              <SchoolAvatar school={tenant} />
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <CheckCircle2 size={14} color="#10b981" />
                  <Text className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
                    {t('Verified school workspace')}
                  </Text>
                </View>
                <Text numberOfLines={2} className="mt-0.5 text-base font-bold text-navy dark:text-slate-100">
                  {tenant.name}
                </Text>
                {tenant.area || tenant.branding?.motto ? (
                  <Text numberOfLines={1} className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                    {tenant.area ?? tenant.branding?.motto}
                  </Text>
                ) : null}
              </View>
            </View>

            <View className="mt-4 flex-row flex-wrap gap-2">
              <View className="rounded-full bg-primary-soft px-3 py-1 dark:bg-white/10">
                <Text className="text-[11px] font-semibold text-primary">
                  {tenant.code}
                </Text>
              </View>
              {tenant.primaryDomain ? (
                <View className="flex-row items-center gap-1 rounded-full bg-canvas px-3 py-1 dark:bg-navy-dark">
                  <Globe size={11} color={PORTAL_COLORS.navyMuted} />
                  <Text className="text-[11px] font-medium text-navy-muted dark:text-slate-300">
                    {tenant.primaryDomain}
                  </Text>
                </View>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              onPress={() => onContinue(tenant)}
              className="mt-5 min-h-14 flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:bg-primary-dark"
            >
              <Text className="text-sm font-semibold text-white">
                {t('Continue to sign in')}
              </Text>
              <ArrowRight size={17} color="#ffffff" />
            </Pressable>
          </View>
        ) : null}

        <Text className="mt-auto px-4 pt-6 text-center text-[11px] leading-5 text-navy-muted dark:text-slate-500">
          {t('You can also sign in directly from the previous screen — your school will be matched from your credentials.')}
        </Text>
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
