import { useTranslation } from 'react-i18next';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { GraduationCap, ShieldCheck } from 'lucide-react-native';
import { OnboardingIllustration } from './OnboardingIllustration';
import { PORTAL_COLORS } from '@/theme/tokens';

export default function WelcomeScreen({ onContinue }: { onContinue: () => void }) {
  const { t } = useTranslation();
  return (
    <View className="flex-1 bg-canvas px-6 pb-5 pt-12 dark:bg-navy-dark">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} showsVerticalScrollIndicator={false}>
        <View className="flex-1 justify-between">
          <View className="flex-row items-center gap-2.5">
            <View className="h-10 w-10 items-center justify-center rounded-2xl bg-primary"><GraduationCap size={22} color="#ffffff" /></View>
            <View>
              <Text className="text-base font-bold tracking-tight text-navy dark:text-slate-100">{t("Projuktik School")}</Text>
              <Text className="text-[10px] font-medium uppercase tracking-[0.15em] text-navy-muted dark:text-slate-400">{t("School portal")}</Text>
            </View>
            <View className="ml-auto flex-row items-center gap-1 rounded-full border border-canvas-border bg-white px-3 py-2 dark:border-white/10 dark:bg-navy-card">
              <ShieldCheck size={13} color={PORTAL_COLORS.primary} />
              <Text className="text-[10px] font-semibold text-navy-muted dark:text-slate-300">{t("Secure access")}</Text>
            </View>
          </View>

          <View className="my-4 h-[270px] w-full items-center justify-center">
            <OnboardingIllustration />
          </View>

          <View className="items-center pb-5">
            <View className="mb-5 flex-row items-center gap-1.5">
              <View className="h-1.5 w-5 rounded-full bg-primary" />
              <View className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
              <View className="h-1.5 w-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
            </View>
            <Text className="text-center text-[27px] font-bold leading-8 tracking-tight text-navy dark:text-slate-100">{t("School life, organized.")}</Text>
            <Text className="mt-2 max-w-[300px] text-center text-sm leading-6 text-navy-muted dark:text-slate-400">{t("Stay connected with your school, follow learning progress, and keep important updates close.")}</Text>
            <Pressable onPress={onContinue} className="mt-7 min-h-14 w-full items-center justify-center rounded-2xl bg-primary shadow-sm active:bg-primary-dark">
              <Text className="text-sm font-semibold text-white">{t("Get started")}</Text>
            </Pressable>
            <Text className="mt-3 text-center text-[11px] text-navy-muted dark:text-slate-500">{t("Your school provides your sign-in credentials.")}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
