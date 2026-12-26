import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Fingerprint, Lock, LogOut } from 'lucide-react-native';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useAuthStore } from '@/stores/useAuthStore';
import { useBiometricLockStore } from '@/stores/useBiometricLockStore';
import { PORTAL_COLORS } from '@/theme/tokens';

export function BiometricLockOverlay() {
  const { t } = useTranslation();
  const locked = useBiometricLockStore((s) => s.locked);
  const biometricLabel = useBiometricLockStore((s) => s.biometricLabel);
  const unlock = useBiometricLockStore((s) => s.unlock);
  const resetLock = useBiometricLockStore((s) => s.resetLock);
  const signOut = useAuthStore((s) => s.signOut);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!locked) return;
    let active = true;
    setBusy(true);
    void unlock(t('Unlock Projuktik School')).finally(() => {
      if (active) setBusy(false);
    });
    return () => {
      active = false;
    };
  }, [locked, t, unlock]);

  if (!locked) return null;

  async function handleUnlock() {
    setBusy(true);
    try {
      await unlock(t('Unlock Projuktik School'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="absolute inset-0 z-50 items-center justify-center bg-canvas px-6 dark:bg-navy-dark">
      <BrandLogo size={116} />
      <View className="mt-6 h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
        <Lock size={26} color={PORTAL_COLORS.primary} />
      </View>
      <Text className="mt-4 text-center text-lg font-bold text-navy dark:text-slate-100">
        {t('App locked')}
      </Text>
      <Text className="mt-1.5 max-w-xs text-center text-xs leading-5 text-navy-muted dark:text-slate-400">
        {t('Verify with {{method}} to continue to your school workspace.', {
          method: t(biometricLabel),
        })}
      </Text>
      <Pressable
        disabled={busy}
        onPress={() => void handleUnlock()}
        className="mt-6 w-full max-w-xs flex-row items-center justify-center gap-2 rounded-2xl bg-primary py-3.5 active:opacity-85"
      >
        {busy ? (
          <ActivityIndicator color="#ffffff" size="small" />
        ) : (
          <>
            <Fingerprint size={18} color="#ffffff" />
            <Text className="text-sm font-bold text-white">
              {t('Unlock with {{method}}', { method: t(biometricLabel) })}
            </Text>
          </>
        )}
      </Pressable>
      <Pressable
        onPress={() => {
          resetLock();
          void signOut();
        }}
        className="mt-4 flex-row items-center gap-1.5 px-4 py-2"
      >
        <LogOut size={14} color={PORTAL_COLORS.navyMuted} />
        <Text className="text-xs font-semibold text-navy-muted dark:text-slate-400">
          {t('Sign out')}
        </Text>
      </Pressable>
    </View>
  );
}
