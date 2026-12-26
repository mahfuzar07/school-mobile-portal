import { useTranslation } from 'react-i18next';
import React from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Check, X } from 'lucide-react-native';
import { useAuthStore } from '@/stores/useAuthStore';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import { PORTAL_COLORS } from '@/theme/tokens';

export default function ChildSwitcherDrawer() {
  const { t } = useTranslation();
  const { user, selectedStudentId, selectStudent } = useAuthStore();
  const { closeDrawer, showToast } = useLayoutStore();
  const children = user?.parentProfile?.students ?? [];

  return (
    <View className="rounded-t-3xl border-t border-canvas-border bg-white px-5 pb-8 pt-4 dark:border-white/10 dark:bg-navy-card">
      <View className="mb-4 flex-row items-center justify-between">
        <View>
          <Text className="text-base font-bold text-navy dark:text-slate-100">
            {t("Select Student")}</Text>
          <Text className="text-xs text-navy-muted dark:text-slate-400">
            {t("Switch between your linked children")}</Text>
        </View>
        <Pressable
          onPress={closeDrawer}
          className="h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10"
        >
          <X size={16} color="#64748b" />
        </Pressable>
      </View>

      <ScrollView className="max-h-72">
        <View className="gap-2.5">
          {children.map(({ student, relation }) => {
            const active =
              student.id === (selectedStudentId ?? children[0]?.student.id);
            return (
              <Pressable
                key={student.id}
                onPress={() => {
                  selectStudent(student.id);
                  closeDrawer();
                  showToast({
                    message: t('Switched to {{name}}', {
                      name: `${student.firstName} ${student.lastName}`,
                    }),
                    type: 'info',
                  });
                }}
                className={`flex-row items-center justify-between rounded-2xl border p-4 ${
                  active
                    ? 'border-primary bg-primary-soft dark:bg-navy-dark'
                    : 'border-canvas-border bg-canvas dark:border-white/10 dark:bg-navy-dark'
                }`}
              >
                <View>
                  <Text className="text-sm font-semibold text-navy dark:text-slate-100">
                    {student.firstName} {student.lastName}
                  </Text>
                  <Text className="mt-0.5 text-xs text-navy-muted dark:text-slate-400">
                    {student.admissionNumber} · {relation}
                  </Text>
                </View>
                {active ? <Check size={18} color={PORTAL_COLORS.primary} /> : null}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
