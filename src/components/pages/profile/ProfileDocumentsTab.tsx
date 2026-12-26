import React from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useTranslation } from 'react-i18next';
import {
  Award,
  FileImage,
  FileSpreadsheet,
  FileText,
  FolderOpen,
} from 'lucide-react-native';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatShortDate } from '@/lib/formatters';
import { getAppLocale } from '@/i18n';
import type { StudentPortalProfile } from '@/types/portal';
import {
  ProfileEmptyHint,
  ProfileSectionCard,
  ProfileSoftCard,
} from './ProfileSectionCard';

function formatDate(value?: string | null) {
  return formatShortDate(value, getAppLocale());
}

function DocumentIcon({ mimeType }: { mimeType: string | null }) {
  const mime = mimeType?.toLowerCase() ?? '';
  if (mime.startsWith('image/')) {
    return <FileImage size={19} color="#0284c7" />;
  }
  if (mime.includes('sheet') || mime.includes('excel')) {
    return <FileSpreadsheet size={19} color="#059669" />;
  }
  return <FileText size={19} color="#ea580c" />;
}

function prettyType(value: string): string {
  return value
    .toLowerCase()
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export default function ProfileDocumentsTab({
  student,
}: {
  student: StudentPortalProfile;
}) {
  const { t } = useTranslation();
  const empty =
    student.documents.length === 0 && student.certificates.length === 0;

  if (empty) {
    return (
      <ProfileSectionCard
        title="School documents"
        subtitle="Verified records issued by your school"
        icon={FolderOpen}
        tone="sky"
      >
        <ProfileEmptyHint text="No documents or certificates have been added to your profile." />
      </ProfileSectionCard>
    );
  }

  return (
    <>
      {student.documents.length ? (
        <ProfileSectionCard
          title="School documents"
          subtitle="Uploaded and verified by your school"
          icon={FolderOpen}
          tone="orange"
          rightSlot={
            <View className="rounded-full bg-primary-soft px-2.5 py-1 dark:bg-primary/15">
              <Text className="text-[10.5px] font-bold text-primary">
                {student.documents.length}
              </Text>
            </View>
          }
        >
          <View className="gap-2.5">
            {student.documents.map((document) => (
              <ProfileSoftCard key={document.id}>
                <View className="flex-row items-start gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-white dark:bg-white/10">
                    <DocumentIcon mimeType={document.mimeType} />
                  </View>
                  <View className="min-w-0 flex-1">
                    <View className="flex-row items-start justify-between gap-2">
                      <Text
                        numberOfLines={2}
                        className="flex-1 text-sm font-bold leading-5 text-navy dark:text-slate-100"
                      >
                        {document.title}
                      </Text>
                      {document.isVerified ? (
                        <StatusBadge label="Verified" tone="success" />
                      ) : null}
                    </View>
                    <Text className="mt-1 text-[11px] font-medium text-navy-muted dark:text-slate-400">
                      {prettyType(document.documentType)} ·{' '}
                      {formatDate(document.uploadedAt)}
                    </Text>
                    {document.mimeType ? (
                      <Text
                        numberOfLines={1}
                        className="mt-1 text-[10.5px] text-navy-muted dark:text-slate-500"
                      >
                        {document.mimeType}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </ProfileSoftCard>
            ))}
          </View>
        </ProfileSectionCard>
      ) : null}

      {student.certificates.length ? (
        <ProfileSectionCard
          title="Issued certificates"
          subtitle="Academic and school certificates"
          icon={Award}
          tone="violet"
          rightSlot={
            <View className="rounded-full bg-violet-500/12 px-2.5 py-1">
              <Text className="text-[10.5px] font-bold text-violet-700 dark:text-violet-300">
                {student.certificates.length}
              </Text>
            </View>
          }
        >
          <View className="gap-2.5">
            {student.certificates.map((certificate) => (
              <ProfileSoftCard key={certificate.id}>
                <View className="flex-row items-center gap-3">
                  <View className="h-10 w-10 items-center justify-center rounded-xl bg-violet-500/12">
                    <Award size={19} color="#7c3aed" />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text
                      numberOfLines={1}
                      className="text-sm font-bold text-navy dark:text-slate-100"
                    >
                      {t('Certificate')} {certificate.certificateNumber}
                    </Text>
                    <Text className="mt-1 text-[11px] leading-4 text-navy-muted dark:text-slate-400">
                      {certificate.studentEnrollment.schoolClass.name} ·{' '}
                      {certificate.studentEnrollment.academicSession.name}
                    </Text>
                  </View>
                </View>
                <View className="mt-2.5 self-start rounded-full bg-white px-2.5 py-1 dark:bg-white/10">
                  <Text className="text-[10.5px] font-semibold text-navy-muted dark:text-slate-300">
                    {t('Issued')} {formatDate(certificate.issuedAt)}
                  </Text>
                </View>
              </ProfileSoftCard>
            ))}
          </View>
        </ProfileSectionCard>
      ) : null}
    </>
  );
}
