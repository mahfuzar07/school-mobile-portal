import React, { useCallback, useRef } from 'react';
import { TextInput as RNTextInput, type TextInputProps } from 'react-native';
import { assignRef, useKeyboardAwareInput } from './keyboard';

type TextInputRef = React.ComponentRef<typeof RNTextInput>;

export const AppTextInput = React.forwardRef<TextInputRef, TextInputProps>(
  function AppTextInput({ style, onFocus, onBlur, ...props }, forwardedRef) {
    const innerRef = useRef<TextInputRef | null>(null);
    const keyboardAware = useKeyboardAwareInput();

    const setRef = useCallback(
      (node: TextInputRef | null) => {
        innerRef.current = node;
        assignRef(forwardedRef, node);
      },
      [forwardedRef],
    );

    return (
      <RNTextInput
        {...props}
        ref={setRef}
        style={[{ fontFamily: 'Inter' }, style]}
        onFocus={(event) => {
          if (innerRef.current) keyboardAware?.handleFocus(innerRef.current);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          if (innerRef.current) keyboardAware?.handleBlur(innerRef.current);
          onBlur?.(event);
        }}
      />
    );
  },
);

export const TextInput = AppTextInput;
