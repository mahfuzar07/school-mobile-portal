import React from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Droplet, ShieldCheck, X } from 'lucide-react-native';
import { Avatar } from '@/components/ui/Avatar';
import { VerificationQrCard } from '@/components/ui/VerificationQrCard';
import { useTenantStore } from '@/stores/useTenantStore';
import type { StudentPortalProfile } from '@/types/portal';

interface StudentIdCardModalProps {
  visible: boolean;
  student: StudentPortalProfile;
  classLabel: string | null;
  onClose: () => void;
}

export function StudentIdCardModal({
  visible,
  student,
  classLabel,
  onClose,
}: StudentIdCardModalProps) {
  const { t } = useTranslation();
  const tenant = useTenantStore((s) => s.tenant);
  const fullName = `${student.firstName} ${student.lastName}`.trim();
  const activeEnrollment =
    student.enrollments.find((e) => e.status === 'ACTIVE') ??
    student.enrollments[0];
  const bloodGroup = student.medicalProfile?.bloodGroup ?? student.bloodGroup;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View className="flex-1 items-center justify-center bg-black/60 px-6">
        <View className="w-full max-w-[360px] overflow-hidden rounded-3xl bg-white shadow-xl dark:bg-navy-card">
          <View className="flex-row items-center justify-between bg-[#16233d] px-5 py-4">
            <View className="flex-1">
              <Text className="text-[10px] font-bold uppercase tracking-widest text-orange-300">
                {t('Digital Student ID')}
              </Text>
              <Text numberOfLines={1} className="mt-0.5 text-sm font-bold text-white">
                {tenant?.name ?? t('Projuktik School')}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              className="h-8 w-8 items-center justify-center rounded-full bg-white/15"
            >
              <X size={16} color="#ffffff" />
            </Pressable>
          </View>

          <View className="items-center gap-3 px-5 py-5">
            <Avatar
              name={fullName}
              imageUrl={student.photoUrl}
              size="lg"
              bordered
            />
            <View className="items-center gap-0.5">
              <Text className="text-lg font-bold text-navy dark:text-slate-100">
                {fullName}
              </Text>
              <Text className="text-xs font-semibold text-primary">
                ID: {student.admissionNumber}
              </Text>
              {classLabel ? (
                <Text className="text-xs text-navy-muted dark:text-slate-400">
                  {classLabel}
                  {activeEnrollment?.rollNumber != null
                    ? ` · ${t('Roll')} ${activeEnrollment.rollNumber}`
                    : ''}
                </Text>
              ) : null}
            </View>

            <View className="flex-row flex-wrap items-center justify-center gap-2">
              {bloodGroup ? (
                <View className="flex-row items-center gap-1 rounded-full bg-rose-500/12 px-3 py-1">
                  <Droplet size={12} color="#e11d48" />
                  <Text className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                    {bloodGroup}
                  </Text>
                </View>
              ) : null}
              {activeEnrollment?.academicSession?.name ? (
                <View className="rounded-full bg-primary-soft px-3 py-1 dark:bg-white/10">
                  <Text className="text-[11px] font-semibold text-primary">
                    {activeEnrollment.academicSession.name}
                  </Text>
                </View>
              ) : null}
            </View>

            <VerificationQrCard
              value={`STU:${student.admissionNumber}:${student.id}`}
              label={student.admissionNumber}
              size={116}
            />

            <View className="flex-row items-center gap-1.5">
              <ShieldCheck size={13} color="#10b981" />
              <Text className="text-[10.5px] text-navy-muted dark:text-slate-400">
                {t('Official student identity verified by school')}
              </Text>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
