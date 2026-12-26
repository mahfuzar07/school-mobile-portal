import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import AppMenuDrawer from './drawer-item/AppMenuDrawer';
import ChildSwitcherDrawer from './drawer-item/ChildSwitcherDrawer';

const OPEN_EASING = Easing.bezier(0.22, 1, 0.36, 1);
const CLOSE_EASING = Easing.bezier(0.4, 0, 1, 1);

export default function DrawerWrapper() {
  const { isDrawerOpen, drawerType, closeDrawer } = useLayoutStore();
  const { width, height } = useWindowDimensions();
  const panelWidth = Math.min(width * 0.84, 348);
  const sheetHeight = Math.min(height * 0.58, 440);

  const [mounted, setMounted] = useState(isDrawerOpen);
  const [renderedType, setRenderedType] = useState(drawerType);

  const slideX = useRef(new Animated.Value(-panelWidth)).current;
  const sheetY = useRef(new Animated.Value(sheetHeight)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isDrawerOpen && drawerType) {
      setRenderedType(drawerType);
      setMounted(true);

      if (drawerType === 'app-menu') {
        slideX.setValue(-panelWidth);
        backdropOpacity.setValue(0);
        Animated.parallel([
          Animated.timing(slideX, {
            toValue: 0,
            duration: 280,
            easing: OPEN_EASING,
            useNativeDriver: true,
          }),
          Animated.timing(backdropOpacity, {
            toValue: 1,
            duration: 240,
            easing: OPEN_EASING,
            useNativeDriver: true,
          }),
        ]).start();
      } else {
        sheetY.setValue(sheetHeight);
        backdropOpacity.setValue(0);
        Animated.parallel([
          Animated.timing(sheetY, {
            toValue: 0,
            duration: 270,
            easing: OPEN_EASING,
            useNativeDriver: true,
          }),
          Animated.timing(backdropOpacity, {
            toValue: 1,
            duration: 220,
            easing: OPEN_EASING,
            useNativeDriver: true,
          }),
        ]).start();
      }
      return;
    }

    if (!mounted) return;

    if (renderedType === 'app-menu') {
      Animated.parallel([
        Animated.timing(slideX, {
          toValue: -panelWidth,
          duration: 220,
          easing: CLOSE_EASING,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 200,
          easing: CLOSE_EASING,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    } else {
      Animated.parallel([
        Animated.timing(sheetY, {
          toValue: sheetHeight,
          duration: 210,
          easing: CLOSE_EASING,
          useNativeDriver: true,
        }),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 190,
          easing: CLOSE_EASING,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [
    isDrawerOpen,
    drawerType,
    mounted,
    renderedType,
    panelWidth,
    sheetHeight,
    slideX,
    sheetY,
    backdropOpacity,
  ]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > Math.abs(gesture.dy) && gesture.dx < -10,
        onPanResponderMove: (_, gesture) => {
          const clamped = Math.min(0, Math.max(-panelWidth, gesture.dx));
          slideX.setValue(clamped);
          backdropOpacity.setValue(Math.max(0, 1 + clamped / panelWidth));
        },
        onPanResponderRelease: (_, gesture) => {
          const shouldClose =
            gesture.dx < -panelWidth * 0.28 || gesture.vx < -0.55;
          if (shouldClose) {
            closeDrawer();
          } else {
            Animated.parallel([
              Animated.spring(slideX, {
                toValue: 0,
                bounciness: 0,
                speed: 22,
                useNativeDriver: true,
              }),
              Animated.timing(backdropOpacity, {
                toValue: 1,
                duration: 160,
                easing: OPEN_EASING,
                useNativeDriver: true,
              }),
            ]).start();
          }
        },
      }),
    [panelWidth, slideX, backdropOpacity, closeDrawer],
  );

  if (!mounted) return null;

  if (renderedType === 'app-menu') {
    return (
      <Modal
        visible={mounted}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={closeDrawer}
      >
        <View className="flex-1 flex-row">
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(15, 23, 42, 0.52)',
              opacity: backdropOpacity,
            }}
          >
            <Pressable
              className="flex-1"
              onPress={closeDrawer}
              accessibilityRole="button"
              accessibilityLabel="Close menu"
            />
          </Animated.View>

          <Animated.View
            {...panResponder.panHandlers}
            style={{
              width: panelWidth,
              height: '100%',
              transform: [{ translateX: slideX }],
              shadowColor: '#000000',
              shadowOpacity: 0.28,
              shadowRadius: 24,
              shadowOffset: { width: 10, height: 0 },
              elevation: 20,
            }}
            className="overflow-hidden rounded-r-[32px]"
          >
            <AppMenuDrawer />
          </Animated.View>
        </View>
      </Modal>
    );
  }

  return (
    <Modal
      visible={mounted}
      transparent
      statusBarTranslucent
      animationType="none"
      onRequestClose={closeDrawer}
    >
      <View className="flex-1 justify-end">
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.48)',
            opacity: backdropOpacity,
          }}
        >
          <Pressable
            className="flex-1"
            onPress={closeDrawer}
            accessibilityRole="button"
            accessibilityLabel="Close drawer"
          />
        </Animated.View>

        <Animated.View
          style={{
            transform: [{ translateY: sheetY }],
          }}
        >
          {renderedType === 'child-switcher' ? <ChildSwitcherDrawer /> : null}
        </Animated.View>
      </View>
    </Modal>
  );
}
