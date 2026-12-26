import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import {
  ContactRound,
  Mail,
  Phone,
  PhoneCall,
  ShieldCheck,
  UserRound,
} from 'lucide-react-native';
import { Avatar } from '@/components/ui/Avatar';
import { StatusBadge } from '@/components/ui/StatusBadge';
import type { MobileUser, StudentPortalProfile } from '@/types/portal';
import {
  ProfileEmptyHint,
  ProfileFieldList,
  ProfileSectionCard,
  ProfileSoftCard,
} from './ProfileSectionCard';

export default function ProfileContactsTab({
  student,
  user,
}: {
  student: StudentPortalProfile;
  user: MobileUser | null;
}) {
  const { t } = useTranslation();

  return (
    <>
      <ProfileSectionCard
        title="Account contact"
        subtitle="Used for sign-in alerts and school updates"
        icon={PhoneCall}
        tone="orange"
      >
        <ProfileFieldList
          fields={[
            { label: 'Phone', value: user?.phone },
            { label: 'Email', value: user?.email },
          ]}
          emptyHint="No account contact is available."
        />
      </ProfileSectionCard>

      <ProfileSectionCard
        title="Parent & guardian contacts"
        subtitle="Linked to this student record"
        icon={ContactRound}
        tone="emerald"
      >
        {student.parents.length ? (
          <View className="gap-2.5">
            {student.parents.map((item, index) => (
              <ProfileSoftCard key={`${item.parent.fullName}-${index}`}>
                <View className="flex-row items-center gap-3">
                  <Avatar name={item.parent.fullName} size="sm" bordered={false} />
                  <View className="min-w-0 flex-1">
                    <Text
                      numberOfLines={1}
                      className="text-sm font-bold text-navy dark:text-slate-100"
                    >
                      {item.parent.fullName}
                    </Text>
                    <Text className="mt-0.5 text-[11px] font-medium text-navy-muted dark:text-slate-400">
                      {item.relation}
                    </Text>
                  </View>
                  <ShieldCheck size={16} color="#059669" />
                </View>
                <View className="mt-3 gap-1.5 rounded-xl bg-white/80 p-3 dark:bg-white/[0.06]">
                  {item.parent.phone ? (
                    <View className="flex-row items-center gap-2">
                      <Phone size={13} color="#64748b" />
                      <Text
                        selectable
                        className="text-xs font-semibold text-navy dark:text-slate-100"
                      >
                        {item.parent.phone}
                      </Text>
                    </View>
                  ) : null}
                  {item.parent.email ? (
                    <View className="flex-row items-center gap-2">
                      <Mail size={13} color="#64748b" />
                      <Text
                        numberOfLines={1}
                        className="flex-1 text-xs font-medium text-navy-muted dark:text-slate-300"
                      >
                        {item.parent.email}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </ProfileSoftCard>
            ))}
          </View>
        ) : (
          <ProfileEmptyHint text="No guardian records available." />
        )}
      </ProfileSectionCard>

      <ProfileSectionCard
        title="Emergency contacts"
        subtitle="People the school can call first"
        icon={Phone}
        tone="rose"
      >
        {student.emergencyContacts.length ? (
          <View className="gap-2.5">
            {student.emergencyContacts.map((contact) => (
              <ProfileSoftCard key={contact.id}>
                <View className="flex-row items-start justify-between gap-3">
                  <View className="min-w-0 flex-1 flex-row items-center gap-3">
                    <View className="h-9 w-9 items-center justify-center rounded-xl bg-rose-500/10">
                      <UserRound size={16} color="#e11d48" />
                    </View>
                    <View className="min-w-0 flex-1">
                      <Text
                        numberOfLines={1}
                        className="text-sm font-bold text-navy dark:text-slate-100"
                      >
                        {contact.fullName}
                      </Text>
                      <Text className="mt-0.5 text-[11px] font-medium text-navy-muted dark:text-slate-400">
                        {contact.relation}
                      </Text>
                    </View>
                  </View>
                  <StatusBadge
                    label={`${t('Priority')} ${contact.priority}`}
                    tone={contact.priority === 1 ? 'danger' : 'warning'}
                  />
                </View>

                <View className="mt-3 flex-row flex-wrap items-center gap-2">
                  <View className="flex-row items-center gap-1.5 rounded-full bg-white px-2.5 py-1 dark:bg-white/10">
                    <Phone size={11} color="#64748b" />
                    <Text className="text-[11px] font-semibold text-navy dark:text-slate-100">
                      {contact.phone}
                    </Text>
                  </View>
                  {contact.canPickup ? (
                    <View className="rounded-full bg-emerald-500/12 px-2.5 py-1">
                      <Text className="text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300">
                        {t('Can pick up student')}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </ProfileSoftCard>
            ))}
          </View>
        ) : (
          <ProfileEmptyHint text="No emergency contacts are available." />
        )}
      </ProfileSectionCard>
    </>
  );
}
