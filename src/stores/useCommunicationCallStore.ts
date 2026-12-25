import { create } from 'zustand';
import type { MediaStream } from 'react-native-webrtc';
import type {
  CommunicationCallView,
  CommunicationIceServer,
} from '@/types/communication';

export type CommunicationCallUiStatus =
  | 'idle'
  | 'incoming'
  | 'outgoing'
  | 'connecting'
  | 'active';

export interface CommunicationCallUiState {
  status: CommunicationCallUiStatus;
  call: CommunicationCallView | null;
  iceServers: CommunicationIceServer[];
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  muted: boolean;
  speakerOn: boolean;
  cameraOn: boolean;
  remoteMuted: boolean;
  remoteCameraOn: boolean;
  connectedAt: number | null;
  error: string | null;
  notice: string | null;
  reset: () => void;
}

const initialState = {
  status: 'idle' as CommunicationCallUiStatus,
  call: null as CommunicationCallView | null,
  iceServers: [] as CommunicationIceServer[],
  localStream: null as MediaStream | null,
  remoteStream: null as MediaStream | null,
  muted: false,
  speakerOn: false,
  cameraOn: true,
  remoteMuted: false,
  remoteCameraOn: true,
  connectedAt: null as number | null,
  error: null as string | null,
  notice: null as string | null,
};

export const useCommunicationCallStore = create<CommunicationCallUiState>(
  (set) => ({
    ...initialState,
    reset: () => set({ ...initialState }),
  }),
);
