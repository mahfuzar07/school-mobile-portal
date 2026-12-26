import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { KeyboardAwareScrollView, KeyboardAwareView } from '@/components/ui/keyboard';
import { Text } from '@/components/ui/AppText';
import { KeyRound, Mail, Smartphone } from 'lucide-react-native';
import { AuthBackButton } from './AuthBackButton';
import { Input } from '@/components/ui/input';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { AuthRole } from '@/types/auth';

export default function ForgotPasswordScreen({ role, onBack }: { role: AuthRole; onBack: () => void }) {
  const { t } = useTranslation();
  const { forgotPassword, resetPassword, forgotEmployeePassword, resetEmployeePassword } = useAuthStore();
  const showToast = useLayoutStore((state) => state.showToast);
  const [identifier, setIdentifier] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isTeacher = role === 'TEACHER' || role === 'ADMIN';

  async function handleContinue() {
    setError(null);
    if (!identifier.trim()) {
      setError(t(isTeacher ? 'Enter your official school email.' : 'Enter the mobile number registered with your school.'));
      return;
    }
    if (!otpSent) {
      setPending(true);
      try {
        if (isTeacher) await forgotEmployeePassword(identifier.trim());
        else await forgotPassword(identifier.trim());
        setOtpSent(true);
        showToast({ message: t('If the account matches, a reset code has been sent.'), type: 'info' });
      } catch (err) {
        setError(err instanceof Error ? t(err.message) : t('Unable to request a reset code.'));
      } finally {
        setPending(false);
      }
      return;
    }
    if (code.trim().length !== 6) {
      setError(t('Enter the 6-digit code sent to your registered contact.'));
      return;
    }
    if (newPassword.length < 8) {
      setError(t('Password must be at least 8 characters and include upper/lowercase letters and a number.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('The new passwords do not match.'));
      return;
    }
    setPending(true);
    try {
      if (isTeacher) await resetEmployeePassword(identifier.trim(), code.trim(), newPassword);
      else await resetPassword(identifier.trim(), code.trim(), newPassword);
      showToast({ message: t('Password reset. Sign in with your new password.'), type: 'success' });
      onBack();
    } catch (err) {
      setError(err instanceof Error ? t(err.message) : t('Unable to reset password.'));
    } finally {
      setPending(false);
    }
  }

  return (
    <KeyboardAwareView className="flex-1 bg-canvas dark:bg-navy-dark">
      <KeyboardAwareScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 20 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <View className="mb-5 self-start"><AuthBackButton onPress={onBack} /></View>
        <View className="items-center">
          <View className="h-[62px] w-[62px] items-center justify-center rounded-[22px] bg-primary-soft dark:bg-white/10">
            {isTeacher ? <Mail size={27} color={PORTAL_COLORS.primary} /> : <Smartphone size={27} color={PORTAL_COLORS.primary} />}
          </View>
          <Text className="mt-5 text-[25px] font-bold tracking-tight text-navy dark:text-slate-100">{t("Reset your password")}</Text>
          <Text className="mt-1 max-w-[300px] text-center text-sm leading-5 text-navy-muted dark:text-slate-400">{t('We’ll send a one-time code to your school-registered {{contactType}}.', { contactType: t(isTeacher ? 'contact' : 'mobile') })}</Text>
        </View>

        <View className="mt-7 gap-4 rounded-3xl border border-canvas-border bg-white p-5 dark:border-white/10 dark:bg-navy-card">
          <View className="gap-1.5">
            <Text className="text-xs font-semibold text-navy dark:text-slate-200">{t(isTeacher ? 'Official school email' : 'Registered mobile number')}</Text>
            <Input className="h-12 rounded-2xl border-canvas-border px-4 text-sm dark:border-white/10" placeholder={isTeacher ? 'name@school.edu' : '01XXXXXXXXX'} keyboardType={isTeacher ? 'email-address' : 'phone-pad'} autoCapitalize="none" autoCorrect={false} editable={!otpSent} value={identifier} onChangeText={setIdentifier} />
          </View>

          {otpSent ? (
            <>
              <View className="gap-1.5">
                <Text className="text-xs font-semibold text-navy dark:text-slate-200">{t("6-digit reset code")}</Text>
                <Input className="h-12 rounded-2xl border-canvas-border text-center text-base font-bold tracking-[0.3em] dark:border-white/10" placeholder="000000" keyboardType="number-pad" maxLength={6} value={code} onChangeText={setCode} />
              </View>
              <View className="gap-1.5">
                <Text className="text-xs font-semibold text-navy dark:text-slate-200">{t("New password")}</Text>
                <Input className="h-12 rounded-2xl border-canvas-border px-4 text-sm dark:border-white/10" placeholder={t('8+ characters, include a number')} secureTextEntry autoCapitalize="none" value={newPassword} onChangeText={setNewPassword} />
              </View>
              <View className="gap-1.5">
                <Text className="text-xs font-semibold text-navy dark:text-slate-200">{t("Confirm new password")}</Text>
                <Input className="h-12 rounded-2xl border-canvas-border px-4 text-sm dark:border-white/10" placeholder={t('Enter the new password again')} secureTextEntry autoCapitalize="none" value={confirmPassword} onChangeText={setConfirmPassword} />
              </View>
            </>
          ) : null}

          {error ? <View className="rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 py-2.5"><Text className="text-xs font-medium text-rose-600 dark:text-rose-400">{error}</Text></View> : null}
          <Pressable disabled={pending} onPress={() => void handleContinue()} className="mt-1 min-h-12 flex-row items-center justify-center gap-2 rounded-2xl bg-primary active:bg-primary-dark">
            {pending ? <ActivityIndicator color="#ffffff" /> : <><KeyRound size={16} color="#ffffff" /><Text className="text-sm font-semibold text-white">{t(otpSent ? 'Reset password' : 'Send reset code')}</Text></>}
          </Pressable>
        </View>
      </KeyboardAwareScrollView>
    </KeyboardAwareView>
  );
}
