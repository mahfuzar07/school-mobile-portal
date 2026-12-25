import React from 'react';
import { View, type ViewProps } from 'react-native';

interface AppCardProps extends ViewProps {
  className?: string;
}

export function AppCard({ className = '', children, ...props }: AppCardProps) {
  return (
    <View
      className={`rounded-3xl border border-canvas-border bg-canvas-card p-4 shadow-sm shadow-black/5 dark:border-white/10 dark:bg-navy-card ${className}`}
      {...props}
    >
      {children}
    </View>
  );
}
