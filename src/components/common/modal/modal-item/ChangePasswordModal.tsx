import { useTranslation } from 'react-i18next';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from '@/components/ui/keyboard';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { X } from 'lucide-react-native';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';

export default function ChangePasswordModal() {
  const { t } = useTranslation();
  const changePassword = useAuthStore((s) => s.changePassword);
  const signOut = useAuthStore((s) => s.signOut);
  const { closeModal, showToast } = useLayoutStore();
  const { height: windowHeight } = useWindowDimensions();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave() {
    setError(null);
    if (!currentPassword || !newPassword) {
      setError(t('Please enter your current and new password.'));
      return;
    }
    if (newPassword.length < 8) {
      setError(t('New password must be at least 8 characters.'));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t('New passwords do not match.'));
      return;
    }
    setPending(true);
    try {
      await changePassword(currentPassword, newPassword);
      await signOut();
      showToast({ message: t('Password updated successfully.'), type: 'success' });
      closeModal();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('Unable to change password'));
    } finally {
      setPending(false);
    }
  }

  return (
    <View className="w-full max-w-md rounded-2xl border border-canvas-border bg-white p-5 dark:border-white/10 dark:bg-navy-card">
      <View className="mb-4 flex-row items-center justify-between">
        <Text className="text-base font-bold text-navy dark:text-slate-100">
          {t("Change Password")}</Text>
        <Pressable
          onPress={closeModal}
          className="h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10"
        >
          <X size={16} color="#64748b" />
        </Pressable>
      </View>

      <KeyboardAwareScrollView
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: Math.max(220, windowHeight * 0.5) }}
        contentContainerStyle={{ gap: 12 }}
      >
        <TextInput
          className="rounded-xl border border-canvas-border bg-canvas px-4 py-3 text-sm text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
          placeholder={t('Current password')}
          placeholderTextColor="#64748b"
          secureTextEntry
          value={currentPassword}
          onChangeText={setCurrentPassword}
        />
        <TextInput
          className="rounded-xl border border-canvas-border bg-canvas px-4 py-3 text-sm text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
          placeholder={t('New password (min 8 chars)')}
          placeholderTextColor="#64748b"
          secureTextEntry
          value={newPassword}
          onChangeText={setNewPassword}
        />
        <TextInput
          className="rounded-xl border border-canvas-border bg-canvas px-4 py-3 text-sm text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
          placeholder={t('Confirm new password')}
          placeholderTextColor="#64748b"
          secureTextEntry
          value={confirmPassword}
          onChangeText={setConfirmPassword}
        />

        {error ? (
          <Text className="text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </Text>
        ) : null}

        <Pressable
          onPress={handleSave}
          disabled={pending}
          className="mt-1 items-center rounded-xl bg-primary py-3"
        >
          {pending ? (
            <ActivityIndicator color="#ffffff" />
          ) : (
            <Text className="text-sm font-semibold text-white">{t("Update Password")}</Text>
          )}
        </Pressable>
      </KeyboardAwareScrollView>
    </View>
  );
}
