import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardAwareView,
  useKeyboardVisible,
} from '@/components/ui/keyboard';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  Ban,
  ChevronLeft,
  Flag,
  ShieldBan,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { communicationErrorKey } from '@/lib/communication-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type { CommunicationActorSummary } from '@/types/communication';

type SheetMode = 'actions' | 'report';

const REPORT_CATEGORIES = [
  { value: 'ABUSE', label: 'Abuse' },
  { value: 'HARASSMENT', label: 'Harassment' },
  { value: 'SPAM', label: 'Spam' },
  { value: 'IMPERSONATION', label: 'Impersonation' },
  { value: 'OTHER', label: 'Other' },
] as const;

interface CommunicationSafetySheetProps {
  visible: boolean;
  onClose: () => void;
  other: CommunicationActorSummary;
  conversationId: string;
  blocked: boolean;
  canManageConsent: boolean;
  onOpenConsent: () => void;
  onSafetyChanged: () => void;
}

export default function CommunicationSafetySheet({
  visible,
  onClose,
  other,
  conversationId,
  blocked,
  canManageConsent,
  onOpenConsent,
  onSafetyChanged,
}: CommunicationSafetySheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const keyboardVisible = useKeyboardVisible();
  const reportMaxHeight = Math.max(
    160,
    windowHeight * (keyboardVisible ? 0.34 : 0.5),
  );
  const showToast = useLayoutStore((s) => s.showToast);

  const [mode, setMode] = useState<SheetMode>('actions');
  const [blocking, setBlocking] = useState(false);
  const [category, setCategory] = useState<string>('ABUSE');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setMode('actions');
    setCategory('ABUSE');
    setDetails('');
  }, [visible]);

  async function toggleBlock() {
    if (blocking) return;
    setBlocking(true);
    try {
      if (blocked) {
        await apiRequest(
          apiEndpoint.communication.block(other.role, other.id),
          { method: 'DELETE' },
        );
        showToast({ message: t('User unblocked'), type: 'success' });
      } else {
        await apiRequest(apiEndpoint.communication.blocks, {
          method: 'POST',
          body: JSON.stringify({
            targetKind: other.role,
            targetId: other.id,
          }),
        });
        showToast({ message: t('User blocked'), type: 'success' });
      }
      onSafetyChanged();
      onClose();
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setBlocking(false);
    }
  }

  async function submitReport() {
    if (submitting) return;
    setSubmitting(true);
    try {
      await apiRequest(apiEndpoint.communication.reports, {
        method: 'POST',
        body: JSON.stringify({
          targetKind: other.role,
          targetId: other.id,
          category,
          details: details.trim() || undefined,
          conversationId,
        }),
      });
      showToast({
        message: t('Report sent to school authority'),
        type: 'success',
      });
      onClose();
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      presentationStyle="overFullScreen"
      onRequestClose={onClose}
    >
      <KeyboardAwareView className="flex-1 justify-end bg-black/45">
        <Pressable
          className="flex-1"
          onPress={onClose}
          accessibilityLabel={t('Close')}
        />
        <View
          className="rounded-t-3xl bg-canvas-card px-5 pt-4 dark:bg-navy-card"
          style={{ paddingBottom: Math.max(insets.bottom, 20) + 8 }}
        >
          <View className="mb-3 flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              {mode === 'report' ? (
                <Pressable
                  onPress={() => setMode('actions')}
                  accessibilityRole="button"
                  accessibilityLabel={t('Back')}
                  className="h-8 w-8 items-center justify-center rounded-full bg-canvas dark:bg-navy-dark"
                >
                  <ChevronLeft size={16} color={PORTAL_COLORS.navy} />
                </Pressable>
              ) : null}
              <Text className="text-base font-bold text-navy dark:text-slate-100">
                {mode === 'report'
                  ? t('Report user')
                  : `${t('Options for')} ${other.displayName}`}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('Close')}
              className="h-8 w-8 items-center justify-center rounded-full bg-canvas dark:bg-navy-dark"
            >
              <X size={16} color={PORTAL_COLORS.navy} />
            </Pressable>
          </View>

          {mode === 'report' ? (
            <KeyboardAwareScrollView
              keyboardShouldPersistTaps="handled"
              style={{ maxHeight: reportMaxHeight }}
            >
              <Text className="text-xs font-semibold text-navy-muted dark:text-slate-400">
                {t('Category')}
              </Text>
              <View className="mt-2 flex-row flex-wrap gap-2">
                {REPORT_CATEGORIES.map((item) => {
                  const active = category === item.value;
                  return (
                    <Pressable
                      key={item.value}
                      onPress={() => setCategory(item.value)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: active }}
                      className={`rounded-full border px-3.5 py-2 ${
                        active
                          ? 'border-primary bg-primary'
                          : 'border-canvas-border bg-white dark:border-white/10 dark:bg-navy-dark'
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          active
                            ? 'text-white'
                            : 'text-navy dark:text-slate-200'
                        }`}
                      >
                        {t(item.label)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Text className="mt-4 text-xs font-semibold text-navy-muted dark:text-slate-400">
                {t('Details (optional)')}
              </Text>
              <TextInput
                multiline
                maxLength={2000}
                value={details}
                onChangeText={setDetails}
                placeholder={t('Describe what happened...')}
                placeholderTextColor="#64748b"
                className="mt-2 min-h-24 rounded-2xl border border-canvas-border bg-white px-4 py-3 text-sm text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
                textAlignVertical="top"
              />

              <Pressable
                onPress={() => void submitReport()}
                disabled={submitting}
                accessibilityRole="button"
                className="mt-4 flex-row items-center justify-center gap-2 rounded-2xl bg-rose-500 py-3.5 active:opacity-90"
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Flag size={16} color="#ffffff" />
                )}
                <Text className="text-sm font-bold text-white">
                  {t('Submit report')}
                </Text>
              </Pressable>
              <Text className="mt-2 text-center text-[11px] leading-4 text-navy-muted dark:text-slate-400">
                {t('Reports are reviewed by your school authority. Official school notices are never affected by blocking.')}
              </Text>
            </KeyboardAwareScrollView>
          ) : (
            <View className="gap-2">
              {canManageConsent ? (
                <Pressable
                  onPress={() => {
                    onClose();
                    onOpenConsent();
                  }}
                  accessibilityRole="button"
                  className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-white p-3.5 active:bg-primary/5 dark:border-white/10 dark:bg-navy-dark"
                >
                  <ShieldCheck size={18} color={PORTAL_COLORS.primary} />
                  <View className="flex-1">
                    <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                      {t('Call consent')}
                    </Text>
                    <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                      {t('Allow teacher-student calls for your linked children.')}
                    </Text>
                  </View>
                </Pressable>
              ) : null}

              <Pressable
                onPress={() => void toggleBlock()}
                disabled={blocking}
                accessibilityRole="button"
                className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-white p-3.5 active:bg-primary/5 dark:border-white/10 dark:bg-navy-dark"
              >
                {blocking ? (
                  <ActivityIndicator size="small" color={PORTAL_COLORS.rose} />
                ) : blocked ? (
                  <ShieldBan size={18} color={PORTAL_COLORS.emerald} />
                ) : (
                  <Ban size={18} color={PORTAL_COLORS.rose} />
                )}
                <View className="flex-1">
                  <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                    {blocked ? t('Unblock') : t('Block')}
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                    {blocked
                      ? t('Restore chat, documents and calls with this user.')
                      : t('Stop chat, documents and calls with this user. School notices still arrive.')}
                  </Text>
                </View>
              </Pressable>

              <Pressable
                onPress={() => setMode('report')}
                accessibilityRole="button"
                className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-white p-3.5 active:bg-primary/5 dark:border-white/10 dark:bg-navy-dark"
              >
                <Flag size={18} color={PORTAL_COLORS.rose} />
                <View className="flex-1">
                  <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                    {t('Report user')}
                  </Text>
                  <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                    {t('Send a report to your school authority.')}
                  </Text>
                </View>
              </Pressable>
            </View>
          )}
        </View>
      </KeyboardAwareView>
    </Modal>
  );
}
