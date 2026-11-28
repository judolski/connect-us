import * as webpush from "web-push";
import { PushSubscription } from "@/models/pushSubscription";
import { connectToDatabase } from "@/lib/db";

let vapidConfigured = false;

function ensureVapidConfigured(): boolean {
  if (vapidConfigured) return true;
  const publicKey =
    process.env.VAPID_PUBLIC_KEY || process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (!publicKey || !privateKey) {
    return false;
  }

  const baseUrl = process.env.NEXT_PUBLIC_Base_Url || "";
  const subject =
    process.env.VAPID_SUBJECT ||
    (baseUrl.startsWith("https://") ? baseUrl : "") ||
    "mailto:support@connect-us.app";

  try {
    webpush.setVapidDetails(
      subject.startsWith("http") || subject.startsWith("mailto:")
        ? subject
        : `mailto:${subject}`,
      publicKey,
      privateKey
    );
    vapidConfigured = true;
    return true;
  } catch {
    return false;
  }
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
  icon?: string;
}

/**
 * Send a Web Push notification to all registered devices/PWAs for a user.
 * Works even when the iPhone/Android PWA or browser is minimized or closed.
 */
export async function sendPushToUser(
  userId: string,
  payload: PushPayload
): Promise<void> {
  if (!ensureVapidConfigured() || !userId) return;

  try {
    await connectToDatabase();
    const subscriptions = await PushSubscription.find({ userId }).lean();
    if (!subscriptions || subscriptions.length === 0) return;

    const message = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/chat-list",
      tag: payload.tag || "connectus-notification",
      icon: payload.icon || "/images/connect-us-logo.png",
    });

    await Promise.allSettled(
      subscriptions.map(async (sub: any) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.keys.p256dh,
                auth: sub.keys.auth,
              },
            },
            message
          );
        } catch (err: any) {
          console.error(
            "[webPush] sendNotification error:",
            err?.statusCode,
            err?.body || err?.message
          );
          // Remove expired or unsubscribed endpoints
          if (err?.statusCode === 404 || err?.statusCode === 410) {
            await PushSubscription.deleteOne({ _id: sub._id }).catch(() => {});
          }
        }
      })
    );
  } catch {
    // Non-blocking push delivery
  }
}
