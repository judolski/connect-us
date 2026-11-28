/**
 * POST /api/presence
 * Update user online status and last seen timestamp
 */

import { NextRequest, NextResponse } from "next/server";
import { User } from "@/models/user";
import { Message } from "@/models/message";
import { connectToDatabase } from "@/lib/db";
import Pusher from "pusher";
import { logger } from "@/lib/logger";

const pusher = new Pusher({
  appId: process.env.PUSHER_APP_ID!,
  key: process.env.NEXT_PUBLIC_PUSHER_KEY!,
  secret: process.env.PUSHER_SECRET!,
  cluster: process.env.NEXT_PUBLIC_PUSHER_CLUSTER!,
});

export async function GET(request: NextRequest) {
  try {
    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "User ID is required" },
        { status: 400 }
      );
    }

    const user = await User.findById(userId)
      .select("status lastSeen firstName lastName")
      .lean<{
        _id: any;
        status?: string;
        lastSeen?: Date;
        firstName?: string;
        lastName?: string;
      }>();

    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    let calculatedStatus = user.status || "offline";
    // 2 minutes heartbeat timeout to gracefully handle abruptly disconnected clients
    const twoMinutesAgo = Date.now() - 2 * 60 * 1000;
    const lastSeenTime = user.lastSeen ? new Date(user.lastSeen).getTime() : 0;

    if (
      (calculatedStatus === "online" || calculatedStatus === "away") &&
      lastSeenTime < twoMinutesAgo
    ) {
      calculatedStatus = "offline";
    }

    return NextResponse.json({
      success: true,
      data: {
        userId: user._id,
        status: calculatedStatus,
        lastSeen: user.lastSeen,
      },
    });
  } catch (error) {
    logger.error("Presence fetch error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch presence" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectToDatabase();
    const { userId, status = "online" } = await request.json();

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "User ID is required" },
        { status: 400 }
      );
    }

    // Validate status
    if (!["online", "away", "offline"].includes(status)) {
      return NextResponse.json(
        { success: false, error: "Invalid status" },
        { status: 400 }
      );
    }

    // Update user status and last seen
    const user = await User.findByIdAndUpdate(
      userId,
      {
        status,
        lastSeen: new Date(),
      },
      { new: true }
    ).select("-password");

    if (!user) {
      return NextResponse.json(
        { success: false, error: "User not found" },
        { status: 404 }
      );
    }

    // Broadcast status change via Pusher
    await pusher.trigger("presence-channel", "user-status-changed", {
      userId: user._id,
      status,
      lastSeen: user.lastSeen,
      firstName: user.firstName,
      lastName: user.lastName,
    });

    // When a user comes online, mark their pending incoming messages as delivered
    if (status === "online") {
      const undelivered = await Message.find({
        receiverId: user._id,
        isDelivered: false,
        isDeleted: { $ne: true },
      })
        .select("_id senderId")
        .lean<{ _id: any; senderId: any }[]>();

      if (undelivered.length > 0) {
        const undeliveredIds = undelivered.map((m) => m._id);
        await Message.updateMany(
          { _id: { $in: undeliveredIds } },
          { $set: { isDelivered: true } }
        );

        const bySender = new Map<string, string[]>();
        for (const m of undelivered) {
          const sId = String(m.senderId);
          const list = bySender.get(sId) || [];
          list.push(String(m._id));
          bySender.set(sId, list);
        }

        await Promise.all(
          Array.from(bySender.entries()).map(async ([sId, msgIds]) => {
            const sortedIds = [sId, String(user._id)].sort();
            await pusher.trigger(
              `private-chat-${sortedIds[0]}-${sortedIds[1]}`,
              "message-delivered",
              msgIds
            );
            await pusher.trigger(
              `private-chat-${sId}`,
              "message-delivered",
              msgIds
            );
          })
        );
      }
    }

    logger.debug("User presence updated", { userId, status });

    return NextResponse.json(
      {
        success: true,
        data: {
          id: user._id,
          status,
          lastSeen: user.lastSeen,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    logger.error("Presence update error", error as Error);
    return NextResponse.json(
      { success: false, error: "Failed to update presence" },
      { status: 500 }
    );
  }
}
