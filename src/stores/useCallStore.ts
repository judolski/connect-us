import { create } from "zustand";

export type CallType = "audio" | "video";
export type CallState = "idle" | "calling" | "ringing" | "connected";

export interface CallPeer {
  id: string;
  firstName: string;
  lastName: string;
  profileImage?: string | null;
}

interface CallStoreState {
  callState: CallState;
  callType: CallType;
  peer: CallPeer | null;
  incomingOffer: RTCSessionDescriptionInit | null;
  isMuted: boolean;
  isCameraOff: boolean;
  callStartTime: number | null;

  startOutgoingCall: (peer: CallPeer, callType: CallType) => void;
  receiveIncomingCall: (
    peer: CallPeer,
    callType: CallType,
    offer: RTCSessionDescriptionInit
  ) => void;
  setConnected: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  resetCall: () => void;
}

export const useCallStore = create<CallStoreState>((set) => ({
  callState: "idle",
  callType: "audio",
  peer: null,
  incomingOffer: null,
  isMuted: false,
  isCameraOff: false,
  callStartTime: null,

  startOutgoingCall: (peer, callType) =>
    set({
      callState: "calling",
      callType,
      peer,
      incomingOffer: null,
      isMuted: false,
      isCameraOff: callType === "audio",
      callStartTime: null,
    }),

  receiveIncomingCall: (peer, callType, offer) =>
    set({
      callState: "ringing",
      callType,
      peer,
      incomingOffer: offer,
      isMuted: false,
      isCameraOff: callType === "audio",
      callStartTime: null,
    }),

  setConnected: () =>
    set({
      callState: "connected",
      callStartTime: Date.now(),
    }),

  toggleMute: () => set((s) => ({ isMuted: !s.isMuted })),
  toggleCamera: () => set((s) => ({ isCameraOff: !s.isCameraOff })),

  resetCall: () =>
    set({
      callState: "idle",
      callType: "audio",
      peer: null,
      incomingOffer: null,
      isMuted: false,
      isCameraOff: false,
      callStartTime: null,
    }),
}));
