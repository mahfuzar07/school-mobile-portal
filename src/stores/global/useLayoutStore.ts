import { create } from 'zustand';

interface ModalConfig<T = unknown> {
  modalType: string;
  modalData?: T;
  onClose?: () => void;
  onConfirm?: (data?: T) => void;
  dismissible?: boolean;
}

interface DrawerConfig<T = unknown> {
  drawerType: string;
  drawerData?: T;
  onClose?: () => void;
}

interface ToastConfig {
  message: string;
  type?: 'success' | 'error' | 'info' | 'warning';
  duration?: number;
}

interface LayoutState {
  isModalOpen: boolean;
  modalType: string;
  modalData: unknown;
  modalOnClose?: () => void;
  modalOnConfirm?: (data?: unknown) => void;
  modalDismissible: boolean;
  modalHistory: ModalConfig[];

  isDrawerOpen: boolean;
  drawerType: string;
  drawerData: unknown;
  drawerOnClose?: () => void;
  drawerHistory: DrawerConfig[];

  isLoading: boolean;
  loadingMessage?: string;
  toast: ToastConfig | null;

  openModal: <T = unknown>(config: ModalConfig<T>) => void;
  closeModal: () => void;
  confirmModal: (data?: unknown) => void;
  pushModal: <T = unknown>(config: ModalConfig<T>) => void;
  popModal: () => void;

  openDrawer: <T = unknown>(config: DrawerConfig<T>) => void;
  closeDrawer: () => void;
  pushDrawer: <T = unknown>(config: DrawerConfig<T>) => void;
  popDrawer: () => void;

  setLoading: (loading: boolean, message?: string) => void;
  showToast: (config: ToastConfig) => void;
  clearToast: () => void;
}

export const useLayoutStore = create<LayoutState>((set, get) => ({
  isModalOpen: false,
  modalType: '',
  modalData: null,
  modalOnClose: undefined,
  modalOnConfirm: undefined,
  modalDismissible: true,
  modalHistory: [],

  isDrawerOpen: false,
  drawerType: '',
  drawerData: null,
  drawerOnClose: undefined,
  drawerHistory: [],

  isLoading: false,
  loadingMessage: undefined,
  toast: null,

  openModal: (config) =>
    set({
      isModalOpen: true,
      modalType: config.modalType,
      modalData: config.modalData ?? null,
      modalOnClose: config.onClose,
      modalOnConfirm: config.onConfirm as ((data?: unknown) => void) | undefined,
      modalDismissible: config.dismissible ?? true,
    }),

  closeModal: () => {
    const { modalOnClose } = get();
    set({
      isModalOpen: false,
      modalType: '',
      modalData: null,
      modalOnClose: undefined,
      modalOnConfirm: undefined,
      modalHistory: [],
    });
    modalOnClose?.();
  },

  confirmModal: (data) => {
    const { modalOnConfirm, closeModal } = get();
    modalOnConfirm?.(data);
    closeModal();
  },

  pushModal: (config) => {
    const { modalType, modalData, modalOnClose, modalOnConfirm, modalDismissible, modalHistory } =
      get();
    const prev: ModalConfig[] = modalType
      ? [...modalHistory, { modalType, modalData, onClose: modalOnClose, onConfirm: modalOnConfirm, dismissible: modalDismissible }]
      : modalHistory;
    set({
      isModalOpen: true,
      modalType: config.modalType,
      modalData: config.modalData ?? null,
      modalOnClose: config.onClose,
      modalOnConfirm: config.onConfirm as ((data?: unknown) => void) | undefined,
      modalDismissible: config.dismissible ?? true,
      modalHistory: prev,
    });
  },

  popModal: () => {
    const { modalHistory, closeModal } = get();
    if (!modalHistory.length) {
      closeModal();
      return;
    }
    const previous = modalHistory[modalHistory.length - 1];
    set({
      isModalOpen: true,
      modalType: previous.modalType,
      modalData: previous.modalData ?? null,
      modalOnClose: previous.onClose,
      modalOnConfirm: previous.onConfirm,
      modalDismissible: previous.dismissible ?? true,
      modalHistory: modalHistory.slice(0, -1),
    });
  },

  openDrawer: (config) =>
    set({
      isDrawerOpen: true,
      drawerType: config.drawerType,
      drawerData: config.drawerData ?? null,
      drawerOnClose: config.onClose,
    }),

  closeDrawer: () => {
    const { drawerOnClose } = get();
    set({
      isDrawerOpen: false,
      drawerType: '',
      drawerData: null,
      drawerOnClose: undefined,
      drawerHistory: [],
    });
    drawerOnClose?.();
  },

  pushDrawer: (config) => {
    const { drawerType, drawerData, drawerOnClose, drawerHistory } = get();
    const prev: DrawerConfig[] = drawerType
      ? [...drawerHistory, { drawerType, drawerData, onClose: drawerOnClose }]
      : drawerHistory;
    set({
      isDrawerOpen: true,
      drawerType: config.drawerType,
      drawerData: config.drawerData ?? null,
      drawerOnClose: config.onClose,
      drawerHistory: prev,
    });
  },

  popDrawer: () => {
    const { drawerHistory, closeDrawer } = get();
    if (!drawerHistory.length) {
      closeDrawer();
      return;
    }
    const previous = drawerHistory[drawerHistory.length - 1];
    set({
      isDrawerOpen: true,
      drawerType: previous.drawerType,
      drawerData: previous.drawerData ?? null,
      drawerOnClose: previous.onClose,
      drawerHistory: drawerHistory.slice(0, -1),
    });
  },

  setLoading: (isLoading, loadingMessage) => set({ isLoading, loadingMessage }),

  showToast: (toast) => set({ toast }),

  clearToast: () => set({ toast: null }),
}));
