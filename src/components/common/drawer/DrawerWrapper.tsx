import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import ChildSwitcherDrawer from './drawer-item/ChildSwitcherDrawer';

export default function DrawerWrapper() {
  const { isDrawerOpen, drawerType, closeDrawer } = useLayoutStore();

  if (!isDrawerOpen) return null;

  const renderContent = () => {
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
          <View>{renderContent()}</View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
