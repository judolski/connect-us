/**
 * POST /api/typing
 * Emit typing indicator event via Pusher
 */

import { NextRequest, NextResponse } from "next/server";
import Pusher from "pusher";
import { logger } from "@/lib/logger";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
});

export async function POST(request: NextRequest) {
  try {
    const { senderId, receiverId, socketId } = await request.json();

    if (!senderId || !receiverId) {
      return NextResponse.json(
        { success: false, error: "Missing required fields" },
        { status: 400 }
      );
    }

    // Generate channel name (sorted IDs to ensure consistency)
    const sortedIds = [String(senderId), String(receiverId)].sort();
    const channelName = `private-chat-${sortedIds[0]}-${sortedIds[1]}`;

    // Broadcast typing indicator event (exclude sender)
    await pusher.trigger(
      channelName,
      "user-typing",
      { userId: senderId },
      { socket_id: socketId }
    );

    logger.debug("Typing indicator sent", { senderId, receiverId });

    return NextResponse.json(
      { success: true, message: "Typing indicator sent" },
      { status: 200 }
    );
  } catch (error) {
    logger.error("Typing indicator error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to send typing indicator" },
      { status: 500 }
    );
  }
}
