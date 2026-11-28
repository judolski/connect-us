"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
} from "lucide-react";
import api from "@/lib/axios";
import { useAuthStore } from "@/stores/authStore";
import { useCallStore } from "@/stores/useCallStore";
import {
  startRingtone,
  stopRingtone,
  showIncomingCallNotification,
} from "@/utils/notification";
import { toast } from "@/components/ui/Toast";

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:stun2.l.google.com:19302" },
  ],
};

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function CallManager() {
  const authData = useAuthStore((s) => s.authDataValue);
  const {
    callState,
    callType,
    peer,
    incomingOffer,
    isMuted,
    isCameraOff,
    callStartTime,
    receiveIncomingCall,
    setConnected,
    toggleMute,
    toggleCamera,
    resetCall,
  } = useCallStore();

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const callTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeCallInitiatedRef = useRef<boolean>(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);

  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [hasRemoteStream, setHasRemoteStream] = useState(false);
  const callLoggedRef = useRef<boolean>(false);
  const endedCallIdsRef = useRef<Set<string>>(new Set());

  // Helper to log finished / missed call to the chat
  const logCallMessage = useCallback(
    async (targetPeer: any, finalCallType: "audio" | "video", durationSec: number, status: "completed" | "missed" | "declined") => {
      if (callLoggedRef.current || !authData || !targetPeer?.id) return;
      callLoggedRef.current = true;

      try {
        let msgText = "";
        const callTypeName = finalCallType === "video" ? "Video call" : "Voice call";
        if (status === "completed") {
          const durationFormatted = formatDuration(durationSec);
          msgText = `📞 ${callTypeName} · ${durationFormatted}`;
        } else if (status === "declined") {
          msgText = `📞 Declined ${callTypeName.toLowerCase()}`;
        } else {
          msgText = `📞 Missed ${callTypeName.toLowerCase()}`;
        }

        await api.post("/api/messages", {
          senderId: authData.id,
          receiverId: targetPeer.id,
          message: msgText,
          attachments: [],
        });
      } catch {
        // Logging failure shouldn't break the UI
      }
    },
    [authData]
  );

  const cleanupMediaAndPeer = useCallback(() => {
    stopRingtone();
    if (callTimeoutRef.current) {
      clearTimeout(callTimeoutRef.current);
      callTimeoutRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {}
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      localStreamRef.current = null;
    }
    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      remoteStreamRef.current = null;
    }
    pendingIceRef.current = [];
    callLoggedRef.current = false;
    activeCallInitiatedRef.current = false;
    setHasRemoteStream(false);
    setElapsedSeconds(0);
  }, []);

  const sendSignal = useCallback(
    async (
      targetUserId: string,
      type:
        | "call-offer"
        | "call-answer"
        | "ice-candidate"
        | "call-reject"
        | "call-end",
      signalCallType: "audio" | "video",
      payload?: any,
      signalCallId?: string | null
    ) => {
      try {
        await api.post("/api/calls/signal", {
          targetUserId,
          type,
          callType: signalCallType,
          callId: signalCallId ?? useCallStore.getState().callId,
          payload,
          callerInfo:
            type === "call-offer" && authData
              ? {
                  id: authData.id,
                  firstName: authData.firstName,
                  lastName: authData.lastName,
                  profileImage: authData.profileImage ?? null,
                }
              : undefined,
        });
      } catch (err: any) {
        if (type === "call-offer") {
          const msg =
            err?.response?.data?.message || "Unable to place call";
          toast.error(msg);
          cleanupMediaAndPeer();
          resetCall();
        }
      }
    },
    [authData, cleanupMediaAndPeer, resetCall]
  );

  const createPeerConnection = useCallback(
    (targetUserId: string, activeCallType: "audio" | "video") => {
      const pc = new RTCPeerConnection(ICE_SERVERS);
      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          remoteStream.addTrack(track);
        });
        if (!event.streams[0] && event.track) {
          remoteStream.addTrack(event.track);
        }
        setHasRemoteStream(true);
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal(
            targetUserId,
            "ice-candidate",
            activeCallType,
            event.candidate.toJSON()
          );
        }
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "closed"
        ) {
          cleanupMediaAndPeer();
          resetCall();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [cleanupMediaAndPeer, resetCall, sendSignal]
  );

  const flushPendingIce = useCallback(async () => {
    const pc = pcRef.current;
    if (!pc || !pc.remoteDescription) return;
    while (pendingIceRef.current.length > 0) {
      const candidate = pendingIceRef.current.shift();
      if (candidate) {
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {}
      }
    }
  }, []);

  // Outgoing call setup when callState transitions to "calling"
  useEffect(() => {
    if (callState !== "calling" || !peer || activeCallInitiatedRef.current) {
      return;
    }

    activeCallInitiatedRef.current = true;
    let cancelled = false;
    const currentCallId = useCallStore.getState().callId;

    const isStillActive = () =>
      !cancelled &&
      useCallStore.getState().callState === "calling" &&
      useCallStore.getState().callId === currentCallId &&
      !(currentCallId && endedCallIdsRef.current.has(currentCallId));

    const startCall = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
          video: callType === "video",
        });

        if (!isStillActive()) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        localStreamRef.current = stream;
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
        }

        const pc = createPeerConnection(peer.id, callType);
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        if (!isStillActive()) {
          cleanupMediaAndPeer();
          return;
        }

        await sendSignal(peer.id, "call-offer", callType, offer, currentCallId);

        if (!isStillActive()) {
          return;
        }

        // Auto-cancel after 45s if unanswered
        callTimeoutRef.current = setTimeout(() => {
          const latest = useCallStore.getState();
          if (latest.callState === "calling" && latest.callId === currentCallId) {
            if (currentCallId) {
              endedCallIdsRef.current.add(currentCallId);
            }
            sendSignal(peer.id, "call-end", callType, undefined, currentCallId);
            if (latest.isCaller) {
              logCallMessage(peer, callType, 0, "missed");
            }
            toast.info("No answer");
            cleanupMediaAndPeer();
            resetCall();
          }
        }, 45000);
      } catch {
        if (!isStillActive()) return;
        toast.error(
          callType === "video"
            ? "Could not access camera or microphone"
            : "Could not access microphone"
        );
        cleanupMediaAndPeer();
        resetCall();
      }
    };

    startCall();

    return () => {
      cancelled = true;
    };
  }, [
    callState,
    callType,
    peer,
    createPeerConnection,
    sendSignal,
    cleanupMediaAndPeer,
    resetCall,
    logCallMessage,
  ]);

  // Listen for Pusher call-signal events forwarded by useGlobalUnreadSync
  useEffect(() => {
    const handleSignal = async (e: Event) => {
      const data = (e as CustomEvent).detail;
      if (!data || !data.type) return;

      const state = useCallStore.getState();

      if (data.type === "call-offer") {
        // Ignore offers for calls that have already ended/cancelled
        if (data.callId && endedCallIdsRef.current.has(data.callId)) {
          return;
        }

        // Busy if already in another call
        if (state.callState !== "idle") {
          sendSignal(
            data.senderId,
            "call-reject",
            data.callType || "audio",
            { reason: "busy" },
            data.callId
          );
          return;
        }

        const caller = data.callerInfo || {
          id: data.senderId,
          firstName: "Incoming",
          lastName: "Caller",
        };
        receiveIncomingCall(
          {
            id: String(caller.id || data.senderId),
            firstName: caller.firstName || "User",
            lastName: caller.lastName || "",
            profileImage: caller.profileImage ?? null,
          },
          data.callType === "video" ? "video" : "audio",
          data.payload,
          data.callId
        );

        startRingtone();
        if (typeof document !== "undefined" && document.hidden) {
          showIncomingCallNotification(
            `${caller.firstName || ""} ${caller.lastName || ""}`.trim(),
            data.callType === "video" ? "video" : "audio"
          );
        }
        return;
      }

      if (data.type === "call-answer") {
        if (data.callId && state.callId && data.callId !== state.callId) {
          return;
        }
        if (
          state.callState !== "calling" ||
          (state.callId && endedCallIdsRef.current.has(state.callId))
        ) {
          return;
        }
        if (callTimeoutRef.current) {
          clearTimeout(callTimeoutRef.current);
          callTimeoutRef.current = null;
        }
        const pc = pcRef.current;
        if (pc && data.payload) {
          try {
            await pc.setRemoteDescription(
              new RTCSessionDescription(data.payload)
            );
            await flushPendingIce();
            setConnected();
          } catch {}
        }
        return;
      }

      if (data.type === "ice-candidate") {
        if (data.callId && state.callId && data.callId !== state.callId) {
          return;
        }
        if (!data.payload) return;
        const pc = pcRef.current;
        if (pc && pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(data.payload));
          } catch {}
        } else {
          pendingIceRef.current.push(data.payload);
        }
        return;
      }

      if (data.type === "call-reject") {
        if (data.callId) {
          endedCallIdsRef.current.add(data.callId);
        }
        if (data.callId && state.callId && data.callId !== state.callId) {
          return;
        }
        const reason = data.payload?.reason;
        toast.info(reason === "busy" ? "User is busy on another call" : "Call declined");
        if (state.isCaller && state.peer) {
          logCallMessage(state.peer, data.callType || state.callType || "audio", 0, "declined");
        }
        cleanupMediaAndPeer();
        resetCall();
        return;
      }

      if (data.type === "call-end") {
        if (data.callId) {
          endedCallIdsRef.current.add(data.callId);
        }
        if (
          state.callState !== "idle" &&
          (!data.callId || !state.callId || data.callId === state.callId)
        ) {
          toast.info("Call ended");
          if (state.isCaller && state.peer) {
            if (state.callState === "connected" && state.callStartTime) {
              const finalDur = Math.max(1, Math.floor((Date.now() - state.callStartTime) / 1000));
              logCallMessage(state.peer, data.callType || state.callType || "audio", finalDur, "completed");
            } else if (state.callState === "calling") {
              logCallMessage(state.peer, data.callType || state.callType || "audio", 0, "missed");
            }
          }
          cleanupMediaAndPeer();
          resetCall();
        }
      }
    };

    window.addEventListener("connectus-call-signal", handleSignal);
    return () => {
      window.removeEventListener("connectus-call-signal", handleSignal);
    };
  }, [
    receiveIncomingCall,
    setConnected,
    sendSignal,
    flushPendingIce,
    cleanupMediaAndPeer,
    resetCall,
    logCallMessage,
  ]);

  // Bind streams to video/audio elements whenever callState or remoteStream changes
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteStreamRef.current;
    }
  }, [callState, callType, hasRemoteStream]);

  // Call duration timer
  useEffect(() => {
    if (callState !== "connected" || !callStartTime) return;
    const interval = setInterval(() => {
      setElapsedSeconds(Math.floor((Date.now() - callStartTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [callState, callStartTime]);

  const handleAcceptCall = async () => {
    const activeCallId = useCallStore.getState().callId;
    if (!peer || !incomingOffer) return;
    if (activeCallId && endedCallIdsRef.current.has(activeCallId)) {
      cleanupMediaAndPeer();
      resetCall();
      return;
    }
    stopRingtone();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === "video",
      });

      const latest = useCallStore.getState();
      if (
        latest.callState !== "ringing" ||
        latest.callId !== activeCallId ||
        (activeCallId && endedCallIdsRef.current.has(activeCallId))
      ) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      localStreamRef.current = stream;
      const pc = createPeerConnection(peer.id, callType);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      await pc.setRemoteDescription(new RTCSessionDescription(incomingOffer));
      await flushPendingIce();

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      const postAnswerState = useCallStore.getState();
      if (
        postAnswerState.callState !== "ringing" ||
        postAnswerState.callId !== activeCallId ||
        (activeCallId && endedCallIdsRef.current.has(activeCallId))
      ) {
        cleanupMediaAndPeer();
        return;
      }

      await sendSignal(peer.id, "call-answer", callType, answer, activeCallId);
      setConnected();
    } catch {
      toast.error(
        callType === "video"
          ? "Could not access camera or microphone"
          : "Could not access microphone"
      );
      sendSignal(peer.id, "call-reject", callType, { reason: "media-error" }, activeCallId);
      cleanupMediaAndPeer();
      resetCall();
    }
  };

  const handleDeclineCall = () => {
    const currentState = useCallStore.getState();
    if (currentState.callId) {
      endedCallIdsRef.current.add(currentState.callId);
    }
    if (currentState.peer) {
      sendSignal(
        currentState.peer.id,
        "call-reject",
        currentState.callType,
        { reason: "declined" },
        currentState.callId
      );
    }
    cleanupMediaAndPeer();
    resetCall();
  };

  const handleEndCall = () => {
    const currentState = useCallStore.getState();
    if (currentState.callId) {
      endedCallIdsRef.current.add(currentState.callId);
    }
    if (currentState.peer) {
      sendSignal(
        currentState.peer.id,
        "call-end",
        currentState.callType,
        undefined,
        currentState.callId
      );
      if (currentState.isCaller) {
        if (currentState.callState === "connected" && currentState.callStartTime) {
          const finalDur = Math.max(
            1,
            Math.floor((Date.now() - currentState.callStartTime) / 1000)
          );
          logCallMessage(currentState.peer, currentState.callType, finalDur, "completed");
        } else if (currentState.callState === "calling") {
          logCallMessage(currentState.peer, currentState.callType, 0, "missed");
        }
      }
    }
    cleanupMediaAndPeer();
    resetCall();
  };

  const handleToggleMute = () => {
    const nextMuted = !isMuted;
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    toggleMute();
  };

  const handleToggleCamera = () => {
    const nextOff = !isCameraOff;
    localStreamRef.current?.getVideoTracks().forEach((track) => {
      track.enabled = !nextOff;
    });
    toggleCamera();
  };

  if (callState === "idle" || !peer) return null;

  const peerName = `${peer.firstName} ${peer.lastName}`.trim();
  const peerInitials =
    `${peer.firstName?.[0] || ""}${peer.lastName?.[0] || ""}`.toUpperCase() ||
    "U";

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-xl flex flex-col items-center justify-between text-white select-none">
      {/* Hidden audio element for voice calls */}
      {callType === "audio" && (
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
      )}

      {/* Remote Video (full-screen background during video call) */}
      {callType === "video" && (
        <video
          ref={remoteVideoRef}
          autoPlay
          playsInline
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            callState === "connected" && hasRemoteStream
              ? "opacity-100"
              : "opacity-0"
          }`}
        />
      )}

      {/* Local Video PiP */}
      {callType === "video" && callState !== "ringing" && (
        <div className="absolute top-5 right-4 sm:top-6 sm:right-6 z-20 w-28 h-40 sm:w-36 sm:h-48 rounded-2xl overflow-hidden bg-slate-900 border-2 border-white/25 shadow-2xl">
          <video
            ref={localVideoRef}
            autoPlay
            playsInline
            muted
            className={`w-full h-full object-cover scale-x-[-1] ${
              isCameraOff ? "hidden" : "block"
            }`}
          />
          {isCameraOff && (
            <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 text-xs gap-1">
              <VideoOff className="w-5 h-5" />
              <span>Camera off</span>
            </div>
          )}
        </div>
      )}

      {/* Top Status Pill */}
      <div className="relative z-10 pt-8 sm:pt-10 px-4 flex flex-col items-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-medium text-white/90 border border-white/15">
          {callType === "video" ? (
            <Video className="w-3.5 h-3.5 text-indigo-300" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
          )}
          {callType === "video" ? "Video Call" : "Voice Call"}
        </span>
      </div>

      {/* Center Peer Avatar & Status (shown in audio calls, or before video connects) */}
      {(callType === "audio" || callState !== "connected") && (
        <div className="relative z-10 flex flex-col items-center text-center px-6">
          <div className="relative mb-5">
            {(callState === "calling" || callState === "ringing") && (
              <>
                <span className="absolute inset-0 rounded-full bg-indigo-500/30 animate-ping" />
                <span className="absolute -inset-3 rounded-full bg-indigo-500/15 animate-pulse" />
              </>
            )}
            <div className="relative w-28 h-28 sm:w-32 sm:h-32 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 border-4 border-white/20 flex items-center justify-center text-3xl font-bold shadow-2xl overflow-hidden">
              {peer.profileImage ? (
                <img
                  src={peer.profileImage}
                  alt={peerName}
                  className="w-full h-full object-cover"
                />
              ) : (
                peerInitials
              )}
            </div>
          </div>

          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
            {peerName}
          </h2>
          <p className="text-sm text-slate-300 mt-1.5 font-medium">
            {callState === "calling" && "Calling..."}
            {callState === "ringing" &&
              (callType === "video"
                ? "Incoming video call..."
                : "Incoming voice call...")}
            {callState === "connected" && formatDuration(elapsedSeconds)}
          </p>
        </div>
      )}

      {/* Connected Video Call Name & Timer overlay */}
      {callType === "video" && callState === "connected" && (
        <div className="relative z-10 flex flex-col items-center text-center pointer-events-none">
          <div className="px-4 py-1.5 rounded-full bg-black/40 backdrop-blur-md text-xs font-semibold text-white/95">
            {peerName} · {formatDuration(elapsedSeconds)}
          </div>
        </div>
      )}

      {/* Bottom Controls */}
      <div className="relative z-10 pb-10 sm:pb-12 px-6 w-full flex items-center justify-center gap-5">
        {callState === "ringing" ? (
          <>
            <button
              type="button"
              onClick={handleDeclineCall}
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-xl shadow-red-600/30 transition-transform active:scale-95 cursor-pointer"
              aria-label="Decline call"
              title="Decline"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
            <button
              type="button"
              onClick={handleAcceptCall}
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-xl shadow-emerald-500/30 transition-transform active:scale-95 cursor-pointer animate-bounce"
              aria-label="Accept call"
              title="Accept"
            >
              {callType === "video" ? (
                <Video className="w-7 h-7" />
              ) : (
                <Phone className="w-7 h-7" />
              )}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleToggleMute}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                isMuted
                  ? "bg-white text-slate-900"
                  : "bg-white/15 hover:bg-white/25 text-white backdrop-blur-md"
              }`}
              aria-label={isMuted ? "Unmute microphone" : "Mute microphone"}
              title={isMuted ? "Unmute" : "Mute"}
            >
              {isMuted ? (
                <MicOff className="w-6 h-6" />
              ) : (
                <Mic className="w-6 h-6" />
              )}
            </button>

            {callType === "video" && (
              <button
                type="button"
                onClick={handleToggleCamera}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-all cursor-pointer ${
                  isCameraOff
                    ? "bg-white text-slate-900"
                    : "bg-white/15 hover:bg-white/25 text-white backdrop-blur-md"
                }`}
                aria-label={isCameraOff ? "Turn camera on" : "Turn camera off"}
                title={isCameraOff ? "Camera on" : "Camera off"}
              >
                {isCameraOff ? (
                  <VideoOff className="w-6 h-6" />
                ) : (
                  <Video className="w-6 h-6" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleEndCall}
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-xl shadow-red-600/30 transition-transform active:scale-95 cursor-pointer"
              aria-label="End call"
              title="End call"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}
