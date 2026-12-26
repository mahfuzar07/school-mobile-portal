import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, X } from 'lucide-react-native';
import { Switch } from '@/components/ui/switch';
import { EmptyState } from '@/components/ui/EmptyState';
import { apiRequest } from '@/lib/apiClient';
import { apiEndpoint } from '@/lib/constants/apiEndpoint';
import { communicationErrorKey } from '@/lib/communication-helpers';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import type {
  CommunicationActorSummary,
  CommunicationConsentView,
} from '@/types/communication';

interface CommunicationConsentSheetProps {
  visible: boolean;
  onClose: () => void;
  teacher: CommunicationActorSummary | null;
  linkedStudents: Array<{ id: string; name: string }>;
  onUpdated: () => void;
}

export default function CommunicationConsentSheet({
  visible,
  onClose,
  teacher,
  linkedStudents,
  onUpdated,
}: CommunicationConsentSheetProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const showToast = useLayoutStore((s) => s.showToast);
  const [savingId, setSavingId] = useState<string | null>(null);

  const consentsQuery = useQuery({
    queryKey: ['communication', 'consents'],
    queryFn: () =>
      apiRequest<{ consents: CommunicationConsentView[] }>(
        apiEndpoint.communication.consents,
      ),
    enabled: visible && Boolean(teacher),
    staleTime: 0,
  });

  const grants = new Map<string, boolean>();
  for (const consent of consentsQuery.data?.consents ?? []) {
    if (teacher && consent.teacherId === teacher.id) {
      grants.set(consent.studentId, consent.granted);
    }
  }

  async function toggleConsent(studentId: string, granted: boolean) {
    if (!teacher || savingId) return;
    setSavingId(studentId);
    try {
      await apiRequest(apiEndpoint.communication.consents, {
        method: 'POST',
        body: JSON.stringify({
          studentId,
          teacherId: teacher.id,
          granted,
        }),
      });
      showToast({
        message: t(
          granted
            ? 'Call consent granted for this child'
            : 'Call consent revoked for this child',
        ),
        type: 'success',
      });
      await consentsQuery.refetch();
      onUpdated();
    } catch (error) {
      showToast({ message: t(communicationErrorKey(error)), type: 'error' });
    } finally {
      setSavingId(null);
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
      <View className="flex-1 justify-end bg-black/45">
        <Pressable
          className="flex-1"
          onPress={onClose}
          accessibilityLabel={t('Close')}
        />
        <View
          className="max-h-[80%] rounded-t-3xl bg-canvas-card px-5 pt-4 dark:bg-navy-card"
          style={{ paddingBottom: Math.max(insets.bottom, 20) + 8 }}
        >
          <View className="mb-1 flex-row items-center justify-between">
            <View className="flex-row items-center gap-2">
              <ShieldCheck size={18} color={PORTAL_COLORS.primary} />
              <Text className="text-base font-bold text-navy dark:text-slate-100">
                {t('Call consent')}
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
          <Text className="mb-3 text-[11px] leading-4 text-navy-muted dark:text-slate-400">
            {t('Calls between this teacher and your child are off by default. Allowed calls still require school hours.')}
          </Text>

          <ScrollView contentContainerStyle={{ gap: 10 }}>
            {consentsQuery.isLoading ? (
              <View className="py-8 items-center">
                <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
              </View>
            ) : consentsQuery.error ? (
              <EmptyState
                error={consentsQuery.error.message}
                onRetry={() => void consentsQuery.refetch()}
              />
            ) : linkedStudents.length === 0 ? (
              <EmptyState emptyText={t('No linked students found.')} />
            ) : (
              linkedStudents.map((student) => {
                const granted = Boolean(grants.get(student.id));
                return (
                  <View
                    key={student.id}
                    className="flex-row items-center justify-between gap-3 rounded-2xl border border-canvas-border bg-white p-3.5 dark:border-white/10 dark:bg-navy-dark"
                  >
                    <View className="flex-1">
                      <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                        {student.name}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                        {granted ? t('Calls allowed') : t('Calls not allowed')}
                      </Text>
                    </View>
                    {savingId === student.id ? (
                      <ActivityIndicator
                        size="small"
                        color={PORTAL_COLORS.primary}
                      />
                    ) : (
                      <Switch
                        checked={granted}
                        disabled={savingId !== null}
                        onCheckedChange={(next: boolean) =>
                          void toggleConsent(student.id, next)
                        }
                        accessibilityLabel={`${t('Call consent')} ${student.name}`}
                      />
                    )}
                  </View>
                );
              })
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
