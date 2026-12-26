import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { KeyboardAwareView } from '@/components/ui/keyboard';
import { useLayoutStore } from '@/stores/global/useLayoutStore';
import NoticeDetailModal from './modal-item/NoticeDetailModal';
import ChangePasswordModal from './modal-item/ChangePasswordModal';

export default function ModalWrapper() {
  const { isModalOpen, modalType, modalDismissible, closeModal } =
    useLayoutStore();

  if (!isModalOpen) return null;

  const renderContent = () => {
    switch (modalType) {
      case 'notice-detail':
        return <NoticeDetailModal />;
      case 'change-password':
        return <ChangePasswordModal />;
      default:
        return null;
    }
  };

  return (
    <Modal
      visible={isModalOpen}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (modalDismissible) closeModal();
      }}
    >
      <KeyboardAwareView className="flex-1 bg-black/50">
        <Pressable
          className="flex-1 items-center justify-center px-5"
          onPress={() => {
            if (modalDismissible) closeModal();
          }}
        >
          <Pressable onPress={(e) => e.stopPropagation()} className="w-full items-center">
            <View className="w-full items-center">{renderContent()}</View>
          </Pressable>
        </Pressable>
      </KeyboardAwareView>
    </Modal>
  );
}
