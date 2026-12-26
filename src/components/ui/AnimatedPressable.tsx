import React from 'react';
import {
  Pressable,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const ReanimatedPressable = Animated.createAnimatedComponent(Pressable);

interface AnimatedPressableProps extends Omit<PressableProps, 'style'> {
  scaleTo?: number;
  className?: string;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}

const PRESS_IN_EASING = Easing.out(Easing.cubic);
const PRESS_OUT_EASING = Easing.bezier(0.22, 1, 0.36, 1);

function AnimatedPressableComponent({
  scaleTo = 0.975,
  onPressIn,
  onPressOut,
  disabled,
  style,
  children,
  ...props
}: AnimatedPressableProps) {
  const scale = useSharedValue(1);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = (event: GestureResponderEvent) => {
    if (!disabled) {
      scale.value = withTiming(scaleTo, {
        duration: 90,
        easing: PRESS_IN_EASING,
      });
    }
    onPressIn?.(event);
  };

  const handlePressOut = (event: GestureResponderEvent) => {
    scale.value = withTiming(1, {
      duration: 150,
      easing: PRESS_OUT_EASING,
    });
    onPressOut?.(event);
  };

  return (
    <ReanimatedPressable
      disabled={disabled}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={[animatedStyle, style]}
      {...props}
    >
      {children}
    </ReanimatedPressable>
  );
}

export const AnimatedPressable = React.memo(AnimatedPressableComponent);
