import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import {
  CalendarDays,
  GraduationCap,
  HeartPulse,
  MapPin,
  UserRound,
} from 'lucide-react-native';
import { formatShortDate } from '@/lib/formatters';
import { getAppLocale } from '@/i18n';
import type { StudentPortalProfile } from '@/types/portal';
import {
  ProfileFieldList,
  ProfileSectionCard,
} from './ProfileSectionCard';

function formatDate(value?: string | null) {
  return formatShortDate(value, getAppLocale());
}

export default function ProfilePersonalTab({
  student,
}: {
  student: StudentPortalProfile;
}) {
  const { t } = useTranslation();

  return (
    <>
      <ProfileSectionCard
        title="Personal information"
        subtitle="Details recorded by your school"
        icon={UserRound}
        tone="orange"
      >
        <ProfileFieldList
          fields={[
            { label: 'Date of birth', value: formatDate(student.dateOfBirth) },
            { label: 'Gender', value: student.gender ? t(student.gender) : null },
            { label: 'Blood group', value: student.bloodGroup },
            { label: 'Religion', value: student.religion },
            { label: 'Nationality', value: student.nationality },
            { label: 'Birth registration', value: student.birthRegNumber },
          ]}
        />
      </ProfileSectionCard>

      <ProfileSectionCard
        title="Addresses"
        subtitle="Where your school can reach your family"
        icon={MapPin}
        tone="sky"
      >
        <ProfileFieldList
          fields={[
            { label: 'Present address', value: student.presentAddress },
            { label: 'Permanent address', value: student.permanentAddress },
          ]}
          emptyHint="No address has been added to your profile."
        />
      </ProfileSectionCard>

      <ProfileSectionCard
        title="School record"
        subtitle="Admission and enrollment identity"
        icon={CalendarDays}
        tone="emerald"
        rightSlot={
          <View className="h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/10">
            <GraduationCap size={16} color="#059669" />
          </View>
        }
      >
        <ProfileFieldList
          fields={[
            { label: 'Admission number', value: student.admissionNumber },
            { label: 'Admission date', value: formatDate(student.admittedAt) },
            { label: 'Student status', value: student.status },
          ]}
        />
      </ProfileSectionCard>

      {student.medicalProfile ? (
        <ProfileSectionCard
          title="Medical & Emergency"
          subtitle="Health notes recorded by your school"
          icon={HeartPulse}
          tone="orange"
        >
          <ProfileFieldList
            fields={[
              {
                label: 'Blood group',
                value: student.medicalProfile.bloodGroup ?? student.bloodGroup,
              },
              { label: 'Allergies', value: student.medicalProfile.allergies },
              {
                label: 'Chronic conditions',
                value: student.medicalProfile.chronicConditions,
              },
              { label: 'Medications', value: student.medicalProfile.medications },
              { label: 'Emergency notes', value: student.medicalProfile.emergencyNotes },
              { label: 'Physician', value: student.medicalProfile.physicianName },
              { label: 'Physician phone', value: student.medicalProfile.physicianPhone },
            ]}
          />
        </ProfileSectionCard>
      ) : null}
    </>
  );
}
