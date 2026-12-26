import React from 'react';
import { Text as RNText, type TextProps } from 'react-native';

export const AppText = React.forwardRef<
  React.ComponentRef<typeof RNText>,
  TextProps
>(function AppText({ style, ...props }, ref) {
  return (
    <RNText
      {...props}
      ref={ref}
      style={[{ fontFamily: 'Inter' }, style]}
    />
  );
});

export const Text = AppText;
