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
  callId: string | null;
  callState: CallState;
  callType: CallType;
  isCaller: boolean;
  peer: CallPeer | null;
  incomingOffer: RTCSessionDescriptionInit | null;
  isMuted: boolean;
  isCameraOff: boolean;
  callStartTime: number | null;

  startOutgoingCall: (peer: CallPeer, callType: CallType) => void;
  receiveIncomingCall: (
    peer: CallPeer,
    callType: CallType,
    offer: RTCSessionDescriptionInit,
    callId?: string | null
  ) => void;
  setConnected: () => void;
  toggleMute: () => void;
  toggleCamera: () => void;
  resetCall: () => void;
}

export const useCallStore = create<CallStoreState>((set) => ({
  callId: null,
  callState: "idle",
  callType: "audio",
  isCaller: false,
  peer: null,
  incomingOffer: null,
  isMuted: false,
  isCameraOff: false,
  callStartTime: null,

  startOutgoingCall: (peer, callType) =>
    set({
      callId: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      callState: "calling",
      callType,
      isCaller: true,
      peer,
      incomingOffer: null,
      isMuted: false,
      isCameraOff: callType === "audio",
      callStartTime: null,
    }),

  receiveIncomingCall: (peer, callType, offer, callId = null) =>
    set({
      callId: callId ?? `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      callState: "ringing",
      callType,
      isCaller: false,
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
      callId: null,
      callState: "idle",
      callType: "audio",
      isCaller: false,
      peer: null,
      incomingOffer: null,
      isMuted: false,
      isCameraOff: false,
      callStartTime: null,
    }),
}));
