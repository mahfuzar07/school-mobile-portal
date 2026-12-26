import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  type FlatListProps,
  type HostInstance,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewProps,
} from 'react-native';

type KeyboardAwareInputHandlers = Readonly<{
  handleFocus: (input: HostInstance) => void;
  handleBlur: (input: HostInstance) => void;
}>;

const KeyboardAwareContext = createContext<KeyboardAwareInputHandlers | null>(null);

export function useKeyboardAwareInput(): KeyboardAwareInputHandlers | null {
  return useContext(KeyboardAwareContext);
}

export function useKeyboardVisible(): boolean {
  const [visible, setVisible] = useState(() => {
    try {
      return Keyboard.isVisible();
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => setVisible(true));
    const hideSub = Keyboard.addListener(hideEvent, () => setVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  return visible;
}

export function assignRef<T>(
  ref: React.Ref<T> | React.ForwardedRef<T> | null | undefined,
  value: T | null,
) {
  if (typeof ref === 'function') {
    ref(value);
  } else if (ref && typeof ref === 'object') {
    (ref as React.MutableRefObject<T | null>).current = value;
  }
}

interface ScrollableLike {
  getNativeScrollRef?: () => ScrollableLike | null;
  measureInWindow?: (
    callback: (x: number, y: number, width: number, height: number) => void,
  ) => void;
  scrollTo?: (options: { x?: number; y?: number; animated?: boolean }) => void;
  scrollToOffset?: (options: { offset: number; animated?: boolean }) => void;
}

function resolveNativeScrollHost(node: unknown): ScrollableLike | null {
  let current = node as ScrollableLike | null;
  for (let depth = 0; depth < 4 && current; depth += 1) {
    if (typeof current.measureInWindow === 'function') return current;
    if (typeof current.getNativeScrollRef !== 'function') return null;
    const next = current.getNativeScrollRef();
    if (!next || next === current) return null;
    current = next;
  }
  return null;
}

function useKeyboardAwareScroller(
  ref: { current: unknown },
  options?: {
    onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
    onLayout?: (event: LayoutChangeEvent) => void;
  },
) {
  const focusedInputRef = useRef<HostInstance | null>(null);
  const scrollOffsetRef = useRef(0);
  const timersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach(clearTimeout);
    timersRef.current = [];
  }, []);

  const ensureFocusedVisible = useCallback(
    (animated = true) => {
      const input = focusedInputRef.current;
      const node = ref.current as ScrollableLike | null;
      if (!input || !node) return;

      const nativeScroll = resolveNativeScrollHost(node);
      if (!nativeScroll) return;
      if (typeof input.measureInWindow !== 'function') return;

      input.measureInWindow((_ix, iy, _iw, ih) => {
        if (focusedInputRef.current !== input) return;
        nativeScroll.measureInWindow?.((sx, sy, sw, sh) => {
          if (focusedInputRef.current !== input || !sw || !sh) return;

          const visibleTop = sy + 16;
          const visibleBottom = sy + sh - 24;
          let delta = 0;
          if (iy + ih > visibleBottom) {
            delta = iy + ih - visibleBottom + 12;
          } else if (iy < visibleTop) {
            delta = iy - visibleTop - 12;
          }
          if (Math.abs(delta) < 1) return;

          const nextOffset = Math.max(0, scrollOffsetRef.current + delta);
          if (Math.abs(nextOffset - scrollOffsetRef.current) < 1) return;
          scrollOffsetRef.current = nextOffset;

          if (typeof node.scrollToOffset === 'function') {
            node.scrollToOffset({ offset: nextOffset, animated });
          } else if (typeof node.scrollTo === 'function') {
            node.scrollTo({ y: nextOffset, animated });
          }
        });
      });
    },
    [ref],
  );

  const scheduleEnsure = useCallback(
    (delays: number[]) => {
      clearTimers();
      requestAnimationFrame(() => ensureFocusedVisible(true));
      timersRef.current = delays.map((delay) =>
        setTimeout(() => ensureFocusedVisible(true), delay),
      );
    },
    [clearTimers, ensureFocusedVisible],
  );

  const handleFocus = useCallback(
    (input: HostInstance) => {
      focusedInputRef.current = input;
      scheduleEnsure([80, 220, 420]);
    },
    [scheduleEnsure],
  );

  const handleBlur = useCallback((input: HostInstance) => {
    if (focusedInputRef.current === input) {
      focusedInputRef.current = null;
    }
  }, []);

  const handleScroll = useCallback(
    (event: NativeSyntheticEvent<NativeScrollEvent>) => {
      scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
      options?.onScroll?.(event);
    },
    [options],
  );

  const handleLayout = useCallback(
    (event: LayoutChangeEvent) => {
      options?.onLayout?.(event);
      if (Keyboard.isVisible()) {
        scheduleEnsure([40, 180]);
      }
    },
    [options, scheduleEnsure],
  );

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvent, () => {
      scheduleEnsure([60, 200, 420]);
    });
    const hideSub = Keyboard.addListener(hideEvent, clearTimers);
    return () => {
      showSub.remove();
      hideSub.remove();
      clearTimers();
    };
  }, [clearTimers, scheduleEnsure]);

  const handlers = useMemo(
    () => ({ handleFocus, handleBlur }),
    [handleBlur, handleFocus],
  );

  return { handlers, handleScroll, handleLayout };
}

export function KeyboardAwareView({
  style,
  ...props
}: React.ComponentProps<typeof KeyboardAvoidingView>) {
  return (
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={0}
      {...props}
      style={[{ flex: 1 }, style]}
    />
  );
}

type ScrollViewRef = React.ComponentRef<typeof ScrollView>;

export const KeyboardAwareScrollView = React.forwardRef<ScrollViewRef, ScrollViewProps>(
  function KeyboardAwareScrollView(
    {
      onScroll,
      onLayout,
      keyboardShouldPersistTaps = 'handled',
      scrollEventThrottle = 16,
      ...props
    },
    forwardedRef,
  ) {
    const innerRef = useRef<ScrollViewRef | null>(null);
    const setRef = useCallback(
      (node: ScrollViewRef | null) => {
        innerRef.current = node;
        assignRef(forwardedRef, node);
      },
      [forwardedRef],
    );
    const keyboard = useKeyboardAwareScroller(innerRef, { onScroll, onLayout });

    return (
      <KeyboardAwareContext.Provider value={keyboard.handlers}>
        <ScrollView
          {...props}
          ref={setRef}
          keyboardShouldPersistTaps={keyboardShouldPersistTaps}
          scrollEventThrottle={scrollEventThrottle}
          onScroll={keyboard.handleScroll}
          onLayout={keyboard.handleLayout}
        />
      </KeyboardAwareContext.Provider>
    );
  },
);

export function KeyboardAwareFlatList<ItemT = unknown>({
  onScroll,
  onLayout,
  keyboardShouldPersistTaps = 'handled',
  scrollEventThrottle = 16,
  ...props
}: FlatListProps<ItemT>) {
  const listRef = useRef<FlatList<ItemT> | null>(null);
  const keyboard = useKeyboardAwareScroller(listRef, { onScroll, onLayout });

  return (
    <KeyboardAwareContext.Provider value={keyboard.handlers}>
      <FlatList
        {...props}
        ref={listRef}
        keyboardShouldPersistTaps={keyboardShouldPersistTaps}
        scrollEventThrottle={scrollEventThrottle}
        onScroll={keyboard.handleScroll}
        onLayout={keyboard.handleLayout}
      />
    </KeyboardAwareContext.Provider>
  );
}
