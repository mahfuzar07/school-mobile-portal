import React from 'react';
import { View, type ViewProps } from 'react-native';
import { CARD_SHADOW } from '@/theme/designSystem';

interface AppCardProps extends ViewProps {
  className?: string;
}

export function AppCard({ className = '', style, children, ...props }: AppCardProps) {
  return (
    <View
      className={`rounded-[20px] border border-canvas-border bg-canvas-card p-4 dark:border-white/10 dark:bg-[#182034] ${className}`}
      style={[CARD_SHADOW.subtle, style]}
      {...props}
    >
      {children}
    </View>
  );
}
