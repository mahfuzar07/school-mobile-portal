import React, { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { useTranslation } from 'react-i18next';
import { AlertCircle, CloudUpload } from 'lucide-react-native';
import { Text } from '@/components/ui/AppText';
import { DocumentAttachmentCard } from '@/components/ui/DocumentAttachmentCard';
import { normalizeAttachmentSelection } from '@/lib/communication-helpers';
import { PORTAL_COLORS } from '@/theme/tokens';

export interface PickedDocumentAsset {
  uri: string;
  name: string;
  mimeType: string;
  sizeBytes?: number | null;
}

export interface DocumentUploaderFieldProps {
  label?: string;
  hint?: string;
  value?: PickedDocumentAsset | null;
  existingUrl?: string | null;
  existingName?: string | null;
  existingMimeType?: string | null;
  existingSizeBytes?: number | null;
  uploading?: boolean;
  disabled?: boolean;
  onChange: (file: PickedDocumentAsset | null) => void;
  onRemoveExisting?: () => void;
}

export function DocumentUploaderField({
  label,
  hint,
  value,
  existingUrl,
  existingName,
  existingMimeType,
  existingSizeBytes,
  uploading = false,
  disabled = false,
  onChange,
  onRemoveExisting,
}: DocumentUploaderFieldProps) {
  const { t } = useTranslation();
  const [error, setError] = useState<string | null>(null);

  const pickFile = async () => {
    if (disabled || uploading) return;
    setError(null);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const asset = result.assets[0];
      const validation = normalizeAttachmentSelection({
        fileName: asset.name,
        mimeType: asset.mimeType,
        sizeBytes: asset.size,
      });
      if (!validation.ok) {
        const messageKey =
          validation.reason === 'size'
            ? 'File is too large (maximum 10 MB).'
            : validation.reason === 'empty'
              ? 'File is empty.'
              : 'Only PDF, DOC, DOCX, XLSX, JPG, and PNG documents up to 10 MB are allowed.';
        setError(t(messageKey));
        return;
      }
      onChange({
        uri: asset.uri,
        name: validation.fileName,
        mimeType: validation.mimeType,
        sizeBytes: asset.size ?? null,
      });
    } catch {
      setError(t('Unable to pick document.'));
    }
  };

  const hasFile = Boolean(value || existingUrl);

  return (
    <View className="gap-2">
      {label ? (
        <Text className="text-xs font-semibold text-navy dark:text-slate-200">
          {label}
        </Text>
      ) : null}

      {uploading ? (
        <View className="flex-row items-center gap-3 rounded-2xl border border-canvas-border bg-white p-4 dark:border-white/10 dark:bg-navy-card">
          <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
          <Text className="flex-1 text-xs font-medium text-navy dark:text-slate-200">
            {t('Uploading...')}
          </Text>
        </View>
      ) : hasFile ? (
        <DocumentAttachmentCard
          url={value?.uri ?? existingUrl}
          fileName={value?.name ?? existingName}
          mimeType={value?.mimeType ?? existingMimeType}
          fileSizeBytes={value?.sizeBytes ?? existingSizeBytes}
          statusLabel={value ? t('Ready') : t('Attached')}
          onChange={disabled ? undefined : () => void pickFile()}
          onRemove={
            disabled
              ? undefined
              : () => {
                  setError(null);
                  if (value) onChange(null);
                  else onRemoveExisting?.();
                }
          }
        />
      ) : (
        <Pressable
          onPress={() => void pickFile()}
          disabled={disabled}
          accessibilityRole="button"
          className="items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/40 bg-primary-soft/40 px-4 py-6 active:opacity-80 dark:border-primary/40 dark:bg-white/5"
        >
          <View className="h-12 w-12 items-center justify-center rounded-full bg-primary/15">
            <CloudUpload size={24} color={PORTAL_COLORS.primary} />
          </View>
          <Text className="text-xs font-semibold text-navy dark:text-slate-100">
            {t('Tap to select a file')}
          </Text>
          <Text className="text-center text-[11px] text-navy-muted dark:text-slate-400">
            {hint || t('PDF, DOC, DOCX, XLSX, JPG, PNG · Max 10 MB')}
          </Text>
        </Pressable>
      )}

      {error ? (
        <View className="flex-row items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2">
          <AlertCircle size={14} color="#e11d48" />
          <Text className="flex-1 text-xs text-rose-600 dark:text-rose-400">
            {error}
          </Text>
        </View>
      ) : null}
    </View>
  );
}
