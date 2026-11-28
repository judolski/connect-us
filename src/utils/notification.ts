/**
 * Notification and Audio Sound utilities for Connect-Us PWA
 */

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioContextClass =
    window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioContextClass) return null;
  if (!audioCtx || audioCtx.state === "closed") {
    audioCtx = new AudioContextClass();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export const SOUND_STORAGE_KEY = "connectus_sound_enabled";

/**
 * Check if incoming message sound is enabled
 */
export function isSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  const val = localStorage.getItem(SOUND_STORAGE_KEY);
  return val !== "false"; // Default to enabled
}

/**
 * Set sound enabled preference
 */
export function setSoundEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(SOUND_STORAGE_KEY, enabled ? "true" : "false");
}

/**
 * Synthesizes a crisp, gentle chime for incoming messages (Web Audio API)
 * Works 100% offline with zero external audio assets
 */
export function playNotificationSound(): void {
  if (!isSoundEnabled()) return;

  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;

    // Primary Tone: Gentle harmonic chime (587.33 Hz D5 -> 880 Hz A5)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(587.33, now);
    osc1.frequency.exponentialRampToValueAtTime(880, now + 0.08);

    gain1.gain.setValueAtTime(0.2, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.32);

    // Accent Tone: High sparkle chime (880 Hz -> 1174.66 Hz D6)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = "triangle";
    osc2.frequency.setValueAtTime(880, now + 0.07);
    osc2.frequency.exponentialRampToValueAtTime(1174.66, now + 0.16);

    gain2.gain.setValueAtTime(0.001, now);
    gain2.gain.setValueAtTime(0.15, now + 0.07);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.07);
    osc2.stop(now + 0.42);
  } catch {
    // Audio autoplay restrictions or errors
  }
}

/**
 * Request notification permissions from user
 */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "denied";
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

/**
 * Display a native notification popup even when the page is minimized or in the background
 */
export async function showIncomingMessageNotification(
  senderName: string,
  messageText: string,
  chatUrl: string = "/chat-list"
): Promise<void> {
  // Always play notification sound if enabled
  playNotificationSound();

  if (typeof window === "undefined" || !("Notification" in window)) return;

  // Only trigger system notification popup if permission granted
  if (Notification.permission === "granted") {
    const title = senderName ? `${senderName}` : "New Message";
    const body = messageText || "Sent you a message";
    const options: NotificationOptions & { renotify?: boolean } = {
      body,
      icon: "/images/connect-us-logo.png",
      badge: "/images/connect-us-logo.png",
      tag: "connectus-incoming-msg",
      renotify: true,
      data: { url: chatUrl },
    };

    try {
      // Try service worker first for PWA background support
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && reg.showNotification) {
          await reg.showNotification(title, options);
          return;
        }
      }

      // Fallback to standard Window Notification
      const notif = new Notification(title, options);
      notif.onclick = () => {
        window.focus();
        notif.close();
      };
    } catch {
      try {
        const notif = new Notification(title, options);
        notif.onclick = () => {
          window.focus();
          notif.close();
        };
      } catch {}
    }
  }
}

let ringtoneInterval: ReturnType<typeof setInterval> | null = null;

/**
 * Play a single ringtone pulse (two-tone soft phone ring)
 */
function playRingPulse(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const playTone = (freq: number, start: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + dur);
    };

    playTone(440, now, 0.35);
    playTone(554.37, now + 0.18, 0.4);
  } catch {
    // Ignore autoplay errors
  }
}

/**
 * Start looping incoming call ringtone
 */
export function startRingtone(): void {
  stopRingtone();
  if (!isSoundEnabled()) return;
  playRingPulse();
  ringtoneInterval = setInterval(playRingPulse, 2000);
}

/**
 * Stop incoming call ringtone
 */
export function stopRingtone(): void {
  if (ringtoneInterval) {
    clearInterval(ringtoneInterval);
    ringtoneInterval = null;
  }
}

/**
 * Show OS notification for an incoming call when app is backgrounded
 */
export async function showIncomingCallNotification(
  callerName: string,
  callType: "audio" | "video"
): Promise<void> {
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (Notification.permission !== "granted") return;

  const title = `${callerName || "Someone"}`;
  const body =
    callType === "video" ? "Incoming video call..." : "Incoming voice call...";
  const options: NotificationOptions & { renotify?: boolean } = {
    body,
    icon: "/images/connect-us-logo.png",
    badge: "/images/connect-us-logo.png",
    tag: "connectus-incoming-call",
    renotify: true,
  };

  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && reg.showNotification) {
        await reg.showNotification(title, options);
        return;
      }
    }
    const notif = new Notification(title, options);
    notif.onclick = () => {
      window.focus();
      notif.close();
    };
  } catch {
    // Ignore notification errors
  }
}
