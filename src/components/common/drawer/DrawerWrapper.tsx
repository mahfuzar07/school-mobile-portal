import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  useWindowDimensions,
  View,
} from 'react-native';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import AppMenuDrawer from './drawer-item/AppMenuDrawer';
import ChildSwitcherDrawer from './drawer-item/ChildSwitcherDrawer';

export default function DrawerWrapper() {
  const { isDrawerOpen, drawerType, closeDrawer } = useLayoutStore();
  const { width } = useWindowDimensions();
  const panelWidth = Math.min(width * 0.86, 360);
  const slideX = useRef(new Animated.Value(-panelWidth)).current;

  useEffect(() => {
    if (!isDrawerOpen || drawerType !== 'app-menu') return;
    slideX.setValue(-panelWidth);
    Animated.timing(slideX, {
      toValue: 0,
      duration: 230,
      useNativeDriver: true,
    }).start();
  }, [isDrawerOpen, drawerType, panelWidth, slideX]);

  if (!isDrawerOpen) return null;

  if (drawerType === 'app-menu') {
    return (
      <Modal
        visible={isDrawerOpen}
        transparent
        animationType="fade"
        onRequestClose={closeDrawer}
      >
        <View className="flex-1 flex-row bg-black/50">
          <Animated.View
            style={{
              width: panelWidth,
              height: '100%',
              transform: [{ translateX: slideX }],
            }}
          >
            <AppMenuDrawer />
          </Animated.View>
          <Pressable
            className="flex-1"
            onPress={closeDrawer}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
          />
        </View>
      </Modal>
    );
  }

  const renderBottomSheet = () => {
    switch (drawerType) {
      case 'child-switcher':
        return <ChildSwitcherDrawer />;
      default:
        return null;
    }
  };

  return (
    <Modal
      visible={isDrawerOpen}
      transparent
      animationType="slide"
      onRequestClose={closeDrawer}
    >
      <Pressable className="flex-1 justify-end bg-black/45" onPress={closeDrawer}>
        <Pressable onPress={(e) => e.stopPropagation()}>
          <View>{renderBottomSheet()}</View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
