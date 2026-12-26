import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  View,
} from 'react-native';
import { TextInput } from '@/components/ui/AppTextInput';
import { Text } from '@/components/ui/AppText';
import { useKeyboardVisible } from '@/components/ui/keyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { Paperclip, Plus, Send, Smile } from 'lucide-react-native';

const QUICK_EMOJIS = ['👍', '😊', '🙏', '❤️', '🎉', '✅'] as const;

interface ChatComposerProps {
  text: string;
  onChangeText: (value: string) => void;
  onSend: () => void;
  onAttach?: () => void;
  sending: boolean;
  uploading?: boolean;
  canAttach?: boolean;
  disabled?: boolean;
}

export default function ChatComposer({
  text,
  onChangeText,
  onSend,
  onAttach,
  sending,
  uploading = false,
  canAttach = true,
  disabled = false,
}: ChatComposerProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const keyboardVisible = useKeyboardVisible();
  const [emojiOpen, setEmojiOpen] = useState(false);
  const sendDisabled = sending || !text.trim() || disabled;

  return (
    <View
      className="bg-white dark:bg-navy-dark"
      style={{ paddingBottom: keyboardVisible ? 0 : insets.bottom }}
    >
      <View className="bg-[#fbf7f2] px-3.5 pb-2 pt-2 dark:bg-navy-dark">
      {emojiOpen && !disabled ? (
        <View className="mb-2 flex-row items-center justify-around rounded-full border border-[#ebe3d8] bg-white px-3 py-1.5 dark:border-white/12 dark:bg-[#182034]">
          {QUICK_EMOJIS.map((emoji) => (
            <Pressable
              key={emoji}
              onPress={() => {
                onChangeText(`${text}${emoji}`);
                setEmojiOpen(false);
              }}
              accessibilityRole="button"
              className="h-9 w-9 items-center justify-center rounded-full active:bg-[#fdece1] dark:active:bg-white/10"
            >
              <Text className="text-lg">{emoji}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}

      <View className="flex-row items-center gap-1.5 rounded-[30px] border border-[#ebe3d8] bg-white px-2 py-1.5 dark:border-white/12 dark:bg-[#182034]">
        <Pressable
          onPress={onAttach}
          disabled={uploading || disabled}
          accessibilityRole="button"
          accessibilityLabel={t('Attach document')}
          className={`h-[38px] w-[38px] items-center justify-center rounded-full bg-[#fdece1] active:opacity-80 dark:bg-primary/20 ${
            canAttach ? '' : 'opacity-50'
          }`}
        >
          {uploading ? (
            <ActivityIndicator size="small" color="#ea580c" />
          ) : (
            <Plus size={19} strokeWidth={2.3} color="#ea580c" />
          )}
        </Pressable>

        <TextInput
          className="max-h-28 min-h-10 flex-1 px-2 py-2 text-[14px] text-navy dark:text-slate-100"
          placeholder={t('Type a message...')}
          placeholderTextColor="#94a3b8"
          value={text}
          onChangeText={onChangeText}
          multiline
          maxLength={2000}
          editable={!disabled}
        />

        {onAttach ? (
          <Pressable
            onPress={onAttach}
            disabled={uploading || disabled}
            accessibilityRole="button"
            accessibilityLabel={t('Attach document')}
            className="h-9 w-8 items-center justify-center rounded-full active:opacity-70"
          >
            <Paperclip size={18} strokeWidth={2} color="#64748b" />
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => setEmojiOpen((prev) => !prev)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Emoji"
          className="h-9 w-8 items-center justify-center rounded-full active:opacity-70"
        >
          <Smile
            size={19}
            strokeWidth={2}
            color={emojiOpen ? '#ea580c' : '#64748b'}
          />
        </Pressable>

        <Pressable
          onPress={onSend}
          disabled={sendDisabled}
          accessibilityRole="button"
          accessibilityLabel={t('Send')}
          className={`ml-0.5 h-10 w-10 items-center justify-center rounded-full ${
            sendDisabled ? 'bg-[#f26531]/45' : 'bg-[#f26531] active:opacity-85'
          }`}
        >
          {sending ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Send size={17} strokeWidth={2.2} color="#ffffff" />
          )}
        </Pressable>
      </View>
      </View>
    </View>
  );
}
