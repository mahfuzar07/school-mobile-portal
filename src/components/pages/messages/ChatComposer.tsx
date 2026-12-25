import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  TextInput,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { Paperclip, Send } from 'lucide-react-native';
import { PORTAL_COLORS } from '@/theme/tokens';

interface ChatComposerProps {
  text: string;
  onChangeText: (value: string) => void;
  onSend: () => void;
  onAttach: () => void;
  sending: boolean;
  uploading: boolean;
  canAttach: boolean;
  disabled: boolean;
}

export default function ChatComposer({
  text,
  onChangeText,
  onSend,
  onAttach,
  sending,
  uploading,
  canAttach,
  disabled,
}: ChatComposerProps) {
  const { t } = useTranslation();
  const sendDisabled = sending || !text.trim() || disabled;

  return (
    <View className="flex-row items-end gap-2 border-t border-canvas-border bg-white px-4 pb-7 pt-3 dark:border-white/10 dark:bg-navy-card">
      <Pressable
        onPress={onAttach}
        disabled={uploading}
        accessibilityRole="button"
        accessibilityLabel={t('Attach document')}
        className={`h-11 w-11 items-center justify-center rounded-full border border-canvas-border dark:border-white/10 ${
          canAttach
            ? 'bg-canvas dark:bg-navy-dark'
            : 'bg-canvas opacity-45 dark:bg-navy-dark'
        }`}
      >
        {uploading ? (
          <ActivityIndicator size="small" color={PORTAL_COLORS.primary} />
        ) : (
          <Paperclip size={18} color={PORTAL_COLORS.navy} />
        )}
      </Pressable>

      <TextInput
        className="max-h-28 min-h-11 flex-1 rounded-2xl border border-canvas-border bg-canvas px-4 py-3 text-sm text-navy dark:border-white/10 dark:bg-navy-dark dark:text-slate-100"
        placeholder={t('Type a message...')}
        placeholderTextColor="#64748b"
        value={text}
        onChangeText={onChangeText}
        multiline
        maxLength={2000}
        editable={!disabled}
        onSubmitEditing={onSend}
      />

      <Pressable
        onPress={onSend}
        disabled={sendDisabled}
        accessibilityRole="button"
        accessibilityLabel={t('Send')}
        className={`h-11 w-11 items-center justify-center rounded-full ${
          sendDisabled ? 'bg-primary/50' : 'bg-primary'
        }`}
      >
        {sending ? (
          <ActivityIndicator size="small" color="#ffffff" />
        ) : (
          <Send size={18} color="#ffffff" />
        )}
      </Pressable>
    </View>
  );
}
