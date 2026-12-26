import { useTranslation } from 'react-i18next';
import React, { useMemo } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  View,
} from 'react-native';
import { Text } from '@/components/ui/AppText';
import { Award, FileText, Share2, ShieldCheck } from 'lucide-react-native';
import { AppCard } from '@/components/ui/AppCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { MetricTile } from '@/components/ui/MetricTile';
import { ScreenHeader } from '@/components/ui/ScreenHeader';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { VerificationQrCard } from '@/components/ui/VerificationQrCard';
import { usePortalCertificates, usePortalOverview } from '@/hooks/use-portal-data';
import { formatCertificateShareText } from '@/lib/advanced-helpers';
import { useAuthStore } from '@/stores/useAuthStore';
import { useMobileNavigationStore } from '@/stores/useMobileNavigationStore';
import { useTenantStore } from '@/stores/useTenantStore';
import { PORTAL_COLORS } from '@/theme/tokens';
import { getAppLocale } from '@/i18n';

export default function CertificatesScreen() {
  const { t } = useTranslation();
  const userType = useAuthStore((s) => s.user?.type);
  const goBack = useMobileNavigationStore((s) => s.goBack);
  const { data: certificates = [], isLoading, isFetching, error, refetch } =
    usePortalCertificates();
  const overview = usePortalOverview().data;
  const tenant = useTenantStore((s) => s.tenant);
  const studentName = overview?.student
    ? `${overview.student.firstName} ${overview.student.lastName}`.trim()
    : 'Student';
  const schoolName = tenant?.name ?? 'Projuktik School';

  const admitCards = useMemo(
    () => certificates.filter((cert) => cert.type === 'ADMIT_CARD').length,
    [certificates],
  );

  return (
    <View className="flex-1 bg-canvas dark:bg-navy-dark">
      <ScreenHeader
        title="Certificates"
        subtitle="Certificates, admit cards & verification codes"
        onBackPress={() => goBack(userType)}
      />

      <ScrollView
        className="flex-1 px-5 pt-4"
        contentContainerStyle={{ paddingBottom: 26, gap: 14 }}
        refreshControl={
          <RefreshControl
            refreshing={isFetching && !isLoading}
            onRefresh={() => void refetch()}
            tintColor={PORTAL_COLORS.primary}
          />
        }
      >
        {isLoading || error ? (
          <EmptyState
            loading={isLoading}
            error={error?.message ?? null}
            onRetry={() => void refetch()}
          />
        ) : certificates.length ? (
          <>
            <View className="flex-row gap-2.5">
              <MetricTile
                label="Issued documents"
                value={String(certificates.length)}
                hint="Active & non-revoked"
                Icon={FileText}
              />
              <MetricTile
                label="Admit cards"
                value={String(admitCards)}
                hint="Examination entry"
                Icon={Award}
                tone="info"
              />
            </View>

            {certificates.map((cert) => {
              const isAdmitCard = cert.type === 'ADMIT_CARD';
              const title =
                cert.examination?.name ??
                cert.academicSession?.name ??
                cert.type.replaceAll('_', ' ');
              return (
                <AppCard key={cert.id} className="gap-2.5">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-soft dark:bg-primary/15">
                      {isAdmitCard ? (
                        <Award size={20} color={PORTAL_COLORS.primary} />
                      ) : (
                        <FileText size={20} color={PORTAL_COLORS.primary} />
                      )}
                    </View>
                    <View className="flex-1">
                      <Text
                        numberOfLines={2}
                        className="text-sm font-bold text-navy dark:text-slate-100"
                      >
                        {title}
                      </Text>
                      <Text className="mt-0.5 text-[11px] text-navy-muted dark:text-slate-400">
                        {cert.academicSession?.name ?? t('School record')}
                        {cert.examination?.examType
                          ? ` · ${cert.examination.examType}`
                          : ''}
                      </Text>
                    </View>
                    <StatusBadge
                      label={cert.type.replaceAll('_', ' ')}
                      tone={isAdmitCard ? 'info' : 'success'}
                    />
                  </View>

                  <View className="gap-2 rounded-2xl bg-canvas p-3 dark:bg-white/5">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                        {t('Certificate no.')}
                      </Text>
                      <Text
                        selectable
                        className="text-xs font-bold text-navy dark:text-slate-100"
                      >
                        {cert.certificateNumber}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                        {t('Verification code')}
                      </Text>
                      <Text
                        selectable
                        className="text-xs font-bold tracking-wider text-primary"
                      >
                        {cert.verificationCode}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between gap-2">
                      <Text className="text-[11px] text-navy-muted dark:text-slate-400">
                        {t('Issued on')}
                      </Text>
                      <Text className="text-xs font-medium text-navy dark:text-slate-200">
                        {new Date(cert.issuedAt).toLocaleDateString(
                          getAppLocale(),
                          { day: 'numeric', month: 'long', year: 'numeric' },
                        )}
                      </Text>
                    </View>
                  </View>

                  <View className="flex-row items-center gap-3">
                    <VerificationQrCard
                      value={`CERT:${cert.certificateNumber}:${cert.verificationCode}`}
                      size={74}
                    />
                    <View className="flex-1 gap-2">
                      <View className="flex-row items-center gap-1.5">
                        <ShieldCheck size={13} color={PORTAL_COLORS.emerald} />
                        <Text className="flex-1 text-[10.5px] text-navy-muted dark:text-slate-400">
                          {t('Share this code with the school to verify authenticity.')}
                        </Text>
                      </View>
                      <Pressable
                        onPress={() =>
                          void Share.share({
                            message: formatCertificateShareText(
                              cert,
                              studentName,
                              schoolName,
                            ),
                          }).catch(() => undefined)
                        }
                        className="flex-row items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary-soft py-2 active:opacity-80 dark:bg-white/10"
                      >
                        <Share2 size={13} color={PORTAL_COLORS.primary} />
                        <Text className="text-xs font-bold text-primary">
                          {t('Share')}
                        </Text>
                      </Pressable>
                    </View>
                  </View>
                </AppCard>
              );
            })}
          </>
        ) : (
          <EmptyState emptyText={t('No certificates or admit cards issued yet.')} />
        )}
      </ScrollView>
    </View>
  );
}
