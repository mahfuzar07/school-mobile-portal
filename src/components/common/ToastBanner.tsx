import React, { useEffect, useMemo } from 'react';
import { View } from 'react-native';
import Toast, { type BaseToastProps, type ToastConfig } from 'react-native-toast-message';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { useThemeStore } from '@/stores/useThemeStore';

type ToastVariant = 'success' | 'error' | 'warning' | 'info';

function StyledToast({
  variant,
  text1,
  text2,
  isDark,
}: {
  variant: ToastVariant;
  text1?: string;
  text2?: string;
  isDark: boolean;
}) {
  const palette =
    variant === 'success'
      ? { accent: '#10b981', bgIcon: isDark ? 'rgba(16,185,129,0.18)' : '#ecfdf5', Icon: CheckCircle2 }
      : variant === 'error'
        ? { accent: '#ef4444', bgIcon: isDark ? 'rgba(239,68,68,0.18)' : '#fef2f2', Icon: AlertCircle }
        : variant === 'warning'
          ? { accent: '#f59e0b', bgIcon: isDark ? 'rgba(245,158,11,0.18)' : '#fffbeb', Icon: AlertTriangle }
          : { accent: '#2563eb', bgIcon: isDark ? 'rgba(37,99,235,0.2)' : '#eff6ff', Icon: Info };

  const Icon = palette.Icon;

  return (
    <View
      style={{
        width: '90%',
        maxWidth: 420,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: isDark ? 'rgba(255,255,255,0.12)' : '#e2e8f0',
        backgroundColor: isDark ? '#141e33' : '#ffffff',
        paddingHorizontal: 14,
        paddingVertical: 12,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        shadowColor: '#0f172a',
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: isDark ? 0.35 : 0.12,
        shadowRadius: 14,
        elevation: 8,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: 4,
          backgroundColor: palette.accent,
        }}
      />
      <View
        style={{
          height: 32,
          width: 32,
          borderRadius: 10,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: palette.bgIcon,
        }}
      >
        <Icon size={17} color={palette.accent} />
      </View>
      <View style={{ flex: 1 }}>
        {text1 ? (
          <Text
            style={{
              fontSize: 13,
              fontWeight: '600',
              color: isDark ? '#f1f5f9' : '#0f172a',
              lineHeight: 18,
            }}
          >
            {text1}
          </Text>
        ) : null}
        {text2 ? (
          <Text
            style={{
              fontSize: 11.5,
              color: isDark ? '#94a3b8' : '#475569',
              marginTop: 2,
              lineHeight: 16,
            }}
          >
            {text2}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export default function ToastBanner() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const isDark = useThemeStore((s) => s.isDark);
  const toast = useLayoutStore((s) => s.toast);
  const clearToast = useLayoutStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    Toast.show({
      type: toast.type ?? 'info',
      text1: t(toast.message),
      visibilityTime: toast.duration ?? 3000,
      topOffset: Math.max(insets.top + 10, 24),
    });
    clearToast();
  }, [toast, clearToast, t, insets.top]);

  const toastConfig = useMemo<ToastConfig>(
    () => ({
      success: (props: BaseToastProps) => (
        <StyledToast variant="success" text1={props.text1} text2={props.text2} isDark={isDark} />
      ),
      error: (props: BaseToastProps) => (
        <StyledToast variant="error" text1={props.text1} text2={props.text2} isDark={isDark} />
      ),
      warning: (props: BaseToastProps) => (
        <StyledToast variant="warning" text1={props.text1} text2={props.text2} isDark={isDark} />
      ),
      info: (props: BaseToastProps) => (
        <StyledToast variant="info" text1={props.text1} text2={props.text2} isDark={isDark} />
      ),
    }),
    [isDark],
  );

  return <Toast config={toastConfig} position="top" topOffset={Math.max(insets.top + 10, 24)} />;
}
